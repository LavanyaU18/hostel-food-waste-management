/**
 * seed.js — MySQL Edition
 * ─────────────────────────────────────────────────────────────
 * Self-contained seeding script for MySQL.
 * Run with: npm run seed
 *
 * What this script does:
 *  1. Connects to MySQL and creates the database (auto via connectDB)
 *  2. Creates all tables (CREATE TABLE IF NOT EXISTS)
 *  3. Inserts demo data:
 *     - 1 Warden account    (username: warden, password: admin123)
 *     - 1 Supervisor account (username: supervisor, password: admin123)
 *     - 10 Student accounts  (login via roll number, no password)
 *     - 7-day weekly menu
 *     - Default meal deadline settings
 *     - 1 sample notice
 *     - 7 days of mock meal confirmations
 *     - 7 days of mock actual attendance (per hostel)
 * ─────────────────────────────────────────────────────────────
 */
require('dotenv').config();
const bcrypt    = require('bcryptjs');
const connectDB = require('./config/db');
const { getPool } = require('./config/db');

// ── Table DDL (mirrors database/schema.sql) ────────────────────
// Included inline so `npm run seed` is fully self-contained.
const CREATE_TABLES_SQL = [
  // users table
  `CREATE TABLE IF NOT EXISTS \`users\` (
    \`id\`            INT          NOT NULL AUTO_INCREMENT,
    \`roll_no\`       VARCHAR(50)  NULL,
    \`name\`          VARCHAR(255) NOT NULL,
    \`department\`    VARCHAR(255) NULL,
    \`hostel\`        VARCHAR(255) NULL,
    \`username\`      VARCHAR(255) NULL,
    \`password_hash\` VARCHAR(255) NULL,
    \`role\`          ENUM('student','supervisor','warden') NOT NULL,
    \`created_at\`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_roll_no\`  (\`roll_no\`),
    UNIQUE KEY \`uq_username\` (\`username\`),
    INDEX \`idx_users_role\`         (\`role\`),
    INDEX \`idx_users_hostel\`       (\`hostel\`),
    INDEX \`idx_users_roll_no_role\` (\`roll_no\`, \`role\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  // meal_confirmations table
  `CREATE TABLE IF NOT EXISTS \`meal_confirmations\` (
    \`id\`         INT        NOT NULL AUTO_INCREMENT,
    \`student_id\` INT        NOT NULL,
    \`roll_no\`    VARCHAR(50) NOT NULL,
    \`date\`       DATE       NOT NULL,
    \`breakfast\`  TINYINT(1) NOT NULL DEFAULT 0,
    \`lunch\`      TINYINT(1) NOT NULL DEFAULT 0,
    \`dinner\`     TINYINT(1) NOT NULL DEFAULT 0,
    \`created_at\` TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_student_date\` (\`student_id\`, \`date\`),
    CONSTRAINT \`fk_mc_student_id\` FOREIGN KEY (\`student_id\`)
      REFERENCES \`users\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
    INDEX \`idx_mc_date\`         (\`date\`),
    INDEX \`idx_mc_roll_no\`      (\`roll_no\`),
    INDEX \`idx_mc_student_date\` (\`student_id\`, \`date\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  // actual_attendance table
  `CREATE TABLE IF NOT EXISTS \`actual_attendance\` (
    \`id\`              INT          NOT NULL AUTO_INCREMENT,
    \`date\`            DATE         NOT NULL,
    \`hostel\`          VARCHAR(255) NOT NULL,
    \`breakfast_count\` INT          NOT NULL DEFAULT 0,
    \`lunch_count\`     INT          NOT NULL DEFAULT 0,
    \`dinner_count\`    INT          NOT NULL DEFAULT 0,
    \`created_at\`      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\`      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_date_hostel\` (\`date\`, \`hostel\`),
    INDEX \`idx_aa_date\`   (\`date\`),
    INDEX \`idx_aa_hostel\` (\`hostel\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  // menus table
  `CREATE TABLE IF NOT EXISTS \`menus\` (
    \`id\`         INT     NOT NULL AUTO_INCREMENT,
    \`day\`        ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')
                   NOT NULL UNIQUE,
    \`breakfast\`  VARCHAR(500) NOT NULL DEFAULT 'Not set',
    \`lunch\`      VARCHAR(500) NOT NULL DEFAULT 'Not set',
    \`dinner\`     VARCHAR(500) NOT NULL DEFAULT 'Not set',
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  // notices table
  `CREATE TABLE IF NOT EXISTS \`notices\` (
    \`id\`          INT          NOT NULL AUTO_INCREMENT,
    \`title\`       VARCHAR(500) NOT NULL,
    \`description\` TEXT         NOT NULL,
    \`created_at\`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    INDEX \`idx_notices_created_at\` (\`created_at\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  // settings table
  `CREATE TABLE IF NOT EXISTS \`settings\` (
    \`id\`                 INT        NOT NULL AUTO_INCREMENT,
    \`breakfast_deadline\` VARCHAR(5) NOT NULL DEFAULT '08:00',
    \`lunch_deadline\`     VARCHAR(5) NOT NULL DEFAULT '12:00',
    \`dinner_deadline\`    VARCHAR(5) NOT NULL DEFAULT '19:00',
    \`updated_at\`         TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
];

// ── Views DDL ──────────────────────────────────────────────────
const CREATE_VIEWS_SQL = [
  `CREATE OR REPLACE VIEW \`DailyWasteReport\` AS
   SELECT
     mc.date, u.hostel,
     SUM(mc.breakfast) AS breakfast_confirmed,
     SUM(mc.lunch)     AS lunch_confirmed,
     SUM(mc.dinner)    AS dinner_confirmed,
     SUM(mc.breakfast + mc.lunch + mc.dinner) AS total_confirmed,
     COALESCE(aa.breakfast_count, 0) AS breakfast_actual,
     COALESCE(aa.lunch_count, 0)     AS lunch_actual,
     COALESCE(aa.dinner_count, 0)    AS dinner_actual,
     COALESCE(aa.breakfast_count + aa.lunch_count + aa.dinner_count, 0) AS total_actual,
     GREATEST(0, ROUND((SUM(mc.breakfast) - COALESCE(aa.breakfast_count,0)) / NULLIF(SUM(mc.breakfast),0)*100,1)) AS breakfast_waste_pct,
     GREATEST(0, ROUND((SUM(mc.lunch)     - COALESCE(aa.lunch_count,0))     / NULLIF(SUM(mc.lunch),0)*100,1))     AS lunch_waste_pct,
     GREATEST(0, ROUND((SUM(mc.dinner)    - COALESCE(aa.dinner_count,0))    / NULLIF(SUM(mc.dinner),0)*100,1))    AS dinner_waste_pct
   FROM meal_confirmations mc
   JOIN users u ON mc.student_id = u.id
   LEFT JOIN actual_attendance aa ON aa.date = mc.date AND aa.hostel = u.hostel
   GROUP BY mc.date, u.hostel, aa.breakfast_count, aa.lunch_count, aa.dinner_count`,

  `CREATE OR REPLACE VIEW \`MonthlyParticipationReport\` AS
   SELECT
     DATE_FORMAT(mc.date,'%Y-%m') AS month, u.hostel,
     COUNT(DISTINCT mc.student_id) AS unique_students,
     COUNT(DISTINCT mc.date)       AS active_days,
     SUM(mc.breakfast)             AS total_breakfast_confirmed,
     SUM(mc.lunch)                 AS total_lunch_confirmed,
     SUM(mc.dinner)                AS total_dinner_confirmed,
     SUM(mc.breakfast+mc.lunch+mc.dinner) AS total_meals_confirmed
   FROM meal_confirmations mc
   JOIN users u ON mc.student_id = u.id
   GROUP BY DATE_FORMAT(mc.date,'%Y-%m'), u.hostel
   ORDER BY month DESC, u.hostel`
];

