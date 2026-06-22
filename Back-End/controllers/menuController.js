/**
 * controllers/menuController.js
 * ─────────────────────────────────────────────────────────────
 * Weekly menu management — logic unchanged, queries updated.
 *
 * Key changes from original:
 *  - Menu.find().lean() → Menu.find()
 *    (MySQL model always returns plain objects, no .lean() needed)
 *  - Menu.findOne({ day }) → Menu.findOne(day)
 *  - Menu.findOneAndUpdate({ day }, data, { upsert }) → Menu.upsert(day, b, l, d)
 *    (wraps multiple upserts in a transaction for atomicity)
 * ─────────────────────────────────────────────────────────────
 */
const Menu = require('../models/Menu');
const { getPool } = require('../config/db');

// ── getWeeklyMenu ──────────────────────────────────────────────
// @route  GET /api/menu
// @access Public
// Returns all 7 day menu entries, sorted by canonical day order.
const getWeeklyMenu = async (req, res, next) => {
  try {
    // Menu.find() already sorts by canonical day order (Monday→Sunday)
    const menus = await Menu.find();
    res.json(menus);
  } catch (error) {
    next(error);
  }
};

// ── getTodayMenu ───────────────────────────────────────────────
// @route  GET /api/menu/today
// @access Public
// Returns the menu entry for the current day of the week.
const getTodayMenu = async (req, res, next) => {
  try {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const today    = dayNames[new Date().getDay()];

    const menu = await Menu.findOne(today);

    if (!menu) {
      return res.json({ day: today, breakfast: 'Not set', lunch: 'Not set', dinner: 'Not set' });
    }

    res.json(menu);
  } catch (error) {
    next(error);
  }
};

// ── updateWeeklyMenu ───────────────────────────────────────────
// @route  PUT /api/menu
// @access Warden
// Accepts an array of day menu objects and upserts each one.
// All upserts are wrapped in a single transaction for atomicity.
const updateWeeklyMenu = async (req, res, next) => {
  try {
    const { menu } = req.body;

    if (!menu || !Array.isArray(menu)) {
      res.status(400);
      throw new Error('Menu must be an array of day entries');
    }

    const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    for (const item of menu) {
      if (!validDays.includes(item.day)) {
        res.status(400);
        throw new Error(`Invalid day: ${item.day}`);
      }
    }

    // Wrap all upserts in a transaction so the menu is updated atomically
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      for (const item of menu) {
        await conn.execute(
          `INSERT INTO menus (day, breakfast, lunch, dinner)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             breakfast = VALUES(breakfast),
             lunch     = VALUES(lunch),
             dinner    = VALUES(dinner)`,
          [
            item.day,
            item.breakfast || 'Not set',
            item.lunch     || 'Not set',
            item.dinner    || 'Not set'
          ]
        );
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ message: 'Menu updated successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getWeeklyMenu, getTodayMenu, updateWeeklyMenu };
