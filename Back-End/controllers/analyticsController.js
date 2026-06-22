/**
 * controllers/analyticsController.js
 * ─────────────────────────────────────────────────────────────
 * Analytics dashboard — all 6 MongoDB aggregate pipelines converted
 * to equivalent MySQL queries with GROUP BY, JOINs, and SUM().
 *
 * Every function's response JSON shape is IDENTICAL to the original.
 * The frontend charts and dashboard cards will work without any change.
 *
 * MongoDB → MySQL query mapping summary:
 *  $match  → WHERE clause
 *  $lookup → JOIN
 *  $unwind → (implicit in JOIN)
 *  $group  → GROUP BY + SUM()/COUNT()
 *  $sort   → ORDER BY
 *  $sum $cond $eq → SUM(field) where field is TINYINT 0/1
 * ─────────────────────────────────────────────────────────────
 */
const MealConfirmation = require('../models/MealConfirmation');
const ActualAttendance = require('../models/ActualAttendance');
const User             = require('../models/User');
const Menu             = require('../models/Menu');

// ── Date helpers ───────────────────────────────────────────────
const getTodayStr  = () => new Date().toISOString().split('T')[0];

const getDateStr   = (daysAgo) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
};

// ── getDashboardSummary ────────────────────────────────────────
// @route  GET /api/analytics/dashboard
// @access Warden
// Summary cards: total students, today's meal counts, participation
// rate, waste %, most/least popular meals (last 30 days).
const getDashboardSummary = async (req, res, next) => {
  try {
    const { hostel } = req.query;
    const today       = getTodayStr();

    // ── 1. Total students (optional hostel scope) ──────────────
    // Replaces: User.countDocuments({ role: 'student', [hostel] })
    const studentFilter = { role: 'student' };
    if (hostel) studentFilter.hostel = hostel;
    const totalStudents = await User.countDocuments(studentFilter);

    // ── 2. Today's confirmation totals ────────────────────────
    // Replaces: MealConfirmation.aggregate([
    //   { $match: { date: today } },
    //   { $lookup: users }, { $unwind }, { $match hostel },
    //   { $group: { breakfastCount, lunchCount, dinnerCount, total } }
    // ])
    const todayData = await MealConfirmation.getCountsForDate(today, hostel || null);

    // ── 3. Participation rate ──────────────────────────────────
    const totalConfirmedMeals = todayData.breakfastCount + todayData.lunchCount + todayData.dinnerCount;
    const maxPossible         = totalStudents * 3; // 3 meals × all students
    const participationRate   = maxPossible > 0
      ? Math.round((totalConfirmedMeals / maxPossible) * 100)
      : 0;

    // ── 4. Today's actual attendance (for waste calc) ──────────
    // Replaces: ActualAttendance.aggregate([{ $match }, { $group: sum }])
    const actualData = await ActualAttendance.getSummaryForDate(today, hostel || null);

    let wastePercentage = 0;
    if (totalConfirmedMeals > 0) {
      const totalActual = actualData.breakfastCount + actualData.lunchCount + actualData.dinnerCount;
      wastePercentage   = Math.max(0, Math.round(
        ((totalConfirmedMeals - totalActual) / totalConfirmedMeals) * 100
      ));
    }

    // ── 5. Meal popularity (last 30 days) ─────────────────────
    // Replaces: MealConfirmation.aggregate([{ $match date>=30dAgo },
    //   optional $lookup + $match hostel,
    //   { $group: { breakfast: $sum, lunch: $sum, dinner: $sum } }
    // ])
    const thirtyDaysAgo  = getDateStr(30);
    const popularityData = await MealConfirmation.getSummaryTotals(thirtyDaysAgo, hostel || null);

    let mostPopularMeal  = 'N/A';
    let leastPopularMeal = 'N/A';

    const meals = [
      { name: 'Breakfast', count: popularityData.breakfast },
      { name: 'Lunch',     count: popularityData.lunch     },
      { name: 'Dinner',    count: popularityData.dinner    }
    ];
    meals.sort((a, b) => b.count - a.count);
    mostPopularMeal  = meals[0].name;
    leastPopularMeal = meals[meals.length - 1].name;

    // ── Response (identical shape to original) ─────────────────
    res.json({
      totalStudents,
      todayConfirmations : todayData.totalStudents,
      breakfastConfirmed : todayData.breakfastCount,
      lunchConfirmed     : todayData.lunchCount,
      dinnerConfirmed    : todayData.dinnerCount,
      participationRate,
      wastePercentage,
      mostPopularMeal,
      leastPopularMeal
    });
  } catch (error) {
    next(error);
  }
};

