const express = require('express');
const router = express.Router();
const { recordAttendance, getAttendance, getAttendanceRange } = require('../controllers/attendanceController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');

router.post('/', protect, authorize('supervisor'), recordAttendance);
router.get('/range', protect, authorize('warden', 'supervisor'), getAttendanceRange);
router.get('/:date', protect, authorize('supervisor', 'warden'), getAttendance);

module.exports = router;
