/**
 * models/Menu.js
 * ─────────────────────────────────────────────────────────────
 * MySQL query functions replacing the Mongoose Menu schema.
 *
 * The menus table has exactly 7 rows — one per day of the week.
 * The warden upserts entries via INSERT ... ON DUPLICATE KEY UPDATE.
 * ─────────────────────────────────────────────────────────────
 */
const { getPool } = require('../config/db');

// ── Row mapper ─────────────────────────────────────────────────
// Converts MySQL row → camelCase object matching Mongoose Menu document.
const mapMenu = (row) => {
  if (!row) return null;
  return {
    id        : row.id,
    _id       : row.id,       // backward-compat alias
    day       : row.day,
    breakfast : row.breakfast,
    lunch     : row.lunch,
    dinner    : row.dinner,
    createdAt : row.created_at,
    updatedAt : row.updated_at
  };
};

// Canonical day order for sorting
const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// ── find ───────────────────────────────────────────────────────
// Returns all 7 menu entries sorted by canonical day order.
// Replaces: Menu.find().lean()
const find = async () => {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT * FROM menus');
  const mapped = rows.map(mapMenu);
  // Sort by canonical day order (MySQL ENUM order may differ)
  mapped.sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day));
  return mapped;
};

// ── findOne ────────────────────────────────────────────────────
// Find the menu for a specific day of the week.
// Replaces: Menu.findOne({ day: 'Monday' })
const findOne = async (day) => {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM menus WHERE day = ? LIMIT 1',
    [day]
  );
  return mapMenu(rows[0] || null);
};

// ── upsert ─────────────────────────────────────────────────────
// Insert or update a single day's menu entry.
// Replaces: Menu.findOneAndUpdate({ day }, data, { upsert: true })
const upsert = async (day, breakfast, lunch, dinner) => {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO menus (day, breakfast, lunch, dinner)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       breakfast = VALUES(breakfast),
       lunch     = VALUES(lunch),
       dinner    = VALUES(dinner)`,
    [day, breakfast, lunch, dinner]
  );
};

// ── insertMany ─────────────────────────────────────────────────
// Bulk insert used by seed.js. INSERT IGNORE skips existing days.
const insertMany = async (items) => {
  const pool = getPool();
  for (const item of items) {
    await pool.execute(
      `INSERT IGNORE INTO menus (day, breakfast, lunch, dinner)
       VALUES (?, ?, ?, ?)`,
      [item.day, item.breakfast, item.lunch, item.dinner]
    );
  }
};

// ── countDocuments ─────────────────────────────────────────────
// Used by seed.js to check if menus already exist.
const countDocuments = async () => {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT COUNT(*) AS cnt FROM menus');
  return rows[0].cnt;
};

module.exports = { find, findOne, upsert, insertMany, countDocuments };
