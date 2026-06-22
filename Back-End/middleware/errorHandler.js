/**
 * middleware/errorHandler.js
 * ─────────────────────────────────────────────────────────────
 * Central error handler — replaces Mongoose-specific error handling
 * with MySQL-specific equivalents.
 *
 * Changes from original:
 *   REMOVED: CastError (Mongoose ObjectId parse failure)
 *   REMOVED: err.code === 11000 (Mongoose duplicate key)
 *   REMOVED: err.name === 'ValidationError' (Mongoose schema validation)
 *   ADDED  : err.code === 'ER_DUP_ENTRY' (MySQL unique constraint violation)
 *
 * JWT errors are unchanged.
 * ─────────────────────────────────────────────────────────────
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message    = err.message || 'Internal Server Error';

  // ── MySQL: duplicate entry (unique constraint violation) ──────
  // Thrown when INSERT/UPDATE violates a UNIQUE KEY.
  // MySQL error code: 'ER_DUP_ENTRY', errno: 1062
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 400;
    // Extract the duplicate field name from MySQL's error message
    // Format: "Duplicate entry 'value' for key 'table.uq_field'"
    const match = err.message.match(/for key '(.+?)'/);
    const field  = match ? match[1].replace(/.*\./, '') : 'field';
    message = `Duplicate value: '${field}' already exists`;
  }

  // ── MySQL: connection/query errors ─────────────────────────────
  if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR') {
    statusCode = 503;
    message    = 'Database connection error';
  }

  // ── JWT errors (unchanged from original) ──────────────────────
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message    = 'Invalid token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message    = 'Token expired';
  }

  res.status(statusCode).json({
    message,
    // Only include stack trace in development
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack
  });
};

module.exports = { errorHandler };
