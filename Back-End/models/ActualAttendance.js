/**
 * models/ActualAttendance.js
 * ─────────────────────────────────────────────────────────────
 * MySQL query functions replacing the Mongoose ActualAttendance schema.
 *
 * Schema: UNIQUE(date, hostel) — one record per hostel per day.
 * Supervisor upserts this record when logging physical headcounts.
 *
 * Key change: Mongoose's findOneAndUpdate(filter, data, {upsert:true})
 * → MySQL INSERT ... ON DUPLICATE KEY UPDATE (atomic, single statement).
 * ─────────────────────────────────────────────────────────────
 */
const { getPool } = require('../config/db');

// ── Row mapper ─────────────────────────────────────────────────
// snake_case MySQL row → camelCase matching the Mongoose document shape.
const mapAttendance = (row) => {
  if (!row) return null;
  return {
    id             : row.id,
    _id            : row.id,        // backward-compat alias
    date           : row.date,      // 'YYYY-MM-DD' string (dateStrings:true)
    hostel         : row.hostel,
    breakfastCount : parseInt(row.breakfast_count) || 0,
    lunchCount     : parseInt(row.lunch_count)     || 0,
    dinnerCount    : parseInt(row.dinner_count)    || 0,
    createdAt      : row.created_at,
    updatedAt      : row.updated_at
  };
};

// ── upsert ─────────────────────────────────────────────────────
// Record (or update) actual attendance for a hostel on a given date.
// Replaces: ActualAttendance.findOneAndUpdate(
//   { date, hostel }, data, { upsert: true, new: true })
//
// ON DUPLICATE KEY UPDATE replaces all three counts — supervisor
// submitting the form always provides the full day's counts.
const upsert = async (date, hostel, breakfastCount, lunchCount, dinnerCount) => {
  const pool = getPool();

  await pool.execute(
    `INSERT INTO actual_attendance
       (date, hostel, breakfast_count, lunch_count, dinner_count)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       breakfast_count = VALUES(breakfast_count),
       lunch_count     = VALUES(lunch_count),
       dinner_count    = VALUES(dinner_count)`,
    [date, hostel, breakfastCount, lunchCount, dinnerCount]
  );

  // Fetch and return the upserted record
  const [rows] = await pool.execute(
    'SELECT * FROM actual_attendance WHERE date = ? AND hostel = ? LIMIT 1',
    [date, hostel]
  );
  return mapAttendance(rows[0] || null);
};

// ── findOne ────────────────────────────────────────────────────
// Fetch attendance for a specific date (and optional hostel).
// Replaces: ActualAttendance.findOne({ date, hostel })
const findOne = async (date, hostel = null) => {
  const pool = getPool();
  let sql    = 'SELECT * FROM actual_attendance WHERE date = ?';
  const params = [date];

  if (hostel) {
    sql += ' AND hostel = ?';
    params.push(hostel);
  }
  sql += ' LIMIT 1';

  const [rows] = await pool.execute(sql, params);
  return mapAttendance(rows[0] || null);
};

// ── find ───────────────────────────────────────────────────────
// Fetch attendance records for a date range. Optional hostel filter.
// Replaces: ActualAttendance.find({ date: { $gte: start, $lte: end } }).sort({ date: 1 })
const find = async (start, end, hostel = null) => {
  const pool   = getPool();
  let sql      = 'SELECT * FROM actual_attendance WHERE date BETWEEN ? AND ?';
  const params = [start, end];

  if (hostel) {
    sql += ' AND hostel = ?';
    params.push(hostel);
  }
  sql += ' ORDER BY date ASC';

  const [rows] = await pool.execute(sql, params);
  return rows.map(mapAttendance);
};

// ── getSummaryForDate ──────────────────────────────────────────
// Analytics: sum all hostels' counts for a given date.
// Optional hostel filter to scope to one hostel.
// Replaces: ActualAttendance.aggregate([{ $match }, { $group: sum }])
const getSummaryForDate = async (date, hostel = null) => {
  const pool   = getPool();
  let sql      = `
    SELECT
      SUM(breakfast_count) AS breakfastCount,
      SUM(lunch_count)     AS lunchCount,
      SUM(dinner_count)    AS dinnerCount
    FROM actual_attendance WHERE date = ?`;
  const params = [date];

  if (hostel) {
    sql += ' AND hostel = ?';
    params.push(hostel);
  }

  const [rows] = await pool.execute(sql, params);
  const r = rows[0] || {};
  return {
    breakfastCount : parseInt(r.breakfastCount) || 0,
    lunchCount     : parseInt(r.lunchCount)     || 0,
    dinnerCount    : parseInt(r.dinnerCount)    || 0
  };
};

// ── getDailyGrouped ────────────────────────────────────────────
// Analytics: per-date totals across all hostels since startDate.
// Optional hostel filter. Used for waste-trend chart.
const getDailyGrouped = async (startDate, hostel = null) => {
  const pool   = getPool();
  let sql      = `
    SELECT
      date,
      SUM(breakfast_count) AS breakfastCount,
      SUM(lunch_count)     AS lunchCount,
      SUM(dinner_count)    AS dinnerCount
    FROM actual_attendance WHERE date >= ?`;
  const params = [startDate];

  if (hostel) {
    sql += ' AND hostel = ?';
    params.push(hostel);
  }
  sql += ' GROUP BY date ORDER BY date ASC';

  const [rows] = await pool.execute(sql, params);
  return rows.map(r => ({
    date           : r.date,
    breakfastCount : parseInt(r.breakfastCount) || 0,
    lunchCount     : parseInt(r.lunchCount)     || 0,
    dinnerCount    : parseInt(r.dinnerCount)    || 0
  }));
};

// ── getHostelGrouped ───────────────────────────────────────────
// Analytics: total actual meals grouped by hostel since startDate.
// Replaces: ActualAttendance.aggregate([{ $match }, { $group: _id: '$hostel' }])
const getHostelGrouped = async (startDate) => {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT
       hostel,
       SUM(breakfast_count + lunch_count + dinner_count) AS actualTotal
     FROM actual_attendance
     WHERE date >= ?
     GROUP BY hostel`,
    [startDate]
  );
  return rows.map(r => ({
    hostel      : r.hostel,
    actualTotal : parseInt(r.actualTotal) || 0
  }));
};

// ── insertMany ─────────────────────────────────────────────────
// Bulk insert for seed script. INSERT IGNORE skips duplicates.
const insertMany = async (records) => {
  const pool = getPool();
  for (const r of records) {
    await pool.execute(
      `INSERT IGNORE INTO actual_attendance
         (date, hostel, breakfast_count, lunch_count, dinner_count)
       VALUES (?, ?, ?, ?, ?)`,
      [r.date, r.hostel, r.breakfastCount || 0, r.lunchCount || 0, r.dinnerCount || 0]
    );
  }
};

// ── countDocuments ─────────────────────────────────────────────
// Used by seed.js to check if records already exist.
const countDocuments = async () => {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT COUNT(*) AS cnt FROM actual_attendance');
  return rows[0].cnt;
};

module.exports = {
  upsert,
  findOne,
  find,
  getSummaryForDate,
  getDailyGrouped,
  getHostelGrouped,
  insertMany,
  countDocuments
};
