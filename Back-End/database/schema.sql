-- ====================================================================
-- Hostel Food Waste Management System — MySQL Schema
-- ====================================================================
-- Target DB   : MySQL 8.x
-- Character Set: utf8mb4 (full Unicode + emoji support)
-- Collation   : utf8mb4_unicode_ci (case-insensitive comparisons)
-- ====================================================================
-- NORMALIZATION NOTES (3NF):
--   * All non-key attributes depend only on the primary key (2NF ✓)
--   * No transitive dependencies (3NF ✓)
--   * `roll_no` is denormalized into meal_confirmations for performance
--     (avoids a JOIN in high-frequency student lookup queries)
-- ====================================================================

CREATE DATABASE IF NOT EXISTS `hosteldb`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `hosteldb`;

-- ====================================================================
-- TABLE: users
-- ====================================================================
-- Unified user table for all three roles: student, supervisor, warden.
-- Uses a `role` ENUM as a discriminator column.
--
-- Student  → has roll_no, no username/password
-- Staff    → has username + password_hash, no roll_no
--
-- Relationships:
--   PK: users.id
--   Referenced by: meal_confirmations.student_id (1:N)
-- ====================================================================
CREATE TABLE IF NOT EXISTS `users` (
  `id`            INT          NOT NULL AUTO_INCREMENT,
  `roll_no`       VARCHAR(50)  NULL     COMMENT 'Unique roll number — students only. NULL for staff.',
  `name`          VARCHAR(255) NOT NULL COMMENT 'Full display name.',
  `department`    VARCHAR(255) NULL     COMMENT 'Academic department — students only.',
  `hostel`        VARCHAR(255) NULL     COMMENT 'Assigned hostel/mess. Used for scoping supervisor access.',
  `username`      VARCHAR(255) NULL     COMMENT 'Login username — supervisors and wardens only.',
  `password_hash` VARCHAR(255) NULL     COMMENT 'bcrypt(10) hash. NULL for students (login via roll_no only).',
  `role`          ENUM('student','supervisor','warden')
                               NOT NULL COMMENT 'Access role discriminator.',
  `created_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  -- Primary Key
  PRIMARY KEY (`id`),

  -- Unique constraints (sparse — allow NULLs, only non-NULL values must be unique)
  UNIQUE KEY `uq_roll_no`  (`roll_no`),
  UNIQUE KEY `uq_username` (`username`),

  -- Performance indexes
  INDEX `idx_users_role`         (`role`),
  INDEX `idx_users_hostel`       (`hostel`),
  INDEX `idx_users_roll_no_role` (`roll_no`, `role`)   -- Composite for student login query
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='All system users: students, supervisors, wardens.';


-- ====================================================================
-- TABLE: meal_confirmations
-- ====================================================================
-- One record per student per day. Tracks each student's declared
-- intent to eat breakfast, lunch, and/or dinner.
-- Students toggle these before the warden-set cutoff deadline.
--
-- Relationships:
--   FK: meal_confirmations.student_id → users.id  (N:1)
--   UNIQUE(student_id, date) — ensures only one record per student/dayI have successfully installed MySQL Server 8.0 and created the database connection password.

Please give me the exact next steps required to run this project on MySQL.

1. Verify whether the migration is actually complete.
2. Check if any files still contain MongoDB or Mongoose references.
3. Tell me the exact values I should put in Back-End/.env.
4. Tell me whether I need to run schema.sql manually or if npm run seed will create everything automatically.
5. Give me the exact commands to run from the Back-End folder.
6. If npm run seed fails, tell me how to debug it.
7. After seeding, give me the exact command to start the backend and how to verify the database connection is successful.

Do not assume anything. Inspect the codebase and provide project-specific instructions only.


-- ====================================================================
CREATE TABLE IF NOT EXISTS `meal_confirmations` (
  `id`         INT        NOT NULL AUTO_INCREMENT,
  `student_id` INT        NOT NULL COMMENT 'FK → users.id. Must be a student-role user.',
  `roll_no`    VARCHAR(50) NOT NULL COMMENT 'Denormalized roll_no for fast lookups without JOIN.',
  `date`       DATE       NOT NULL COMMENT 'Confirmation date (YYYY-MM-DD).',
  `breakfast`  TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = confirmed eating breakfast, 0 = skipping.',
  `lunch`      TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = confirmed eating lunch, 0 = skipping.',
  `dinner`     TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = confirmed eating dinner, 0 = skipping.',
  `created_at` TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  -- Primary Key
  PRIMARY KEY (`id`),

  -- One confirmation record per student per calendar day (upsert target)
  UNIQUE KEY `uq_student_date` (`student_id`, `date`),

  -- Foreign Key: cascade delete if student is removed
  CONSTRAINT `fk_mc_student_id` FOREIGN KEY (`student_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,

  -- Performance indexes
  INDEX `idx_mc_date`         (`date`),               -- Date-based analytics queries
  INDEX `idx_mc_roll_no`      (`roll_no`),             -- Roll number lookups
  INDEX `idx_mc_student_date` (`student_id`, `date`)  -- Individual student status check
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Student meal confirmation toggles — one record per student per day.';


-- ====================================================================
-- TABLE: actual_attendance
-- ====================================================================
-- Recorded by the supervisor once per meal period per hostel.
-- Tracks the actual headcount of students who physically showed up.
-- This is compared to meal_confirmations to calculate food waste.
--
-- Relationships:
--   UNIQUE(date, hostel) — one record per hostel per day
--   Logically related to users.hostel (no FK; hostel is a free-form string)
-- ====================================================================
CREATE TABLE IF NOT EXISTS `actual_attendance` (
  `id`              INT          NOT NULL AUTO_INCREMENT,
  `date`            DATE         NOT NULL COMMENT 'Attendance date (YYYY-MM-DD).',
  `hostel`          VARCHAR(255) NOT NULL COMMENT 'Hostel/mess name (matches users.hostel values).',
  `breakfast_count` INT          NOT NULL DEFAULT 0 COMMENT 'Actual students who ate breakfast.',
  `lunch_count`     INT          NOT NULL DEFAULT 0 COMMENT 'Actual students who ate lunch.',
  `dinner_count`    INT          NOT NULL DEFAULT 0 COMMENT 'Actual students who ate dinner.',
  `created_at`      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  -- Primary Key
  PRIMARY KEY (`id`),

  -- One attendance record per hostel per day (supervisor upserts this)
  UNIQUE KEY `uq_date_hostel` (`date`, `hostel`),

  -- Performance indexes
  INDEX `idx_aa_date`   (`date`),    -- Range queries for analytics
  INDEX `idx_aa_hostel` (`hostel`)   -- Filter by hostel
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Supervisor-recorded actual meal attendance per hostel per day.';


-- ====================================================================
-- TABLE: menus
-- ====================================================================
-- Weekly meal plan. One row per day of the week (7 rows total).
-- Managed by the warden via the admin panel.
-- ====================================================================
CREATE TABLE IF NOT EXISTS `menus` (
  `id`         INT     NOT NULL AUTO_INCREMENT,
  `day`        ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')
               NOT NULL UNIQUE COMMENT 'Day of the week. Guaranteed unique — exactly 7 rows.',
  `breakfast`  VARCHAR(500) NOT NULL DEFAULT 'Not set' COMMENT 'Breakfast menu description.',
  `lunch`      VARCHAR(500) NOT NULL DEFAULT 'Not set' COMMENT 'Lunch menu description.',
  `dinner`     VARCHAR(500) NOT NULL DEFAULT 'Not set' COMMENT 'Dinner menu description.',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Weekly meal plan — one row per day of the week.';


-- ====================================================================
-- TABLE: notices
-- ====================================================================
-- Announcements posted by the warden. All roles can read notices.
-- Returned newest-first by default (ORDER BY created_at DESC).
-- ====================================================================
CREATE TABLE IF NOT EXISTS `notices` (
  `id`          INT          NOT NULL AUTO_INCREMENT,
  `title`       VARCHAR(500) NOT NULL COMMENT 'Short notice title.',
  `description` TEXT         NOT NULL COMMENT 'Full notice body text.',
  `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  -- Index to efficiently sort newest notices first
  INDEX `idx_notices_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Warden-posted announcements visible to all roles.';


-- ====================================================================
-- TABLE: settings
-- ====================================================================
-- Single-row application settings table.
-- Stores the meal cutoff deadlines (HH:MM format).
-- The application always reads id=1 and upserts id=1.
-- ====================================================================
CREATE TABLE IF NOT EXISTS `settings` (
  `id`                 INT        NOT NULL AUTO_INCREMENT,
  `breakfast_deadline` VARCHAR(5) NOT NULL DEFAULT '08:00' COMMENT 'HH:MM — after this time students cannot confirm/cancel breakfast.',
  `lunch_deadline`     VARCHAR(5) NOT NULL DEFAULT '12:00' COMMENT 'HH:MM — after this time students cannot confirm/cancel lunch.',
  `dinner_deadline`    VARCHAR(5) NOT NULL DEFAULT '19:00' COMMENT 'HH:MM — after this time students cannot confirm/cancel dinner.',
  `updated_at`         TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Single-row application settings (meal cutoff deadlines).';


-- ====================================================================
-- VIEW: DailyWasteReport
-- ====================================================================
-- Computes food waste per date per hostel by comparing:
--   - meal_confirmations (what students said they would eat)
--   - actual_attendance  (what supervisor recorded as eaten)
--
-- Food Waste % = MAX(0, (confirmed - actual) / confirmed * 100)
-- NULLIF prevents division by zero when confirmed = 0.
-- ====================================================================
CREATE OR REPLACE VIEW `DailyWasteReport` AS
SELECT
  mc.date,
  u.hostel,

  -- Confirmed meal counts (student intent)
  SUM(mc.breakfast)                  AS breakfast_confirmed,
  SUM(mc.lunch)                      AS lunch_confirmed,
  SUM(mc.dinner)                     AS dinner_confirmed,
  SUM(mc.breakfast + mc.lunch + mc.dinner) AS total_confirmed,

  -- Actual attendance (physical headcount)
  COALESCE(aa.breakfast_count, 0)    AS breakfast_actual,
  COALESCE(aa.lunch_count, 0)        AS lunch_actual,
  COALESCE(aa.dinner_count, 0)       AS dinner_actual,
  COALESCE(aa.breakfast_count + aa.lunch_count + aa.dinner_count, 0) AS total_actual,

  -- Waste percentage per meal type (rounded to 1 decimal, floor at 0%)
  GREATEST(0, ROUND(
    (SUM(mc.breakfast) - COALESCE(aa.breakfast_count, 0))
    / NULLIF(SUM(mc.breakfast), 0) * 100, 1
  )) AS breakfast_waste_pct,

  GREATEST(0, ROUND(
    (SUM(mc.lunch) - COALESCE(aa.lunch_count, 0))
    / NULLIF(SUM(mc.lunch), 0) * 100, 1
  )) AS lunch_waste_pct,

  GREATEST(0, ROUND(
    (SUM(mc.dinner) - COALESCE(aa.dinner_count, 0))
    / NULLIF(SUM(mc.dinner), 0) * 100, 1
  )) AS dinner_waste_pct

FROM `meal_confirmations` mc
JOIN `users` u ON mc.student_id = u.id
LEFT JOIN `actual_attendance` aa
  ON aa.date = mc.date AND aa.hostel = u.hostel
GROUP BY
  mc.date,
  u.hostel,
  aa.breakfast_count,
  aa.lunch_count,
  aa.dinner_count;


-- ====================================================================
-- VIEW: MonthlyParticipationReport
-- ====================================================================
-- Aggregates monthly meal participation per hostel.
-- Useful for the warden's long-term analytics dashboard.
-- ====================================================================
CREATE OR REPLACE VIEW `MonthlyParticipationReport` AS
SELECT
  DATE_FORMAT(mc.date, '%Y-%m')      AS month,
  u.hostel,
  COUNT(DISTINCT mc.student_id)      AS unique_students,
  COUNT(DISTINCT mc.date)            AS active_days,
  SUM(mc.breakfast)                  AS total_breakfast_confirmed,
  SUM(mc.lunch)                      AS total_lunch_confirmed,
  SUM(mc.dinner)                     AS total_dinner_confirmed,
  SUM(mc.breakfast + mc.lunch + mc.dinner) AS total_meals_confirmed
FROM `meal_confirmations` mc
JOIN `users` u ON mc.student_id = u.id
GROUP BY
  DATE_FORMAT(mc.date, '%Y-%m'),
  u.hostel
ORDER BY month DESC, u.hostel ASC;
