/**
 * models/Setting.js
 * ─────────────────────────────────────────────────────────────
 * MySQL query functions replacing the Mongoose Setting schema.
 *
 * Design: The settings table always has exactly ONE row (id = 1).
 * - findOne() returns that row (or null if not yet seeded).
 * - upsert() inserts the row on first call, updates on subsequent calls.
 * ─────────────────────────────────────────────────────────────
 */
const { getPool } = require('../config/db');

// ── Row mapper ─────────────────────────────────────────────────
// snake_case MySQL → camelCase matching original Mongoose Setting doc.
const mapSetting = (row) => {
  if (!row) return null;
  return {
    id                : row.id,
    _id               : row.id,     // backward-compat alias
    breakfastDeadline : row.breakfast_deadline,
    lunchDeadline     : row.lunch_deadline,
    dinnerDeadline    : row.dinner_deadline,
    updatedAt         : row.updated_at
  };
};

// ── findOne ────────────────────────────────────────────────────
// Returns the single settings record (id = 1).
// Replaces: Setting.findOne()
const findOne = async () => {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT * FROM settings LIMIT 1');
  return mapSetting(rows[0] || null);
};

// ── create ─────────────────────────────────────────────────────
// Creates the settings row with provided (or default) deadline values.
// Replaces: Setting.create({ breakfastDeadline, lunchDeadline, dinnerDeadline })
const create = async ({
  breakfastDeadline = '08:00',
  lunchDeadline     = '12:00',
  dinnerDeadline    = '19:00'
} = {}) => {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO settings (breakfast_deadline, lunch_deadline, dinner_deadline)
     VALUES (?, ?, ?)`,
    [breakfastDeadline, lunchDeadline, dinnerDeadline]
  );
  return findOne();
};

// ── save ───────────────────────────────────────────────────────
// Updates the settings row. Only updates provided (non-undefined) fields.
// Replaces: settings.breakfastDeadline = ...; settings.save()
//
// Matches the original partial-update pattern in settingController.
const save = async ({ id, breakfastDeadline, lunchDeadline, dinnerDeadline }) => {
  const pool       = getPool();
  const setClauses = [];
  const params     = [];

  if (breakfastDeadline !== undefined) {
    setClauses.push('breakfast_deadline = ?');
    params.push(breakfastDeadline);
  }
  if (lunchDeadline !== undefined) {
    setClauses.push('lunch_deadline = ?');
    params.push(lunchDeadline);
  }
  if (dinnerDeadline !== undefined) {
    setClauses.push('dinner_deadline = ?');
    params.push(dinnerDeadline);
  }

  if (setClauses.length === 0) return findOne(); // nothing to update

  params.push(id || 1); // always update row id=1
  await pool.execute(
    `UPDATE settings SET ${setClauses.join(', ')} WHERE id = ?`,
    params
  );

  return findOne();
};

// ── countDocuments ─────────────────────────────────────────────
// Used by seed.js to check if settings already exist.
const countDocuments = async () => {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT COUNT(*) AS cnt FROM settings');
  return rows[0].cnt;
};

module.exports = { findOne, create, save, countDocuments };
