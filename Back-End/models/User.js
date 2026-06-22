/**
 * models/User.js
 * ─────────────────────────────────────────────────────────────
 * MySQL query functions replacing the Mongoose User schema.
 *
 * Key changes from Mongoose:
 *  - No schema/ORM — plain parameterised SQL via mysql2
 *  - Password hashing stays in JS (bcryptjs) — same as before
 *  - All returned objects include `_id` alias of `id` so existing
 *    controller code that references `user._id` continues to work
 *  - `password_hash` is EXCLUDED from all public-facing functions
 *    (use findByUsernameWithPassword for auth comparison only)
 * ─────────────────────────────────────────────────────────────
 */
const bcrypt   = require('bcryptjs');
const { getPool } = require('../config/db');

// ── Row mapper ─────────────────────────────────────────────────
// Converts a MySQL snake_case row → camelCase object that matches
// the shape controllers/middleware already expect.
// password_hash is intentionally excluded from the public mapper.
const mapUser = (row) => {
  if (!row) return null;
  return {
    id          : row.id,
    _id         : row.id,           // backward-compat alias (controllers use _id)
    rollNo      : row.roll_no,
    name        : row.name,
    department  : row.department,
    hostel      : row.hostel,
    username    : row.username,
    role        : row.role,
    createdAt   : row.created_at,
    updatedAt   : row.updated_at
    // password_hash deliberately omitted
  };
};

// ── findById ───────────────────────────────────────────────────
// Used by auth middleware to populate req.user from JWT payload.
// Does NOT return password_hash (safe to attach to req).
const findById = async (id) => {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT id, roll_no, name, department, hostel, username, role, created_at, updated_at
       FROM users WHERE id = ? LIMIT 1`,
    [id]
  );
  return mapUser(rows[0] || null);
};

// ── findByUsername ─────────────────────────────────────────────
// Used by staffLogin and registerSupervisor (duplicate-check).
// Includes password_hash so auth can call bcrypt.compare().
const findByUsername = async (username) => {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT * FROM users WHERE username = ? LIMIT 1`,
    [username]
  );
  if (!rows[0]) return null;
  // Return raw row including password_hash for auth comparison
  return { ...mapUser(rows[0]), password_hash: rows[0].password_hash };
};

// ── findByRollNo ───────────────────────────────────────────────
// Used by studentLogin. Matches roll_no AND role = 'student'.
const findByRollNo = async (rollNo, role = 'student') => {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT id, roll_no, name, department, hostel, username, role, created_at, updated_at
       FROM users WHERE roll_no = ? AND role = ? LIMIT 1`,
    [rollNo, role]
  );
  return mapUser(rows[0] || null);
};

// ── create ─────────────────────────────────────────────────────
// Creates a new user. Hashes password if provided.
// Returns the created user (without password_hash).
const create = async ({ name, username, password, rollNo, department, hostel, role }) => {
  const pool = getPool();

  // Hash password for staff accounts; students have no password
  let passwordHash = null;
  if (password) {
    const salt = await bcrypt.genSalt(10);
    passwordHash = await bcrypt.hash(password, salt);
  }

  const [result] = await pool.execute(
    `INSERT INTO users (roll_no, name, department, hostel, username, password_hash, role)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      rollNo      || null,
      name,
      department  || null,
      hostel      || null,
      username    || null,
      passwordHash,
      role
    ]
  );

  // Return the newly created user
  return findById(result.insertId);
};

// ── findOne ────────────────────────────────────────────────────
// Generic single-record finder. Accepts a filter object.
// Supported filter keys: username, rollNo, role.
// Used by registerSupervisor duplicate-check.
const findOne = async (filter) => {
  const pool = getPool();
  const conditions = [];
  const params     = [];

  if (filter.username !== undefined) { conditions.push('username = ?'); params.push(filter.username); }
  if (filter.rollNo   !== undefined) { conditions.push('roll_no = ?');  params.push(filter.rollNo);   }
  if (filter.role     !== undefined) { conditions.push('role = ?');     params.push(filter.role);     }

  if (conditions.length === 0) return null;

  const [rows] = await pool.execute(
    `SELECT id, roll_no, name, department, hostel, username, role, created_at, updated_at
       FROM users WHERE ${conditions.join(' AND ')} LIMIT 1`,
    params
  );
  return mapUser(rows[0] || null);
};

