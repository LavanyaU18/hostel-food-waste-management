/**
 * controllers/attendanceController.js
 * ─────────────────────────────────────────────────────────────
 * Supervisor attendance recording — logic unchanged, queries updated
 * to use MySQL ActualAttendance model functions.
 *
 * Key changes from original:
 *  - ActualAttendance.findOneAndUpdate(filter, data, {upsert}) →
 *    ActualAttendance.upsert(date, hostel, b, l, d)
 *  - ActualAttendance.findOne(query) → ActualAttendance.findOne(date, hostel)
 *  - ActualAttendance.find(query).sort() → ActualAttendance.find(start, end, hostel)
 *  - MongoDB $gte/$lte operators → SQL BETWEEN in find()
 * ─────────────────────────────────────────────────────────────
 */
const ActualAttendance = require('../models/ActualAttendance');

const getTodayStr = () => new Date().toISOString().split('T')[0];

// ── recordAttendance ───────────────────────────────────────────
// @route  POST /api/attendance
// @access Supervisor
// Records (or overwrites) today's actual meal headcount for the
// supervisor's assigned hostel.
const recordAttendance = async (req, res, next) => {
  try {
    const { date, breakfastCount, lunchCount, dinnerCount } = req.body;
    const targetDate = date || getTodayStr();

    // Supervisor's hostel is bound from their JWT profile (set by protect middleware)
    const hostel = req.user.hostel;

    if (!hostel) {
      res.status(400);
      throw new Error('Supervisor does not have an assigned hostel');
    }

    // MySQL upsert: INSERT ... ON DUPLICATE KEY UPDATE (atomic, no race condition)
    const attendance = await ActualAttendance.upsert(
      targetDate,
      hostel,
      parseInt(breakfastCount) || 0,
      parseInt(lunchCount)     || 0,
      parseInt(dinnerCount)    || 0
    );

    res.json({
      message    : 'Actual attendance recorded successfully',
      attendance
    });
  } catch (error) {
    next(error);
  }
};

// ── getAttendance ──────────────────────────────────────────────
// @route  GET /api/attendance/:date
// @access Supervisor, Warden
// Returns the attendance record for a given date.
// Supervisors only see their own hostel's record; wardens see all.
const getAttendance = async (req, res, next) => {
  try {
    const { date }   = req.params;
    const targetDate = date || getTodayStr();

    // Scope to supervisor's hostel if applicable
    const hostel = (req.user && req.user.role === 'supervisor' && req.user.hostel)
      ? req.user.hostel
      : null;

    const attendance = await ActualAttendance.findOne(targetDate, hostel);

    // Return a zero-filled default if no record exists yet
    res.json(attendance || {
      date           : targetDate,
      hostel         : hostel,
      breakfastCount : 0,
      lunchCount     : 0,
      dinnerCount    : 0
    });
  } catch (error) {
    next(error);
  }
};

// ── getAttendanceRange ─────────────────────────────────────────
// @route  GET /api/attendance/range?start=YYYY-MM-DD&end=YYYY-MM-DD
// @access Warden
// Returns attendance records across a date range.
const getAttendanceRange = async (req, res, next) => {
  try {
    const { start, end } = req.query;

    if (!start || !end) {
      res.status(400);
      throw new Error('Start and end dates are required');
    }

    // Supervisors are scoped to their hostel; wardens see all hostels
    const hostel = (req.user && req.user.role === 'supervisor' && req.user.hostel)
      ? req.user.hostel
      : null;

    // MySQL model uses BETWEEN for date range (equivalent to $gte + $lte)
    const records = await ActualAttendance.find(start, end, hostel);

    res.json(records);
  } catch (error) {
    next(error);
  }
};

module.exports = { recordAttendance, getAttendance, getAttendanceRange };
