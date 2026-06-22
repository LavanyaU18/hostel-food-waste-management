const express = require('express');
const router = express.Router();
const {
  submitConfirmation,
  getMyConfirmation,
  getConfirmationCounts,
  getConfirmationCountsRange
} = require('../controllers/mealConfirmController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');

router.post('/', protect, authorize('student'), submitConfirmation);
router.get('/my', protect, authorize('student'), getMyConfirmation);
router.get('/count/:date', protect, authorize('supervisor', 'warden'), getConfirmationCounts);
router.get('/counts/range', protect, authorize('warden'), getConfirmationCountsRange);

module.exports = router;
