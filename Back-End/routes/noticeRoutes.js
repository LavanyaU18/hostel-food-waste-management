const express = require('express');
const router = express.Router();
const { getNotices, createNotice, updateNotice, deleteNotice } = require('../controllers/noticeController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');

router.get('/', protect, getNotices);
router.post('/', protect, authorize('warden'), createNotice);
router.put('/:id', protect, authorize('warden'), updateNotice);
router.delete('/:id', protect, authorize('warden'), deleteNotice);

module.exports = router;
