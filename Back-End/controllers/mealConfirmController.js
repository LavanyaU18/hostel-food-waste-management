/**
 * controllers/mealConfirmController.js
 * ─────────────────────────────────────────────────────────────
 * Student meal confirmation handlers — logic unchanged, queries updated
 * to use MySQL MealConfirmation and Setting model functions.
 *
 * Key changes from original:
 *  - MealConfirmation.findOneAndUpdate({studentId, date}, data, {upsert:true})
 *    → MealConfirmation.upsert(studentId, rollNo, date, confirmData)
 *    (two-step: INSERT IGNORE + dynamic UPDATE, wrapped in transaction)
 *  - MealConfirmation.findOne({studentId, date})
 *    → MealConfirmation.findOne(studentId, date)
 *  - MealConfirmation.aggregate(pipeline with $lookup)
 *    → MealConfirmation.getCountsForDate(date, hostel)
 *    → MealConfirmation.getCountsForRange(start, end, hostel)
 *  - Setting.findOne() unchanged API (Setting model updated internally)
 *  - req.user._id → req.user.id  (MySQL integer key)
 * ─────────────────────────────────────────────────────────────
 */
const MealConfirmation = require('../models/MealConfirmation');
const Setting          = require('../models/Setting');

// Helper: get today's date as 'YYYY-MM-DD' string
const getTodayStr = () => new Date().toISOString().split('T')[0];

// Helper: check if a meal deadline (e.g. '08:00') has already passed today
const isDeadlinePassed = (deadlineStr) => {
  const now  = new Date();
  const [hours, minutes] = deadlineStr.split(':').map(Number);
  const deadline = new Date();
  deadline.setHours(hours, minutes, 0, 0);
  return now > deadline;
};

// ── submitConfirmation ─────────────────────────────────────────
// @route  POST /api/confirmations
// @access Student
// Toggle breakfast/lunch/dinner for today.
// Deadline enforcement: each meal can only be toggled before its cutoff.
const submitConfirmation = async (req, res, next) => {
  try {
    const { breakfast, lunch, dinner } = req.body;
    const student = req.user;   // set by protect middleware
    const today   = getTodayStr();

    // Fetch warden-set deadlines from MySQL settings table
    let settings = await Setting.findOne();
    if (!settings) {
      settings = { breakfastDeadline: '08:00', lunchDeadline: '12:00', dinnerDeadline: '19:00' };
    }

    // Build partial update object — only include fields that were provided
    const confirmData = {};

    if (breakfast !== undefined) {
      if (isDeadlinePassed(settings.breakfastDeadline)) {
        return res.status(400).json({
          message: `Breakfast confirmation deadline (${settings.breakfastDeadline}) has passed`
        });
      }
      confirmData.breakfast = Boolean(breakfast);
    }

    if (lunch !== undefined) {
      if (isDeadlinePassed(settings.lunchDeadline)) {
        return res.status(400).json({
          message: `Lunch confirmation deadline (${settings.lunchDeadline}) has passed`
        });
      }
      confirmData.lunch = Boolean(lunch);
    }

    if (dinner !== undefined) {
      if (isDeadlinePassed(settings.dinnerDeadline)) {
        return res.status(400).json({
          message: `Dinner confirmation deadline (${settings.dinnerDeadline}) has passed`
        });
      }
      confirmData.dinner = Boolean(dinner);
    }

    // Upsert: INSERT IGNORE the row (creates with defaults if new), then
    // UPDATE only the provided fields. Wrapped in a MySQL transaction.
    const confirmation = await MealConfirmation.upsert(
      student.id,      // MySQL integer user id (was student._id)
      student.rollNo,
      today,
      confirmData
    );

    res.json({
      message : 'Meal confirmation saved',
      confirmation
    });
  } catch (error) {
    next(error);
  }
};

// ── getMyConfirmation ──────────────────────────────────────────
// @route  GET /api/confirmations/my
// @access Student
// Returns this student's confirmation status for today along with
// current deadlines and which ones have already passed.
const getMyConfirmation = async (req, res, next) => {
  try {
    const today = getTodayStr();

    // Fetch student's record for today (null if not yet set)
    const confirmation = await MealConfirmation.findOne(req.user.id, today);

    // Fetch deadlines for the student's UI (lock switches)
    let settings = await Setting.findOne();
    if (!settings) {
      settings = { breakfastDeadline: '08:00', lunchDeadline: '12:00', dinnerDeadline: '19:00' };
    }

    res.json({
      confirmation : confirmation || { breakfast: false, lunch: false, dinner: false },
      deadlines    : {
        breakfast : settings.breakfastDeadline,
        lunch     : settings.lunchDeadline,
        dinner    : settings.dinnerDeadline
      },
      deadlinesPassed : {
        breakfast : isDeadlinePassed(settings.breakfastDeadline),
        lunch     : isDeadlinePassed(settings.lunchDeadline),
        dinner    : isDeadlinePassed(settings.dinnerDeadline)
      }
    });
  } catch (error) {
    next(error);
  }
};

// ── getConfirmationCounts ──────────────────────────────────────
// @route  GET /api/confirmations/count/:date
// @access Supervisor, Warden
// Returns aggregated meal confirmation counts for a specific date.
// Supervisors are scoped to their hostel.
const getConfirmationCounts = async (req, res, next) => {
  try {
    const { date }   = req.params;
    const targetDate = date || getTodayStr();

    // Supervisors are scoped to their hostel via JOIN in the MySQL query
    const hostelFilter = (req.user && req.user.role === 'supervisor' && req.user.hostel)
      ? req.user.hostel
      : null;

    // Replaces the Mongoose aggregate pipeline with $lookup + $group
    const counts = await MealConfirmation.getCountsForDate(targetDate, hostelFilter);

    res.json({ date: targetDate, ...counts });
  } catch (error) {
    next(error);
  }
};

// ── getConfirmationCountsRange ─────────────────────────────────
// @route  GET /api/confirmations/counts/range?start=YYYY-MM-DD&end=YYYY-MM-DD
// @access Warden
// Returns per-date confirmation counts across a date range.
const getConfirmationCountsRange = async (req, res, next) => {
  try {
    const { start, end, hostel } = req.query;

    if (!start || !end) {
      res.status(400);
      throw new Error('Start and end dates are required (YYYY-MM-DD format)');
    }

    // Hostel filter: explicit query param takes precedence,
    // then supervisor's own hostel, then no filter (warden sees all)
    let hostelFilter = null;
    if (hostel) {
      hostelFilter = hostel;
    } else if (req.user && req.user.role === 'supervisor' && req.user.hostel) {
      hostelFilter = req.user.hostel;
    }

    // Replaces the Mongoose aggregate pipeline with $group by date
    const counts = await MealConfirmation.getCountsForRange(start, end, hostelFilter);

    // Response format is identical to the original
    res.json(counts.map(c => ({
      date          : c.date,
      breakfastCount: c.breakfastCount,
      lunchCount    : c.lunchCount,
      dinnerCount   : c.dinnerCount,
      totalStudents : c.totalStudents
    })));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitConfirmation,
  getMyConfirmation,
  getConfirmationCounts,
  getConfirmationCountsRange
};
