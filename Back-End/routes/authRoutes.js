const express = require('express');
const router = express.Router();
const { studentLogin, staffLogin, registerSupervisor, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');

router.post('/login/student', studentLogin);
router.post('/login', staffLogin);
router.post('/register', protect, authorize('warden'), registerSupervisor);
router.get('/me', protect, getMe);

module.exports = router;
