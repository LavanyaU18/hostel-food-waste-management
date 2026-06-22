/**
 * controllers/noticeController.js
 * ─────────────────────────────────────────────────────────────
 * Notice CRUD — logic unchanged, queries updated to use MySQL Notice model.
 *
 * Key changes from original:
 *  - Notice.find().sort({ createdAt: -1 }) → Notice.find()
 *    (MySQL model uses ORDER BY created_at DESC internally)
 *  - Notice.findById(id) → Notice.findById(id)  (same API, MySQL impl)
 *  - Notice.create({ title, description }) → Notice.create(title, description)
 *  - notice.title = ...; notice.save() → Notice.update(id, title, description)
 *  - Notice.findByIdAndDelete(id) → Notice.deleteById(id)
 * ─────────────────────────────────────────────────────────────
 */
const Notice = require('../models/Notice');

// ── getNotices ─────────────────────────────────────────────────
// @route  GET /api/notices
// @access All roles
// Returns all notices newest-first.
const getNotices = async (req, res, next) => {
  try {
    const notices = await Notice.find();
    res.json(notices);
  } catch (error) {
    next(error);
  }
};

// ── createNotice ───────────────────────────────────────────────
// @route  POST /api/notices
// @access Warden
const createNotice = async (req, res, next) => {
  try {
    const { title, description } = req.body;

    if (!title || !description) {
      res.status(400);
      throw new Error('Title and description are required');
    }

    const notice = await Notice.create(title, description);
    res.status(201).json({ message: 'Notice created', notice });
  } catch (error) {
    next(error);
  }
};

// ── updateNotice ───────────────────────────────────────────────
// @route  PUT /api/notices/:id
// @access Warden
const updateNotice = async (req, res, next) => {
  try {
    const { title, description } = req.body;

    // Verify the notice exists before updating
    const existing = await Notice.findById(req.params.id);
    if (!existing) {
      res.status(404);
      throw new Error('Notice not found');
    }

    // Update with new values (fall back to existing if not provided)
    const notice = await Notice.update(
      req.params.id,
      title       || existing.title,
      description || existing.description
    );

    res.json({ message: 'Notice updated', notice });
  } catch (error) {
    next(error);
  }
};

// ── deleteNotice ───────────────────────────────────────────────
// @route  DELETE /api/notices/:id
// @access Warden
const deleteNotice = async (req, res, next) => {
  try {
    const existing = await Notice.findById(req.params.id);
    if (!existing) {
      res.status(404);
      throw new Error('Notice not found');
    }

    await Notice.deleteById(req.params.id);
    res.json({ message: 'Notice deleted' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getNotices, createNotice, updateNotice, deleteNotice };
