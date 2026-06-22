const express = require('express');
const router = express.Router();
const { getWeeklyMenu, getTodayMenu, updateWeeklyMenu } = require('../controllers/menuController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');

router.get('/', getWeeklyMenu);
router.get('/today', getTodayMenu);
router.put('/', protect, authorize('warden'), updateWeeklyMenu);

module.exports = router;
