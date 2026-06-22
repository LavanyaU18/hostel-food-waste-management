const express = require('express');
const router = express.Router();
const { uploadStudents, getStudents } = require('../controllers/uploadController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const upload = require('../middleware/upload');

router.post('/students', protect, authorize('warden'), upload.single('file'), uploadStudents);
router.get('/students', protect, authorize('warden'), getStudents);

module.exports = router;
