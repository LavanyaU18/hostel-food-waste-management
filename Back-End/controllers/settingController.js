/**
 * controllers/settingController.js
 * ─────────────────────────────────────────────────────────────
 * Meal deadline settings — logic unchanged, queries updated.
 *
 * Key changes from original:
 *  - Setting.findOne() → Setting.findOne()  (same API, MySQL impl)
 *  - Setting.create({ ... }) → Setting.create({ ... })  (same API)
 *  - new Setting(); settings.breakfastDeadline = x; settings.save()
 *    → Setting.save({ id, breakfastDeadline, ... })
 *    (MySQL model handles partial updates dynamically)
 * ─────────────────────────────────────────────────────────────
 */
const Setting = require('../models/Setting');

// ── getSettings ────────────────────────────────────────────────
// @route  GET /api/settings
// @access All roles
// Returns current meal cutoff deadlines.
// Auto-creates default settings row if none exists yet.
const getSettings = async (req, res, next) => {
  try {
    let settings = await Setting.findOne();

    // Auto-create the settings row with defaults on first access
    if (!settings) {
      settings = await Setting.create({
        breakfastDeadline : '08:00',
        lunchDeadline     : '12:00',
        dinnerDeadline    : '19:00'
      });
    }

    res.json(settings);
  } catch (error) {
    next(error);
  }
};

// ── updateSettings ─────────────────────────────────────────────
// @route  PUT /api/settings
// @access Warden
// Updates one or more meal deadlines. Validates HH:MM format.
const updateSettings = async (req, res, next) => {
  try {
    const { breakfastDeadline, lunchDeadline, dinnerDeadline } = req.body;

    // Validate time format HH:MM (same regex as original)
    const timeRegex = /^([01]?\d|2[0-3]):([0-5]\d)$/;

    if (breakfastDeadline && !timeRegex.test(breakfastDeadline)) {
      res.status(400);
      throw new Error('Invalid breakfast deadline format. Use HH:MM');
    }
    if (lunchDeadline && !timeRegex.test(lunchDeadline)) {
      res.status(400);
      throw new Error('Invalid lunch deadline format. Use HH:MM');
    }
    if (dinnerDeadline && !timeRegex.test(dinnerDeadline)) {
      res.status(400);
      throw new Error('Invalid dinner deadline format. Use HH:MM');
    }

    // Fetch existing settings (or create defaults) to get the id
    let settings = await Setting.findOne();
    if (!settings) {
      settings = await Setting.create({});
    }

    // Only update provided fields (Setting.save handles dynamic SQL)
    const updated = await Setting.save({
      id                : settings.id,
      breakfastDeadline : breakfastDeadline || undefined,
      lunchDeadline     : lunchDeadline     || undefined,
      dinnerDeadline    : dinnerDeadline    || undefined
    });

    res.json({ message: 'Settings updated', settings: updated });
  } catch (error) {
    next(error);
  }
};

module.exports = { getSettings, updateSettings };
