# 📋 Complete Workflow & Functionalities — Hostel Food Waste Management System

The **Hostel Food Waste Management System** is a full-stack web application designed to reduce food waste in hostel mess halls. It functions by comparing student **meal confirmations** (declared intent to eat) with **actual attendance headcounts** (recorded at the mess by supervisors), giving wardens comprehensive analytics to optimize food preparation.

---

## 👥 System Roles & Permissions

The system operates with three distinct user roles:

| Role | Access Level | Primary Functionalities |
| :--- | :--- | :--- |
| **Student** | Student Portal | View menus, see Warden notices, toggle meal confirmations for Breakfast, Lunch, and Dinner (with deadline constraints). |
| **Mess Supervisor** | Supervisor Portal | View menus, view announcements, record actual daily student headcounts for each meal period. |
| **Warden** | Warden Admin Dashboard | Edit menus, set/modify confirmation deadlines, manage notices, register supervisors, bulk-upload students via Excel/CSV, and view full analytics (waste percentages, participation, popularity trends). |

---

## 🔄 Core Workflows (Step-by-Step)

### 1. Initial Setup Workflow (Warden)
Before students can declare meal intents, the Warden configures the initial system parameters:
1. **Set Deadlines:** The Warden defines the cutoff times for meal declarations (e.g. Breakfast: 08:00, Lunch: 12:00, Dinner: 19:00).
2. **Create Menu:** The Warden schedules the weekly menu (Monday to Sunday) for all three daily meals.
3. **User Onboarding:**
   - **Supervisors:** The Warden registers Mess Supervisor accounts (e.g. `supervisor`) scoped to specific mess halls (e.g., *Veg Mess*, *Non-Veg Mess*, *Mega Mess*).
   - **Students:** The Warden bulk-imports student profiles via Excel/CSV spreadsheet upload. The system automatically inserts or updates student records matching their roll numbers.
4. **Publish Announcements:** The Warden publishes rules, system notices, or menu change alerts.

### 2. Daily Student Operations (Meal Confirmation)
1. **Authentication:** A student logs in by entering only their unique **Roll Number** (e.g., `CS2101`, `2023`). No password is required.
2. **Dashboard Overview:** The student sees today's active menu, current cutoff deadlines, and active Warden announcements.
3. **Confirming Attendance:**
   - The student toggles the status switches for **Breakfast**, **Lunch**, and/or **Dinner** for the current day.
   - **Deadline Constraint:** The system checks the current server time against the Warden-set deadlines:
     - If the cutoff deadline for a meal has not passed, the student can freely toggle between "Eating" and "Skipping".
     - If the deadline has passed, the toggle locks, preventing changes.
4. **Submit:** Confirmations are saved instantly to the MySQL database.

### 3. Daily Supervisor Operations (Attendance Input)
1. **Authentication:** The Supervisor logs in using their secure credentials (Username: `supervisor` / Password: `admin123`).
2. **Mess Operations:** During or after meal hours, the supervisor physically counts the students dining at the mess.
3. **Submit Headcount:**
   - In the Supervisor Portal, they select the date and input the **actual headcount** of students who ate Breakfast, Lunch, and Dinner.
   - Click **Submit Attendance**. This data is recorded under the supervisor's scoped hostel mess.

### 4. System Analytics & Waste Calculation Workflow (Warden)
Once meal confirmations and actual headcounts are in the database, the analytics engine takes over:
1. **Auto-Aggregation:** The MySQL database runs built-in analytical views (`DailyWasteReport` and `MonthlyParticipationReport`) to compare declarations vs actual attendance.
2. **Formula:**
   $$\text{Meal Waste \%} = \max\left(0, \frac{\text{Confirmed Headcount} - \text{Actual Headcount}}{\text{Confirmed Headcount}} \times 100\right)$$
   *(This calculates the percentage of prepared meals that went unconsumed because confirmed students did not show up).*
