/**
 * models/MealConfirmation.js
 * ─────────────────────────────────────────────────────────────
 * MySQL query functions replacing the Mongoose MealConfirmation schema.
 *
 * Core design decision:
 *  The original Mongoose model used findOneAndUpdate(..., { upsert: true })
 *  to partially update only the fields provided (e.g., only `breakfast`).
 *  MySQL equivalent: INSERT IGNORE to ensure the row exists, then a
 *  dynamic UPDATE for only the fields that were provided.
 *
 * Schema: UNIQUE(student_id, date) — one row per student per day.
 * ─────────────────────────────────────────────────────────────
 */
const { getPool } = require('../config/db');

// ── Row mapper ─────────────────────────────────────────────────
// Converts MySQL snake_case row → camelCase to match Mongoose output.
// DATE columns with dateStrings:true come back as 'YYYY-MM-DD' strings.
// TINYINT(1) columns (breakfast/lunch/dinner) are cast to Boolean.
const mapConfirmation = (row) => {
  if (!row) return null;
  return {
    id        : row.id,
    _id       : row.id,             // backward-compat alias
    studentId : row.student_id,
    rollNo    : row.roll_no,
    date      : row.date,           // already a 'YYYY-MM-DD' string
    breakfast : Boolean(row.breakfast),
    lunch     : Boolean(row.lunch),
    dinner    : Boolean(row.dinner),
    createdAt : row.created_at,
    updatedAt : row.updated_at
  };
};

