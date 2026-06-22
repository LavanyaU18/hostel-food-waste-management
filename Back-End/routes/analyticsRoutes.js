const express = require('express');
const router = express.Router();
const {
  getDashboardSummary,
  getWasteForDate,
  getParticipationTrends,
  getMealPopularity,
  getHostelWiseReport,
  getWasteTrend
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');

router.get('/dashboard', protect, authorize('warden'), getDashboardSummary);
router.get('/waste/:date', protect, authorize('warden'), getWasteForDate);
router.get('/trends', protect, authorize('warden'), getParticipationTrends);
router.get('/meal-popularity', protect, authorize('warden'), getMealPopularity);
router.get('/hostel-wise', protect, authorize('warden'), getHostelWiseReport);
router.get('/waste-trend', protect, authorize('warden'), getWasteTrend);

module.exports = router;