// ── getWasteForDate ────────────────────────────────────────────
// @route  GET /api/analytics/waste/:date
// @access Warden
// Waste breakdown for a specific date: per-meal confirmed vs actual.
const getWasteForDate = async (req, res, next) => {
  try {
    const { date }     = req.params;
    const { hostel }   = req.query;
    const targetDate   = date || getTodayStr();

    // ── Confirmed meals for this date ─────────────────────────
    // Replaces: MealConfirmation.aggregate([{ $match date }, optional $lookup, { $group }])
    const confirmed = await MealConfirmation.getCountsForDate(targetDate, hostel || null);

    // ── Actual attendance for this date ───────────────────────
    // Replaces: ActualAttendance.aggregate([{ $match date+hostel }, { $group: sum }])
    const actualData = await ActualAttendance.getSummaryForDate(targetDate, hostel || null);

    // ── Waste % helper: (conf - actual) / conf * 100, floored at 0 ──
    const calcWaste = (conf, act) => {
      if (conf === 0) return 0;
      return Math.max(0, Math.round(((conf - act) / conf) * 1000) / 10);
    };

    // ── Response (identical shape to original) ─────────────────
    res.json({
      date : targetDate,
      breakfast : {
        confirmed      : confirmed.breakfastCount,
        actual         : actualData.breakfastCount,
        difference     : confirmed.breakfastCount - actualData.breakfastCount,
        wastePercentage: calcWaste(confirmed.breakfastCount, actualData.breakfastCount)
      },
      lunch : {
        confirmed      : confirmed.lunchCount,
        actual         : actualData.lunchCount,
        difference     : confirmed.lunchCount - actualData.lunchCount,
        wastePercentage: calcWaste(confirmed.lunchCount, actualData.lunchCount)
      },
      dinner : {
        confirmed      : confirmed.dinnerCount,
        actual         : actualData.dinnerCount,
        difference     : confirmed.dinnerCount - actualData.dinnerCount,
        wastePercentage: calcWaste(confirmed.dinnerCount, actualData.dinnerCount)
      },
      overall : {
        totalConfirmed : confirmed.breakfastCount + confirmed.lunchCount + confirmed.dinnerCount,
        totalActual    : actualData.breakfastCount + actualData.lunchCount + actualData.dinnerCount,
        wastePercentage: calcWaste(
          confirmed.breakfastCount + confirmed.lunchCount + confirmed.dinnerCount,
          actualData.breakfastCount + actualData.lunchCount + actualData.dinnerCount
        )
      }
    });
  } catch (error) {
    next(error);
  }
};

// ── getParticipationTrends ─────────────────────────────────────
// @route  GET /api/analytics/trends?period=daily|weekly|monthly
// @access Warden
// Participation rate per day over the requested period.
const getParticipationTrends = async (req, res, next) => {
  try {
    const { period = 'daily', hostel } = req.query;

    let daysBack;
    switch (period) {
      case 'weekly' : daysBack = 49;  break; // 7 weeks
      case 'monthly': daysBack = 180; break; // 6 months
      default       : daysBack = 14;  break; // 2 weeks daily
    }

    const startDate = getDateStr(daysBack);

    // ── Total students in scope ───────────────────────────────
    const studentFilter = { role: 'student' };
    if (hostel) studentFilter.hostel = hostel;
    const totalStudents = await User.countDocuments(studentFilter);

    // ── Confirmations grouped by date ─────────────────────────
    // Replaces: MealConfirmation.aggregate([
    //   { $match: { date: { $gte: startDate } } },
    //   optional $lookup+$match hostel,
    //   { $group: { _id: '$date', breakfastCount, lunchCount, dinnerCount } },
    //   { $sort: { _id: 1 } }
    // ])
    const confirmations = await MealConfirmation.getDailyGrouped(startDate, hostel || null);

    const trends = confirmations.map(c => ({
      date              : c.date,
      breakfast         : c.breakfastCount,
      lunch             : c.lunchCount,
      dinner            : c.dinnerCount,
      total             : c.breakfastCount + c.lunchCount + c.dinnerCount,
      participationRate : totalStudents > 0
        ? Math.round(((c.breakfastCount + c.lunchCount + c.dinnerCount) / (totalStudents * 3)) * 100)
        : 0
    }));

    res.json({ period, totalStudents, trends });
  } catch (error) {
    next(error);
  }
};

