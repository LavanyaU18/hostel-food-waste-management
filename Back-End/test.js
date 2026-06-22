/**
 * test.js — MySQL Edition
 * ─────────────────────────────────────────────────────────────
 * Verification test script to ensure database query functions work.
 * Run with: node test.js
 * ─────────────────────────────────────────────────────────────
 */
require('dotenv').config();
const connectDB = require('./config/db');
const MealConfirmation = require('./models/MealConfirmation');

(async () => {
    try {
        console.log("---- Initialising MySQL Database Connection ----");
        await connectDB();
        
        console.log("\n---- Testing countDocuments ----");
        const count = await MealConfirmation.countDocuments();
        console.log("MealConfirmation Count:", count);

        console.log("\n---- Testing getCountsForDate ----");
        const today = new Date().toISOString().split('T')[0];
        const countsToday = await MealConfirmation.getCountsForDate(today);
        console.log(`Counts for date ${today}:`, countsToday);

        console.log("\n---- Testing getDailyGrouped (past 7 days) ----");
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const startDate = sevenDaysAgo.toISOString().split('T')[0];
        const dailyGrouped = await MealConfirmation.getDailyGrouped(startDate);
        console.log("Daily Grouped Result:", dailyGrouped);

    } catch(e) {
        console.error("❌ Test failed:", e.message);
    } finally {
        process.exit(0);
    }
})();