3. **Visualization:** The Warden opens their dashboard to check:
   - **Dashboard Cards:** Quick overview of total students, today's participation rate, average waste %, and the most popular meal.
   - **Waste Analysis Chart:** Daily breakdown of waste per meal (Breakfast, Lunch, Dinner).
   - **Participation Trends:** Interactive Chart.js graphs mapping student turnout over time (Daily, Weekly, Monthly).
   - **Meal Popularity:** Identifies which menu items have the highest confirmation rates so the kitchen can adjust food quantity dynamically.
   - **Hostel-wise comparison:** Identifies which mess hall has the highest waste rates.

---

## 🛠️ Detailed Functionalities

### 💻 Student Dashboard
* **Today's Menu:** Displays the breakfast, lunch, and dinner items scheduled for the current day.
* **Meal Toggles:** Active checkboxes for Breakfast, Lunch, and Dinner. Toggles are dynamically disabled with visual lock icons if the current time exceeds the respective meal's deadline.
* **Deadlines Display:** Shows the exact cutoff time for each meal and warns the student when a deadline has passed.
* **Announcements Feed:** Displays latest notice board details in descending order.

### 🧑‍🍳 Supervisor Dashboard
* **Meal Attendance Recorder:** Numeric inputs to save actual dining headcounts for Breakfast, Lunch, and Dinner on any given date.
* **Current Menu:** Displays the weekly menu scheduled for the current day so the supervisor knows what was served.
* **Warden Announcements:** View-only access to notices.

### 👑 Warden Dashboard & Admin Panel
* **Analytics Engine:** Visualizes 5 charts using `react-chartjs-2`:
  - *Turnout Trend (Line Chart):* Confirmed vs Actual headcount trends.
  - *Meal Waste Breakdown (Bar Chart):* Daily waste percentage per meal.
  - *Hostel Turnout (Radar/Bar Chart):* Turnout comparisons between hostels.
  - *Menu Item Popularity (Horizontal Bar Chart):* Ranks meals from most to least confirmed.
  - *Waste Trend (Area Chart):* Displays historical waste percentages.
* **Deadline Scheduler:** Simple input form to edit daily confirmation cutoff times.
* **Weekly Menu Editor:** Form to update Breakfast, Lunch, and Dinner menus for all 7 days of the week.
* **Notice Board Manager:** Form to create new announcements with titles and descriptions, and delete expired notices.
* **Student Onboarding Client:** 
  - Drag-and-drop zone to upload CSV/Excel files containing student records.
  - Form to register new Mess Supervisors.

---

## 🗄️ Database Architecture (MySQL)

The backend has been migrated from a document-based database (MongoDB/Mongoose) to a relational database (MySQL 8.0) using the `mysql2/promise` pool library, improving query execution times for analytics.

### 1. Relational Schema
* **`users` Table:** Holds login accounts for Wardens, Supervisors (scoped to a specific hostel), and Students (with their roll numbers, names, departments, and mess assignments).
* **`meal_confirmations` Table:** Stores daily student meal opt-in choices. Uses a composite unique key `(student_id, date)` to ensure a student can only make one confirmation entry per day.
* **`actual_attendance` Table:** Stores the daily actual dining headcounts recorded by supervisors, keyed uniquely by `(date, hostel)`.
* **`menus` Table:** Schedules the weekly meals, uniquely indexed by `day` (Monday-Sunday).
* **`notices` Table:** Stores official announcements.
* **`settings` Table:** Stores system-wide configuration deadlines for meal submissions.

### 2. Auto-Updating Views
Instead of running heavy backend computations, the system leverages two SQL views:
* **`DailyWasteReport`**: Automatically joins meal confirmations with actual attendance by date and hostel, computes turnout sums, and calculates the food waste percentage.
* **`MonthlyParticipationReport`**: Summarizes hostel-level engagement and unique students participating on a month-to-month basis.
