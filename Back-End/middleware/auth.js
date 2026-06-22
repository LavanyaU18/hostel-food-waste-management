/**
 * middleware/auth.js
 * ─────────────────────────────────────────────────────────────
 * JWT authentication middleware — unchanged in logic.
 *
 * Only change from the original:
 *   User.findById(decoded.id).select('-password')
 *   → User.findById(decoded.id)  (MySQL model already excludes password_hash)
 *
 * The decoded.id from the JWT is the MySQL integer user ID.
 * ─────────────────────────────────────────────────────────────
 */
const jwt  = require('jsonwebtoken');
const User = require('../models/User');

/**
 * protect
 * Validates the Bearer token, looks up the user in MySQL,
 * and attaches the user object to req.user for downstream handlers.
 */
const protect = async (req, res, next) => {
  let token;

  // Extract Bearer token from Authorization header
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }

  try {
    // Verify signature and expiry; throws JsonWebTokenError / TokenExpiredError on failure
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Load the current user from MySQL (password_hash excluded by findById)
    req.user = await User.findById(decoded.id);

    if (!req.user) {
      return res.status(401).json({ message: 'User not found' });
    }

    next();
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized, token invalid' });
  }
};

module.exports = { protect };