// ── Main seed function ─────────────────────────────────────────
const seedData = async () => {
  try {
    // Connect to MySQL and auto-create the database
    await connectDB();
    const pool = getPool();
    console.log('Connected to MySQL for seeding...\n');

    // ── Step 1: Create all tables ──────────────────────────────
    console.log('📋 Creating tables...');
    for (const sql of CREATE_TABLES_SQL) {
      await pool.execute(sql);
    }
    for (const sql of CREATE_VIEWS_SQL) {
      await pool.query(sql);  // Views use CREATE OR REPLACE — use query() for multi-line
    }
    console.log('✅ All tables and views created/verified\n');

    // ── Step 2: Warden account ─────────────────────────────────
    const [existingWarden] = await pool.execute(
      "SELECT id FROM users WHERE username = 'warden'"
    );
    if (existingWarden.length === 0) {
      const wardenHash = await bcrypt.hash('admin123', 10);
      await pool.execute(
        `INSERT INTO users (name, username, password_hash, role, hostel)
         VALUES ('Chief Warden', 'warden', ?, 'warden', 'All')`,
        [wardenHash]
      );
      console.log('✅ Default Warden account created (username: warden, password: admin123)');
    } else {
      console.log('⏩ Warden account already exists');
    }

    // ── Step 3: Supervisor account ─────────────────────────────
    const [existingSup] = await pool.execute(
      "SELECT id FROM users WHERE username = 'supervisor'"
    );
    if (existingSup.length === 0) {
      const supHash = await bcrypt.hash('admin123', 10);
      await pool.execute(
        `INSERT INTO users (name, username, password_hash, role, hostel)
         VALUES ('Mess Supervisor', 'supervisor', ?, 'supervisor', 'Veg Mess')`,
        [supHash]
      );
      console.log('✅ Default Supervisor account created (username: supervisor, password: admin123)');
    } else {
      console.log('⏩ Supervisor account already exists');
    }

    // ── Step 4: Weekly menu ────────────────────────────────────
    const [[menuCount]] = await pool.execute('SELECT COUNT(*) AS cnt FROM menus');
    if (menuCount.cnt === 0) {
      const weeklyMenu = [
        { day: 'Monday',    breakfast: 'Dosa + Chutney',         lunch: 'Rice + Sambar + Thali',    dinner: 'Roti + Paneer Curry' },
        { day: 'Tuesday',   breakfast: 'Idli + Sambar',           lunch: 'Pulav + Raita',            dinner: 'Veg Biryani + Curd' },
        { day: 'Wednesday', breakfast: 'Poha + Tea',              lunch: 'Rice + Rasam + Papad',     dinner: 'Chapati + Dal Fry' },
        { day: 'Thursday',  breakfast: 'Paratha + Curd',          lunch: 'Curd Rice + Pickle',       dinner: 'Dal Tadka + Rice' },
        { day: 'Friday',    breakfast: 'Upma + Chutney',          lunch: 'Fried Rice + Manchurian',  dinner: 'Mix Veg + Roti' },
        { day: 'Saturday',  breakfast: 'Puri + Aloo Curry',       lunch: 'Lemon Rice + Papad',       dinner: 'Pasta + Soup' },
        { day: 'Sunday',    breakfast: 'Chole Bhature',           lunch: 'Special Thali',            dinner: 'Noodles + Ice Cream' }
      ];
      for (const m of weeklyMenu) {
        await pool.execute(
          'INSERT IGNORE INTO menus (day, breakfast, lunch, dinner) VALUES (?, ?, ?, ?)',
          [m.day, m.breakfast, m.lunch, m.dinner]
        );
      }
      console.log('✅ Weekly menu seeded');
    } else {
      console.log('⏩ Menu already exists');
    }

    // ── Step 5: Settings ───────────────────────────────────────
    const [[settingsCount]] = await pool.execute('SELECT COUNT(*) AS cnt FROM settings');
    if (settingsCount.cnt === 0) {
      await pool.execute(
        "INSERT INTO settings (breakfast_deadline, lunch_deadline, dinner_deadline) VALUES ('18:00', '18:00', '19:00')"
      );
      console.log('✅ Default meal deadlines set (B: 18:00, L: 18:00, D: 19:00)');
    } else {
      console.log('⏩ Settings already exist');
    }

    // ── Step 6: Sample notice ──────────────────────────────────
    const [[noticeCount]] = await pool.execute('SELECT COUNT(*) AS cnt FROM notices');
    if (noticeCount.cnt === 0) {
      await pool.execute(
        `INSERT INTO notices (title, description) VALUES (?, ?)`,
        [
          'Welcome to Hostel Food Waste Management System',
          'Please confirm your meals before the deadline to help reduce food waste. Together we can make a difference!'
        ]
      );
      console.log('✅ Sample notice created');
    } else {
      console.log('⏩ Notices already exist');
    }

    // ── Step 7: Sample students ────────────────────────────────
    const [[studentCount]] = await pool.execute(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'student'"
    );
    if (studentCount.cnt === 0) {
      const sampleStudents = [
        { rollNo: 'CS2101', name: 'Arun Kumar',       department: 'CSE',  hostel: 'Veg Mess'     },
        { rollNo: 'CS2102', name: 'Priya Sharma',      department: 'CSE',  hostel: 'Veg Mess'     },
        { rollNo: 'EC2101', name: 'Rahul Verma',       department: 'ECE',  hostel: 'Non-Veg Mess' },
        { rollNo: 'EC2102', name: 'Sneha Reddy',       department: 'ECE',  hostel: 'Non-Veg Mess' },
        { rollNo: 'ME2101', name: 'Vikram Singh',      department: 'MECH', hostel: 'Mega Mess'    },
        { rollNo: 'ME2102', name: 'Ananya Gupta',      department: 'MECH', hostel: 'Mega Mess'    },
        { rollNo: 'EE2101', name: 'Karthik Rajan',     department: 'EEE',  hostel: 'Veg Mess'     },
        { rollNo: 'EE2102', name: 'Deepika Nair',      department: 'EEE',  hostel: 'Non-Veg Mess' },
        { rollNo: 'IT2101', name: 'Mohammed Ismail',   department: 'IT',   hostel: 'Mega Mess'    },
        { rollNo: 'IT2102', name: 'Lavanya Murthy',    department: 'IT',   hostel: 'Veg Mess'     }
      ];
      for (const s of sampleStudents) {
        await pool.execute(
          'INSERT IGNORE INTO users (roll_no, name, department, hostel, role) VALUES (?, ?, ?, ?, "student")',
          [s.rollNo, s.name, s.department, s.hostel]
        );
      }
      console.log('✅ 10 sample students created');
    } else {
      console.log(`⏩ ${studentCount.cnt} students already exist`);
    }

    // ── Step 8: Sample meal confirmations (last 7 days) ────────
    const [[confirmCount]] = await pool.execute('SELECT COUNT(*) AS cnt FROM meal_confirmations');
    if (confirmCount.cnt === 0) {
      const [students] = await pool.execute(
        "SELECT id, roll_no FROM users WHERE role = 'student'"
      );

      for (let daysAgo = 1; daysAgo <= 7; daysAgo++) {
        const d = new Date();
        d.setDate(d.getDate() - daysAgo);
        const dateStr = d.toISOString().split('T')[0];

        for (const student of students) {
          const breakfast = Math.random() > 0.3 ? 1 : 0;
          const lunch     = Math.random() > 0.2 ? 1 : 0;
          const dinner    = Math.random() > 0.25 ? 1 : 0;
          await pool.execute(
            `INSERT IGNORE INTO meal_confirmations
               (student_id, roll_no, date, breakfast, lunch, dinner)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [student.id, student.roll_no, dateStr, breakfast, lunch, dinner]
          );
        }
      }

      const [[finalCount]] = await pool.execute('SELECT COUNT(*) AS cnt FROM meal_confirmations');
      console.log(`✅ ${finalCount.cnt} sample meal confirmations created (7 days)`);
    } else {
      console.log('⏩ Meal confirmations already exist');
    }

    // ── Step 9: Sample actual attendance (last 7 days) ─────────
    const [[actualCount]] = await pool.execute('SELECT COUNT(*) AS cnt FROM actual_attendance');
    if (actualCount.cnt === 0) {
      const hostels = ['Veg Mess', 'Non-Veg Mess', 'Mega Mess'];

      for (let daysAgo = 1; daysAgo <= 7; daysAgo++) {
        const d = new Date();
        d.setDate(d.getDate() - daysAgo);
        const dateStr = d.toISOString().split('T')[0];

        for (const hostel of hostels) {
          const b = Math.floor(Math.random() * 2) + 1; // 1-2 per hostel
          const l = Math.floor(Math.random() * 3) + 1; // 1-3 per hostel
          const dn = Math.floor(Math.random() * 2) + 1; // 1-2 per hostel
          await pool.execute(
            `INSERT IGNORE INTO actual_attendance
               (date, hostel, breakfast_count, lunch_count, dinner_count)
             VALUES (?, ?, ?, ?, ?)`,
            [dateStr, hostel, b, l, dn]
          );
        }
      }

      const [[finalActual]] = await pool.execute('SELECT COUNT(*) AS cnt FROM actual_attendance');
      console.log(`✅ ${finalActual.cnt} sample actual attendance records created (per hostel)`);
    } else {
      console.log('⏩ Actual attendance records already exist');
    }

    // ── Done ───────────────────────────────────────────────────
    console.log('\n🎉 Seeding complete!');
    console.log('\n📋 Login credentials:');
    console.log('   Warden     → username: warden,     password: admin123');
    console.log('   Supervisor → username: supervisor, password: admin123');
    console.log('   Student    → rollNo: CS2101 (or any of: CS2102, EC2101, EC2102, ME2101, ME2102, EE2101, EE2102, IT2101, IT2102)');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    console.error(error);
    process.exit(1);
  }
};

seedData();