// ── findOne ────────────────────────────────────────────────────
// Find today's (or any date's) confirmation for a specific student.
// Replaces: MealConfirmation.findOne({ studentId, date })
const findOne = async (studentId, date) => {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT * FROM meal_confirmations
       WHERE student_id = ? AND date = ? LIMIT 1`,
    [studentId, date]
  );
  return mapConfirmation(rows[0] || null);
};

// ── upsert (partial) ───────────────────────────────────────────
// Replaces: MealConfirmation.findOneAndUpdate({ studentId, date },
//            { ...confirmData }, { upsert: true, new: true })
//
// Only updates the fields present in `confirmData` (e.g., only `breakfast`
// if the student is toggling breakfast before the lunch deadline).
// Wraps the two-step operation in a transaction for atomicity.
const upsert = async (studentId, rollNo, date, confirmData) => {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Step 1: Ensure the row exists (INSERT IGNORE does nothing if UNIQUE key conflicts)
    await conn.execute(
      `INSERT IGNORE INTO meal_confirmations
         (student_id, roll_no, date, breakfast, lunch, dinner)
       VALUES (?, ?, ?, 0, 0, 0)`,
      [studentId, rollNo, date]
    );

    // Step 2: Update only the provided fields dynamically
    if (Object.keys(confirmData).length > 0) {
      const setClauses = [];
      const params     = [];

      if (confirmData.breakfast !== undefined) {
        setClauses.push('breakfast = ?');
        params.push(confirmData.breakfast ? 1 : 0);
      }
      if (confirmData.lunch !== undefined) {
        setClauses.push('lunch = ?');
        params.push(confirmData.lunch ? 1 : 0);
      }
      if (confirmData.dinner !== undefined) {
        setClauses.push('dinner = ?');
        params.push(confirmData.dinner ? 1 : 0);
      }

      if (setClauses.length > 0) {
        params.push(studentId, date);
        await conn.execute(
          `UPDATE meal_confirmations
             SET ${setClauses.join(', ')}
           WHERE student_id = ? AND date = ?`,
          params
        );
      }
    }

    await conn.commit();

    // Return the updated record
    const [rows] = await conn.execute(
      'SELECT * FROM meal_confirmations WHERE student_id = ? AND date = ? LIMIT 1',
      [studentId, date]
    );
    return mapConfirmation(rows[0] || null);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

// ── getCountsForDate ───────────────────────────────────────────
// Returns aggregated confirmation counts for a given date.
// Optional hostelFilter scopes the query to one hostel's students.
// Replaces: MealConfirmation.aggregate([...pipeline with $lookup])
const getCountsForDate = async (date, hostelFilter = null) => {
  const pool = getPool();
  let sql, params;

  if (hostelFilter) {
    // JOIN with users table to filter by hostel
    sql = `
      SELECT
        SUM(mc.breakfast)  AS breakfastCount,
        SUM(mc.lunch)      AS lunchCount,
        SUM(mc.dinner)     AS dinnerCount,
        COUNT(*)           AS totalStudents
      FROM meal_confirmations mc
      JOIN users u ON mc.student_id = u.id
      WHERE mc.date = ? AND u.hostel = ?`;
    params = [date, hostelFilter];
  } else {
    sql = `
      SELECT
        SUM(breakfast) AS breakfastCount,
        SUM(lunch)     AS lunchCount,
        SUM(dinner)    AS dinnerCount,
        COUNT(*)       AS totalStudents
      FROM meal_confirmations
      WHERE date = ?`;
    params = [date];
  }

  const [rows] = await pool.execute(sql, params);
  const r = rows[0] || {};
  return {
    breakfastCount : parseInt(r.breakfastCount) || 0,
    lunchCount     : parseInt(r.lunchCount)     || 0,
    dinnerCount    : parseInt(r.dinnerCount)    || 0,
    totalStudents  : parseInt(r.totalStudents)  || 0
  };
};

// ── getCountsForRange ──────────────────────────────────────────
// Returns per-date aggregated counts across a date range.
// Optional hostelFilter scopes to one hostel.
// Replaces: MealConfirmation.aggregate([...with $group by $date])
const getCountsForRange = async (start, end, hostelFilter = null) => {
  const pool = getPool();
  let sql, params;

  if (hostelFilter) {
    sql = `
      SELECT
        mc.date,
        SUM(mc.breakfast)  AS breakfastCount,
        SUM(mc.lunch)      AS lunchCount,
        SUM(mc.dinner)     AS dinnerCount,
        COUNT(*)           AS totalStudents
      FROM meal_confirmations mc
      JOIN users u ON mc.student_id = u.id
      WHERE mc.date BETWEEN ? AND ? AND u.hostel = ?
      GROUP BY mc.date
      ORDER BY mc.date ASC`;
    params = [start, end, hostelFilter];
  } else {
    sql = `
      SELECT
        date,
        SUM(breakfast) AS breakfastCount,
        SUM(lunch)     AS lunchCount,
        SUM(dinner)    AS dinnerCount,
        COUNT(*)       AS totalStudents
      FROM meal_confirmations
      WHERE date BETWEEN ? AND ?
      GROUP BY date
      ORDER BY date ASC`;
    params = [start, end];
  }

  const [rows] = await pool.execute(sql, params);
  return rows.map(r => ({
    date          : r.date,
    breakfastCount: parseInt(r.breakfastCount) || 0,
    lunchCount    : parseInt(r.lunchCount)     || 0,
    dinnerCount   : parseInt(r.dinnerCount)    || 0,
    totalStudents : parseInt(r.totalStudents)  || 0
  }));
};

// ── getSummaryTotals ───────────────────────────────────────────
// Used by analytics: total breakfast/lunch/dinner confirmed
// since a start date. Optional hostel filter via JOIN.
const getSummaryTotals = async (startDate, hostelFilter = null) => {
  const pool = getPool();
  let sql, params;

  if (hostelFilter) {
    sql = `
      SELECT
        SUM(mc.breakfast) AS breakfast,
        SUM(mc.lunch)     AS lunch,
        SUM(mc.dinner)    AS dinner
      FROM meal_confirmations mc
      JOIN users u ON mc.student_id = u.id
      WHERE mc.date >= ? AND u.hostel = ?`;
    params = [startDate, hostelFilter];
  } else {
    sql = `
      SELECT
        SUM(breakfast) AS breakfast,
        SUM(lunch)     AS lunch,
        SUM(dinner)    AS dinner
      FROM meal_confirmations
      WHERE date >= ?`;
    params = [startDate];
  }

  const [rows] = await pool.execute(sql, params);
  const r = rows[0] || {};
  return {
    breakfast : parseInt(r.breakfast) || 0,
    lunch     : parseInt(r.lunch)     || 0,
    dinner    : parseInt(r.dinner)    || 0
  };
};

// ── getDailyGrouped ────────────────────────────────────────────
// Used by participation trends and waste-trend analytics.
// Returns each date's totals grouped. Optional hostel filter.
const getDailyGrouped = async (startDate, hostelFilter = null) => {
  const pool = getPool();
  let sql, params;

  if (hostelFilter) {
    sql = `
      SELECT
        mc.date,
        SUM(mc.breakfast)  AS breakfastCount,
        SUM(mc.lunch)      AS lunchCount,
        SUM(mc.dinner)     AS dinnerCount,
        COUNT(*)           AS totalStudents
      FROM meal_confirmations mc
      JOIN users u ON mc.student_id = u.id
      WHERE mc.date >= ? AND u.hostel = ?
      GROUP BY mc.date
      ORDER BY mc.date ASC`;
    params = [startDate, hostelFilter];
  } else {
    sql = `
      SELECT
        date,
        SUM(breakfast) AS breakfastCount,
        SUM(lunch)     AS lunchCount,
        SUM(dinner)    AS dinnerCount,
        COUNT(*)       AS totalStudents
      FROM meal_confirmations
      WHERE date >= ?
      GROUP BY date
      ORDER BY date ASC`;
    params = [startDate];
  }

  const [rows] = await pool.execute(sql, params);
  return rows.map(r => ({
    date          : r.date,
    breakfastCount: parseInt(r.breakfastCount) || 0,
    lunchCount    : parseInt(r.lunchCount)     || 0,
    dinnerCount   : parseInt(r.dinnerCount)    || 0,
    totalStudents : parseInt(r.totalStudents)  || 0
  }));
};

// ── getHostelGrouped ───────────────────────────────────────────
// Analytics: confirmations grouped by hostel since startDate.
// Replaces the MongoDB $lookup + $group by hostel pipeline.
const getHostelGrouped = async (startDate) => {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT
       u.hostel,
       SUM(mc.breakfast)  AS breakfastTotal,
       SUM(mc.lunch)      AS lunchTotal,
       SUM(mc.dinner)     AS dinnerTotal,
       COUNT(*)           AS totalConfirmations
     FROM meal_confirmations mc
     JOIN users u ON mc.student_id = u.id
     WHERE mc.date >= ?
     GROUP BY u.hostel`,
    [startDate]
  );
  return rows.map(r => ({
    hostel             : r.hostel,
    breakfastTotal     : parseInt(r.breakfastTotal)     || 0,
    lunchTotal         : parseInt(r.lunchTotal)         || 0,
    dinnerTotal        : parseInt(r.dinnerTotal)        || 0,
    totalConfirmations : parseInt(r.totalConfirmations) || 0
  }));
};

// ── insertMany ─────────────────────────────────────────────────
// Bulk insert for the seed script. Uses INSERT IGNORE to skip duplicates.
const insertMany = async (records) => {
  const pool = getPool();
  for (const r of records) {
    await pool.execute(
      `INSERT IGNORE INTO meal_confirmations
         (student_id, roll_no, date, breakfast, lunch, dinner)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [r.studentId, r.rollNo, r.date, r.breakfast ? 1 : 0, r.lunch ? 1 : 0, r.dinner ? 1 : 0]
    );
  }
};

// ── countDocuments ─────────────────────────────────────────────
// Used by seed.js to check if confirmations already exist.
const countDocuments = async () => {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT COUNT(*) AS cnt FROM meal_confirmations');
  return rows[0].cnt;
};

module.exports = {
  findOne,
  upsert,
  getCountsForDate,
  getCountsForRange,
  getSummaryTotals,
  getDailyGrouped,
  getHostelGrouped,
  insertMany,
  countDocuments
};