// ── find ───────────────────────────────────────────────────────
// Returns an array of users matching the given filter.
// Equivalent to Mongoose's User.find(filter).select(...).sort(...)
// Supported filters: role, hostel.
const find = async (filter = {}, { sortBy = 'roll_no', order = 'ASC' } = {}) => {
  const pool = getPool();
  const conditions = [];
  const params     = [];

  if (filter.role   !== undefined) { conditions.push('role = ?');   params.push(filter.role);   }
  if (filter.hostel !== undefined) { conditions.push('hostel = ?'); params.push(filter.hostel); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT id, roll_no, name, department, hostel, username, role, created_at, updated_at
       FROM users ${where} ORDER BY ${sortBy} ${order}`,
    params
  );
  return rows.map(mapUser);
};

// ── countDocuments ─────────────────────────────────────────────
// Returns number of users matching the given filter.
// Equivalent to Mongoose's User.countDocuments(filter).
const countDocuments = async (filter = {}) => {
  const pool = getPool();
  const conditions = [];
  const params     = [];

  if (filter.role   !== undefined) { conditions.push('role = ?');   params.push(filter.role);   }
  if (filter.hostel !== undefined) { conditions.push('hostel = ?'); params.push(filter.hostel); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS cnt FROM users ${where}`,
    params
  );
  return rows[0].cnt;
};

// ── findOneAndUpdate (upsert) ──────────────────────────────────
// Used by uploadController for bulk student import.
// On rollNo match → UPDATE; otherwise → INSERT.
// Returns { isNew: Boolean } for the caller to track insert/update counts.
const upsertByRollNo = async (student) => {
  const pool = getPool();

  // Check if the student already exists (for insert/update tracking)
  const [existing] = await pool.execute(
    'SELECT id FROM users WHERE roll_no = ?',
    [student.rollNo]
  );
  const isNew = existing.length === 0;

  // Upsert using ON DUPLICATE KEY UPDATE
  await pool.execute(
    `INSERT INTO users (roll_no, name, department, hostel, role)
     VALUES (?, ?, ?, ?, 'student')
     ON DUPLICATE KEY UPDATE
       name       = VALUES(name),
       department = VALUES(department),
       hostel     = VALUES(hostel)`,
    [student.rollNo, student.name, student.department, student.hostel]
  );

  return { isNew };
};

// ── insertMany ─────────────────────────────────────────────────
// Bulk insert students — used by seed.js.
// Ignores duplicates (INSERT IGNORE).
const insertMany = async (students) => {
  const pool = getPool();
  for (const s of students) {
    await pool.execute(
      `INSERT IGNORE INTO users (roll_no, name, department, hostel, role)
       VALUES (?, ?, ?, ?, 'student')`,
      [s.rollNo, s.name, s.department || null, s.hostel || null]
    );
  }
};

// ── groupByHostel ──────────────────────────────────────────────
// Analytics: returns student counts grouped by hostel name.
// Replaces the MongoDB aggregate: [{ $match: { role: 'student' } },
//   { $group: { _id: '$hostel', count: { $sum: 1 } } }]
const groupByHostel = async () => {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT hostel, COUNT(*) AS count
       FROM users WHERE role = 'student'
       GROUP BY hostel`
  );
  return rows; // [{ hostel: 'Veg Mess', count: 4 }, ...]
};

// ── matchPassword ──────────────────────────────────────────────
// Compare plain-text password with stored bcrypt hash.
// Replaces the Mongoose instance method `user.matchPassword()`.
const matchPassword = async (plainText, hash) => {
  if (!hash) return false;
  return bcrypt.compare(plainText, hash);
};

module.exports = {
  findById,
  findByUsername,
  findByRollNo,
  create,
  findOne,
  find,
  countDocuments,
  upsertByRollNo,
  insertMany,
  groupByHostel,
  matchPassword
};
