/**
 * config/db.js
 * ─────────────────────────────────────────────────────────────
 * MySQL connection pool — replaces the former Mongoose connect.
 *
 * Strategy:
 *  1. Open a temporary single connection (no database selected) to
 *     CREATE DATABASE IF NOT EXISTS (developer convenience).
 *  2. Create the main connection pool pointed at that database.
 *  3. Export `connectDB` (called once in server.js) and `getPool`
 *     (called by models/controllers on every request).
 *
 * `dateStrings: true` ensures DATE and DATETIME columns are returned
 * as 'YYYY-MM-DD' / 'YYYY-MM-DD HH:mm:ss' strings, matching the
 * format the rest of the codebase already expects.
 * ─────────────────────────────────────────────────────────────
 */
const mysql = require('mysql2/promise');

// Module-level pool reference — set once by connectDB()
let pool = null;

/**
 * connectDB()
 * Creates the target database if it does not exist, then initialises
 * and verifies the global connection pool.
 *
 * Called once at startup in server.js:
 *   connectDB().then(() => app.listen(...))
 *
 * @returns {Promise<Pool>} The mysql2 connection pool
 */
const connectDB = async () => {
  const host     = process.env.DB_HOST     || 'localhost';
  const port     = parseInt(process.env.DB_PORT) || 3306;
  const user     = process.env.DB_USER     || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME     || 'hosteldb';

  // ── Step 1: Create the database if it does not already exist ──
  // We connect without specifying a database so CREATE DATABASE works
  // even on a fresh MySQL installation.
  const tempConn = await mysql.createConnection({ host, port, user, password });
  await tempConn.execute(
    `CREATE DATABASE IF NOT EXISTS \`${database}\`
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await tempConn.end();

  // ── Step 2: Create the main connection pool ──
  pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections : true,
    connectionLimit    : 10,   // max simultaneous connections
    queueLimit         : 0,    // unlimited queue (0 = no limit)
    dateStrings        : true  // return DATE/DATETIME as 'YYYY-MM-DD' strings
  });

  // ── Step 3: Verify pool is reachable ──
  const conn = await pool.getConnection();
  console.log(`✅ MySQL Connected: ${host}:${port}/${database}`);
  conn.release();

  return pool;
};

/**
 * getPool()
 * Returns the active connection pool for use in models/controllers.
 * Throws a clear error if called before connectDB().
 *
 * Usage in models:
 *   const { getPool } = require('../config/db');
 *   const pool = getPool();
 *   const [rows] = await pool.execute('SELECT ...', [...]);
 *
 * @returns {Pool} mysql2 connection pool
 */
const getPool = () => {
  if (!pool) {
    throw new Error(
      'Database pool is not initialised. Ensure connectDB() is called before any query.'
    );
  }
  return pool;
};

// Default export stays compatible with existing server.js:
//   const connectDB = require('./config/db');
//   connectDB().then(...)
module.exports = connectDB;

// Named export allows models/controllers to get the pool:
//   const { getPool } = require('../config/db');
module.exports.getPool = getPool;
