/**
 * models/Notice.js
 * ─────────────────────────────────────────────────────────────
 * MySQL query functions replacing the Mongoose Notice schema.
 * Full CRUD: create, read-all, update, delete.
 * Notices are returned newest-first (ORDER BY created_at DESC).
 * ─────────────────────────────────────────────────────────────
 */
const { getPool } = require('../config/db');

// ── Row mapper ─────────────────────────────────────────────────
const mapNotice = (row) => {
  if (!row) return null;
  return {
    id          : row.id,
    _id         : row.id,       // backward-compat alias
    title       : row.title,
    description : row.description,
    createdAt   : row.created_at,
    updatedAt   : row.updated_at
  };
};

// ── find ───────────────────────────────────────────────────────
// Returns all notices sorted newest-first.
// Replaces: Notice.find().sort({ createdAt: -1 })
const find = async () => {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM notices ORDER BY created_at DESC'
  );
  return rows.map(mapNotice);
};

// ── findById ───────────────────────────────────────────────────
// Fetch a single notice by numeric ID.
// Replaces: Notice.findById(id)
const findById = async (id) => {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM notices WHERE id = ? LIMIT 1',
    [id]
  );
  return mapNotice(rows[0] || null);
};

// ── create ─────────────────────────────────────────────────────
// Insert a new notice. Returns the created notice.
// Replaces: Notice.create({ title, description })
const create = async (title, description) => {
  const pool = getPool();
  const [result] = await pool.execute(
    'INSERT INTO notices (title, description) VALUES (?, ?)',
    [title, description]
  );
  return findById(result.insertId);
};

// ── update ─────────────────────────────────────────────────────
// Update an existing notice's title and/or description.
// Replaces: notice.title = ...; notice.description = ...; notice.save()
const update = async (id, title, description) => {
  const pool = getPool();
  await pool.execute(
    'UPDATE notices SET title = ?, description = ? WHERE id = ?',
    [title, description, id]
  );
  return findById(id);
};

// ── deleteById ─────────────────────────────────────────────────
// Delete a notice by numeric ID.
// Replaces: Notice.findByIdAndDelete(id)
const deleteById = async (id) => {
  const pool = getPool();
  const [result] = await pool.execute(
    'DELETE FROM notices WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
};

// ── countDocuments ─────────────────────────────────────────────
// Used by seed.js to check if notices already exist.
const countDocuments = async () => {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT COUNT(*) AS cnt FROM notices');
  return rows[0].cnt;
};

module.exports = { find, findById, create, update, deleteById, countDocuments };
