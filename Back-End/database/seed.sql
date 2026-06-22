-- ====================================================================
-- Hostel Food Waste Management System — MySQL Seed Data
-- ====================================================================
-- Target DB   : MySQL 8.x
-- Re-runnable: Safe to run multiple times (uses INSERT IGNORE / ON DUPLICATE KEY UPDATE)
-- ====================================================================

USE `hosteldb`;

-- ── 1. WARDEN ACCOUNT ──
INSERT IGNORE INTO `users` (`name`, `username`, `password_hash`, `role`, `hostel`)
VALUES (
  'Chief Warden',
  'warden',
  '$2b$10$49Cfd6z0O4d1Q6IaXKEpKO0wEnJI2XgOxGcNyZu.etrx7ZO44NE96', -- hash of 'admin123'
  'warden',
  'All'
);

-- ── 2. SUPERVISOR ACCOUNT ──
INSERT IGNORE INTO `users` (`name`, `username`, `password_hash`, `role`, `hostel`)
VALUES (
  'Mess Supervisor',
  'supervisor',
  '$2b$10$49Cfd6z0O4d1Q6IaXKEpKO0wEnJI2XgOxGcNyZu.etrx7ZO44NE96', -- hash of 'admin123'
  'supervisor',
  'Veg Mess'
);

-- ── 3. WEEKLY MENU ──
INSERT IGNORE INTO `menus` (`day`, `breakfast`, `lunch`, `dinner`)
VALUES
  ('Monday',    'Dosa + Chutney',         'Rice + Sambar + Thali',    'Roti + Paneer Curry'),
  ('Tuesday',   'Idli + Sambar',           'Pulav + Raita',            'Veg Biryani + Curd'),
  ('Wednesday', 'Poha + Tea',              'Rice + Rasam + Papad',     'Chapati + Dal Fry'),
  ('Thursday',  'Paratha + Curd',          'Curd Rice + Pickle',       'Dal Tadka + Rice'),
  ('Friday',    'Upma + Chutney',          'Fried Rice + Manchurian',  'Mix Veg + Roti'),
  ('Saturday',  'Puri + Aloo Curry',       'Lemon Rice + Papad',       'Pasta + Soup'),
  ('Sunday',    'Chole Bhature',           'Special Thali',            'Noodles + Ice Cream');

-- ── 4. DEFAULT SETTINGS ──
INSERT IGNORE INTO `settings` (`id`, `breakfast_deadline`, `lunch_deadline`, `dinner_deadline`)
VALUES (1, '18:00', '18:00', '19:00')
ON DUPLICATE KEY UPDATE
  `breakfast_deadline` = '18:00',
  `lunch_deadline`     = '18:00',
  `dinner_deadline`    = '19:00';

-- ── 5. SAMPLE NOTICE ──
INSERT IGNORE INTO `notices` (`id`, `title`, `description`)
VALUES (
  1,
  'Welcome to Hostel Food Waste Management System',
  'Please confirm your meals before the deadline to help reduce food waste. Together we can make a difference!'
)
ON DUPLICATE KEY UPDATE
  `title`       = VALUES(`title`),
  `description` = VALUES(`description`);

-- ── 6. SAMPLE STUDENTS ──
INSERT IGNORE INTO `users` (`roll_no`, `name`, `department`, `hostel`, `role`)
VALUES
  ('2023', 'Arun Kumar',       'CSE',  'Veg Mess',     'student'),
  ('2026', 'Priya Sharma',      'CSE',  'Veg Mess',     'student'),
  ('EC2101', 'Rahul Verma',       'ECE',  'Non-Veg Mess', 'student'),
  ('EC2102', 'Sneha Reddy',       'ECE',  'Non-Veg Mess', 'student'),
  ('ME2101', 'Vikram Singh',      'MECH', 'Mega Mess',    'student'),
  ('ME2102', 'Ananya Gupta',      'MECH', 'Mega Mess',    'student'),
  ('EE2101', 'Karthik Rajan',     'EEE',  'Veg Mess',     'student'),
  ('EE2102', 'Deepika Nair',      'EEE',  'Non-Veg Mess', 'student'),
  ('IT2101', 'Mohammed Ismail',   'IT',   'Mega Mess',    'student'),
  ('IT2102', 'Lavanya Murthy',    'IT',   'Veg Mess',     'student');

-- ── 7. MOCK ATTENDANCE & CONFIRMATION GENERATOR ──
-- Insert confirmations and actual attendance for the past 7 days.
-- We use a loop or flat statements with CURDATE() arithmetic.

-- Day -1
INSERT IGNORE INTO `actual_attendance` (`date`, `hostel`, `breakfast_count`, `lunch_count`, `dinner_count`) VALUES
  (CURDATE() - INTERVAL 1 DAY, 'Veg Mess', 2, 3, 2),
  (CURDATE() - INTERVAL 1 DAY, 'Non-Veg Mess', 1, 2, 2),
  (CURDATE() - INTERVAL 1 DAY, 'Mega Mess', 2, 2, 1);