// ── getMealPopularity ──────────────────────────────────────────
// @route  GET /api/analytics/meal-popularity
// @access Warden
// Correlates confirmation counts with menu items to rank food items
// by popularity over the last 30 days.
const getMealPopularity = async (req, res, next) => {
  try {
    const thirtyDaysAgo = getDateStr(30);

    // ── 1. Daily confirmation totals for last 30 days ─────────
    // Replaces: MealConfirmation.aggregate([
    //   { $match: { date: { $gte: thirtyDaysAgo } } },
    //   { $group: { _id: '$date', breakfastCount, lunchCount, dinnerCount } }
    // ])
    const confirmations = await MealConfirmation.getDailyGrouped(thirtyDaysAgo);

    // ── 2. Weekly menu items ───────────────────────────────────
    // Replaces: Menu.find().lean() + menuByDay map
    const menus     = await Menu.find();
    const menuByDay = {};
    menus.forEach(m => { menuByDay[m.day] = m; });

    // ── 3. Correlate dates with day-of-week menu items ─────────
    // Unchanged logic from original (pure JS computation)
    const dayNames      = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const menuItemCounts = {};

    for (const conf of confirmations) {
      // conf.date is a 'YYYY-MM-DD' string (dateStrings:true)
      const d       = new Date(conf.date + 'T00:00:00');
      const dayName = dayNames[d.getDay()];
      const menu    = menuByDay[dayName];

      if (menu) {
        // Tally breakfast item
        if (menu.breakfast) {
          if (!menuItemCounts[menu.breakfast]) {
            menuItemCounts[menu.breakfast] = { meal: 'Breakfast', count: 0, days: 0 };
          }
          menuItemCounts[menu.breakfast].count += conf.breakfastCount;
          menuItemCounts[menu.breakfast].days  += 1;
        }
        // Tally lunch item
        if (menu.lunch) {
          if (!menuItemCounts[menu.lunch]) {
            menuItemCounts[menu.lunch] = { meal: 'Lunch', count: 0, days: 0 };
          }
          menuItemCounts[menu.lunch].count += conf.lunchCount;
          menuItemCounts[menu.lunch].days  += 1;
        }
        // Tally dinner item
        if (menu.dinner) {
          if (!menuItemCounts[menu.dinner]) {
            menuItemCounts[menu.dinner] = { meal: 'Dinner', count: 0, days: 0 };
          }
          menuItemCounts[menu.dinner].count += conf.dinnerCount;
          menuItemCounts[menu.dinner].days  += 1;
        }
      }
    }

    const items = Object.entries(menuItemCounts).map(([item, data]) => ({
      item           : item,
      mealType       : data.meal,
      totalAttendance: data.count,
      avgAttendance  : data.days > 0 ? Math.round(data.count / data.days) : 0
    }));

    items.sort((a, b) => b.totalAttendance - a.totalAttendance);

    res.json({
      mostPopular  : items.slice(0, 5),
      leastPopular : items.slice(-5).reverse(),
      allItems     : items
    });
  } catch (error) {
    next(error);
  }
};

