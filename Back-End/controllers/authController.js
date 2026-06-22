/**
 * controllers/authController.js
 * ─────────────────────────────────────────────────────────────
 * Authentication handlers — logic unchanged, database calls updated
 * to use MySQL User model functions.
 *
 * Key changes from original:
 *  - user._id → user.id   (MySQL returns integer `id`, not ObjectId `_id`;
 *    the model also aliases `_id = id` for backward compat, but we use
 *    `id` directly here for clarity)
 *  - User.findOne({ username }) → User.findByUsername(username)
 *  - User.findOne({ rollNo, role }) → User.findByRollNo(rollNo, role)
 *  - user.matchPassword(pw) → User.matchPassword(pw, user.password_hash)
 *  - User.create(data) → User.create(data)  (same API, different impl)
 * ─────────────────────────────────────────────────────────────
 */
const jwt  = require('jsonwebtoken');
const User = require('../models/User');

// ── Helper: generate JWT ───────────────────────────────────────
// Payload: { id, role }  — id is now a MySQL integer
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// ── studentLogin ───────────────────────────────────────────────
// @route  POST /api/auth/login/student
// @access Public
// Students log in using only their roll number (no password).
const studentLogin = async (req, res, next) => {
  try {
    const { rollNo } = req.body;

    if (!rollNo) {
      res.status(400);
      throw new Error('Roll number is required');
    }

    // Lookup by roll_no + role = 'student' in MySQL
    const student = await User.findByRollNo(rollNo.trim().toUpperCase(), 'student');

    if (!student) {
      res.status(401);
      throw new Error('Student not found. Please contact your warden.');
    }

    // Generate JWT with MySQL integer id
    const token = generateToken(student.id, student.role);

    res.json({
      message : 'Login successful',
      token,
      user    : {
        id         : student.id,
        rollNo     : student.rollNo,
        name       : student.name,
        department : student.department,
        hostel     : student.hostel,
        role       : student.role
      }
    });
  } catch (error) {
    next(error);
  }
};

// ── staffLogin ─────────────────────────────────────────────────
// @route  POST /api/auth/login
// @access Public
// Supervisors and wardens log in with username + password.
const staffLogin = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400);
      throw new Error('Username and password are required');
    }

    // findByUsername returns the user WITH password_hash for auth comparison
    const user = await User.findByUsername(username.trim());

    if (!user) {
      res.status(401);
      throw new Error('Invalid username or password');
    }

    if (user.role === 'student') {
      res.status(401);
      throw new Error('Students must login using Roll Number');
    }

    // Compare plain-text password against bcrypt hash from DB
    const isMatch = await User.matchPassword(password, user.password_hash);

    if (!isMatch) {
      res.status(401);
      throw new Error('Invalid username or password');
    }

    const token = generateToken(user.id, user.role);

    res.json({
      message : 'Login successful',
      token,
      user    : {
        id       : user.id,
        name     : user.name,
        username : user.username,
        role     : user.role,
        hostel   : user.hostel
      }
    });
  } catch (error) {
    next(error);
  }
};

// ── registerSupervisor ─────────────────────────────────────────
// @route  POST /api/auth/register
// @access Warden
// Creates a new supervisor account. Warden-only endpoint.
const registerSupervisor = async (req, res, next) => {
  try {
    const { name, username, password, hostel } = req.body;

    if (!name || !username || !password) {
      res.status(400);
      throw new Error('Name, username, and password are required');
    }

    // Check for existing username (MySQL unique constraint would also catch this,
    // but we give a friendlier error message here)
    const existingUser = await User.findOne({ username: username.trim() });
    if (existingUser) {
      res.status(400);
      throw new Error('Username already exists');
    }

    // Create supervisor — password hashing is handled inside User.create()
    const user = await User.create({
      name     : name.trim(),
      username : username.trim(),
      password,
      hostel   : hostel || '',
      role     : 'supervisor'
    });

    res.status(201).json({
      message : 'Supervisor account created successfully',
      user    : {
        id       : user.id,
        name     : user.name,
        username : user.username,
        role     : user.role,
        hostel   : user.hostel
      }
    });
  } catch (error) {
    next(error);
  }
};

// ── getMe ──────────────────────────────────────────────────────
// @route  GET /api/auth/me
// @access Authenticated (any role)
// Returns the profile of the currently authenticated user.
// req.user is set by the protect middleware (already mapped, no password).
const getMe = async (req, res, next) => {
  try {
    const user = req.user;
    res.json({
      id         : user.id,
      rollNo     : user.rollNo,
      name       : user.name,
      department : user.department,
      hostel     : user.hostel,
      username   : user.username,
      role       : user.role
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { studentLogin, staffLogin, registerSupervisor, getMe };