-- Day -2
INSERT IGNORE INTO `actual_attendance` (`date`, `hostel`, `breakfast_count`, `lunch_count`, `dinner_count`) VALUES
  (CURDATE() - INTERVAL 2 DAY, 'Veg Mess', 3, 2, 2),
  (CURDATE() - INTERVAL 2 DAY, 'Non-Veg Mess', 2, 2, 1),
  (CURDATE() - INTERVAL 2 DAY, 'Mega Mess', 1, 3, 2);

-- Day -3
INSERT IGNORE INTO `actual_attendance` (`date`, `hostel`, `breakfast_count`, `lunch_count`, `dinner_count`) VALUES
  (CURDATE() - INTERVAL 3 DAY, 'Veg Mess', 2, 2, 3),
  (CURDATE() - INTERVAL 3 DAY, 'Non-Veg Mess', 1, 3, 2),
  (CURDATE() - INTERVAL 3 DAY, 'Mega Mess', 2, 1, 2);

-- Day -4
INSERT IGNORE INTO `actual_attendance` (`date`, `hostel`, `breakfast_count`, `lunch_count`, `dinner_count`) VALUES
  (CURDATE() - INTERVAL 4 DAY, 'Veg Mess', 3, 3, 2),
  (CURDATE() - INTERVAL 4 DAY, 'Non-Veg Mess', 2, 1, 2),
  (CURDATE() - INTERVAL 4 DAY, 'Mega Mess', 1, 2, 2);

-- Day -5
INSERT IGNORE INTO `actual_attendance` (`date`, `hostel`, `breakfast_count`, `lunch_count`, `dinner_count`) VALUES
  (CURDATE() - INTERVAL 5 DAY, 'Veg Mess', 2, 1, 2),
  (CURDATE() - INTERVAL 5 DAY, 'Non-Veg Mess', 1, 2, 1),
  (CURDATE() - INTERVAL 5 DAY, 'Mega Mess', 2, 3, 2);

-- Day -6
INSERT IGNORE INTO `actual_attendance` (`date`, `hostel`, `breakfast_count`, `lunch_count`, `dinner_count`) VALUES
  (CURDATE() - INTERVAL 6 DAY, 'Veg Mess', 3, 2, 1),
  (CURDATE() - INTERVAL 6 DAY, 'Non-Veg Mess', 2, 3, 2),
  (CURDATE() - INTERVAL 6 DAY, 'Mega Mess', 1, 1, 2);

-- Day -7
INSERT IGNORE INTO `actual_attendance` (`date`, `hostel`, `breakfast_count`, `lunch_count`, `dinner_count`) VALUES
  (CURDATE() - INTERVAL 7 DAY, 'Veg Mess', 2, 3, 3),
  (CURDATE() - INTERVAL 7 DAY, 'Non-Veg Mess', 1, 2, 2),
  (CURDATE() - INTERVAL 7 DAY, 'Mega Mess', 2, 2, 1);


-- Student Confirmations for past 7 days (inserting for each of our 10 students)
-- student_id lookups are derived dynamically based on roll_no
INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 1 DAY, 1, 1, 1 FROM `users` WHERE `role` = 'student';

INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 2 DAY, 1, 0, 1 FROM `users` WHERE `role` = 'student' AND `roll_no` IN ('CS2101', 'CS2102', 'EC2101', 'EC2102', 'ME2101');
INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 2 DAY, 0, 1, 0 FROM `users` WHERE `role` = 'student' AND `roll_no` IN ('ME2102', 'EE2101', 'EE2102', 'IT2101', 'IT2102');

INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 3 DAY, 1, 1, 0 FROM `users` WHERE `role` = 'student' AND `roll_no` IN ('CS2101', 'EC2101', 'ME2101', 'EE2101', 'IT2101');
INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 3 DAY, 0, 1, 1 FROM `users` WHERE `role` = 'student' AND `roll_no` IN ('CS2102', 'EC2102', 'ME2102', 'EE2102', 'IT2102');

INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 4 DAY, 0, 1, 1 FROM `users` WHERE `role` = 'student';

INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 5 DAY, 1, 0, 1 FROM `users` WHERE `role` = 'student';

INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 6 DAY, 1, 1, 0 FROM `users` WHERE `role` = 'student';

INSERT IGNORE INTO `meal_confirmations` (`student_id`, `roll_no`, `date`, `breakfast`, `lunch`, `dinner`)
SELECT id, roll_no, CURDATE() - INTERVAL 7 DAY, 1, 1, 1 FROM `users` WHERE `role` = 'student';