// ── getHostelWiseReport ────────────────────────────────────────
// @route  GET /api/analytics/hostel-wise
// @access Warden
// Participation and waste metrics grouped by hostel for the last 7 days.
const getHostelWiseReport = async (req, res, next) => {
  try {
    const sevenDaysAgo = getDateStr(7);

    // ── 1. Students per hostel ─────────────────────────────────
    // Replaces: User.aggregate([
    //   { $match: { role: 'student' } },
    //   { $group: { _id: '$hostel', count: { $sum: 1 } } }
    // ])
    const hostelStudents = await User.groupByHostel();

    // ── 2. Confirmations last 7 days grouped by hostel ─────────
    // Replaces: MealConfirmation.aggregate([
    //   { $match: { date: { $gte: sevenDaysAgo } } },
    //   { $lookup users }, { $unwind },
    //   { $group: { _id: '$student.hostel', breakfastTotal, ... } }
    // ])
    const confirmations = await MealConfirmation.getHostelGrouped(sevenDaysAgo);

    // ── 3. Actual attendance last 7 days grouped by hostel ─────
    // Replaces: ActualAttendance.aggregate([
    //   { $match: { date: { $gte: sevenDaysAgo } } },
    //   { $group: { _id: '$hostel', actualTotal: { $sum: $add [...] } } }
    // ])
    const actualAttendances = await ActualAttendance.getHostelGrouped(sevenDaysAgo);

    // ── 4. Merge into hostelMap (identical logic to original) ──
    const hostelMap = {};
    hostelStudents.forEach(h => {
      hostelMap[h.hostel] = {
        hostel           : h.hostel,
        totalStudents    : h.count,
        breakfast        : 0,
        lunch            : 0,
        dinner           : 0,
        participationRate: 0,
        wastePercentage  : 0
      };
    });

    // Populate confirmations
    confirmations.forEach(c => {
      if (hostelMap[c.hostel]) {
        hostelMap[c.hostel].breakfast = c.breakfastTotal;
        hostelMap[c.hostel].lunch     = c.lunchTotal;
        hostelMap[c.hostel].dinner    = c.dinnerTotal;
        const total = c.breakfastTotal + c.lunchTotal + c.dinnerTotal;
        const max   = hostelMap[c.hostel].totalStudents * 3 * 7; // 3 meals × 7 days
        hostelMap[c.hostel].participationRate = max > 0
          ? Math.round((total / max) * 100) : 0;
        hostelMap[c.hostel].totalConfirmed = total;
      }
    });

    // Populate actuals and calculate waste
    actualAttendances.forEach(a => {
      if (hostelMap[a.hostel]) {
        const confirmed = hostelMap[a.hostel].totalConfirmed || 0;
        const actual    = a.actualTotal;
        const waste     = confirmed > 0
          ? Math.max(0, Math.round(((confirmed - actual) / confirmed) * 100))
          : 0;
        hostelMap[a.hostel].wastePercentage = waste;
      }
    });

    res.json(Object.values(hostelMap));
  } catch (error) {
    next(error);
  }
};

// ── getWasteTrend ──────────────────────────────────────────────
// @route  GET /api/analytics/waste-trend?days=14
// @access Warden
// Daily waste trend chart data over N days (default 14).
const getWasteTrend = async (req, res, next) => {
  try {
    const { days = 14, hostel } = req.query;
    const startDate             = getDateStr(parseInt(days));

    // ── 1. Confirmed meals per day ─────────────────────────────
    // Replaces: MealConfirmation.aggregate([
    //   { $match: { date: { $gte: startDate } } },
    //   optional $lookup + $match hostel,
    //   { $group: { _id: '$date', breakfastConfirmed, lunchConfirmed, dinnerConfirmed } },
    //   { $sort: { _id: 1 } }
    // ])
    const confirmations = await MealConfirmation.getDailyGrouped(startDate, hostel || null);

    // ── 2. Actual attendance per day ───────────────────────────
    // Replaces: ActualAttendance.aggregate([
    //   { $match: { date: { $gte: startDate }, hostel? } },
    //   { $group: { _id: '$date', breakfastCount, lunchCount, dinnerCount } }
    // ])
    const actuals = await ActualAttendance.getDailyGrouped(startDate, hostel || null);

    // ── 3. Merge: build date-keyed maps ───────────────────────
    const actualMap = {};
    actuals.forEach(a => { actualMap[a.date] = a; });

    const confMap = {};
    confirmations.forEach(c => { confMap[c.date] = c; });

    // Union of all dates from both datasets (some dates may only have one)
    const allDates   = new Set([...Object.keys(confMap), ...Object.keys(actualMap)]);
    const sortedDates = Array.from(allDates).sort();

    const trend = sortedDates.map(date => {
      const c      = confMap[date]   || { breakfastCount: 0, lunchCount: 0, dinnerCount: 0 };
      const actual = actualMap[date] || { breakfastCount: 0, lunchCount: 0, dinnerCount: 0 };

      const totalConfirmed = c.breakfastCount + c.lunchCount + c.dinnerCount;
      const totalActual    = actual.breakfastCount + actual.lunchCount + actual.dinnerCount;

      const wastePercentage = totalConfirmed > 0
        ? Math.max(0, Math.round(((totalConfirmed - totalActual) / totalConfirmed) * 100))
        : 0;

      return { date, confirmed: totalConfirmed, actual: totalActual, wastePercentage };
    });

    res.json(trend);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardSummary,
  getWasteForDate,
  getParticipationTrends,
  getMealPopularity,
  getHostelWiseReport,
  getWasteTrend
};
