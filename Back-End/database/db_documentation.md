# Hostel Food Waste Management — Database Documentation

> **Database**: MySQL 8.x | **Charset**: utf8mb4 | **Collation**: utf8mb4_unicode_ci

---

## ER Diagram

```mermaid
erDiagram
    users {
        INT id PK
        VARCHAR roll_no UK "students only"
        VARCHAR name
        VARCHAR department
        VARCHAR hostel
        VARCHAR username UK "staff only"
        VARCHAR password_hash "staff only"
        ENUM role "student|supervisor|warden"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    meal_confirmations {
        INT id PK
        INT student_id FK
        VARCHAR roll_no "denormalized"
        DATE date
        TINYINT breakfast
        TINYINT lunch
        TINYINT dinner
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    actual_attendance {
        INT id PK
        DATE date
        VARCHAR hostel
        INT breakfast_count
        INT lunch_count
        INT dinner_count
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    menus {
        INT id PK
        ENUM day UK
        VARCHAR breakfast
        VARCHAR lunch
        VARCHAR dinner
        TIMESTAMP updated_at
    }

    notices {
        INT id PK
        VARCHAR title
        TEXT description
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    settings {
        INT id PK
        VARCHAR breakfast_deadline
        VARCHAR lunch_deadline
        VARCHAR dinner_deadline
        TIMESTAMP updated_at
    }

    users ||--o{ meal_confirmations : "student_id"
    users }o--|| actual_attendance : "hostel (logical)"
```

---

## Primary Key List

| Table | PK Column | Type | Notes |
|---|---|---|---|
| `users` | `id` | INT AUTO_INCREMENT | Surrogate key for all user roles |
| `meal_confirmations` | `id` | INT AUTO_INCREMENT | One record per student per day |
| `actual_attendance` | `id` | INT AUTO_INCREMENT | One record per hostel per day |
| `menus` | `id` | INT AUTO_INCREMENT | One record per day-of-week (7 rows max) |
| `notices` | `id` | INT AUTO_INCREMENT | Increments with each new announcement |
| `settings` | `id` | INT AUTO_INCREMENT | Always id=1 (single-row table) |

---

## Unique Constraint List

| Table | Columns | Purpose |
|---|---|---|
| `users` | `roll_no` | Each student roll number is globally unique |
| `users` | `username` | Each staff login username is globally unique |
| `meal_confirmations` | `(student_id, date)` | One confirmation record per student per calendar day |
| `actual_attendance` | `(date, hostel)` | One attendance record per hostel per day |
| `menus` | `day` | Each day of the week has exactly one menu entry |

---

## Foreign Key List

| Table | Column | References | On Delete | On Update |
|---|---|---|---|---|
| `meal_confirmations` | `student_id` | `users(id)` | CASCADE | CASCADE |

> **Note**: `actual_attendance.hostel` logically references `users.hostel` but is not a formal FK because hostel is a free-form string. This keeps the schema flexible (supervisor can record attendance even if no students exist for that hostel yet).

---

## Index List

| Table | Index Name | Columns | Type | Purpose |
|---|---|---|---|---|
| `users` | `uq_roll_no` | `roll_no` | UNIQUE | Student login, uniqueness enforcement |
| `users` | `uq_username` | `username` | UNIQUE | Staff login, uniqueness enforcement |
| `users` | `idx_users_role` | `role` | INDEX | Filter users by role (analytics) |
| `users` | `idx_users_hostel` | `hostel` | INDEX | Group/filter by hostel |
| `users` | `idx_users_roll_no_role` | `(roll_no, role)` | INDEX | Composite for student login |
| `meal_confirmations` | `uq_student_date` | `(student_id, date)` | UNIQUE | Upsert target; enforces one-per-day |
| `meal_confirmations` | `idx_mc_date` | `date` | INDEX | Date-based analytics grouping |
| `meal_confirmations` | `idx_mc_roll_no` | `roll_no` | INDEX | Roll number lookups |
| `meal_confirmations` | `idx_mc_student_date` | `(student_id, date)` | INDEX | Student's today status check |
| `actual_attendance` | `uq_date_hostel` | `(date, hostel)` | UNIQUE | Upsert target; one-per-hostel-per-day |
| `actual_attendance` | `idx_aa_date` | `date` | INDEX | Date range analytics |
| `actual_attendance` | `idx_aa_hostel` | `hostel` | INDEX | Hostel filter |
| `notices` | `idx_notices_created_at` | `created_at` | INDEX | ORDER BY created_at DESC |

---

## SQL Views

### `DailyWasteReport`
Calculates food waste by comparing student confirmations vs. supervisor-recorded actual attendance, per date per hostel.

**Key Formula**: `waste_pct = MAX(0, (confirmed - actual) / confirmed * 100)`

**Usage**:
```sql
SELECT * FROM DailyWasteReport WHERE date = CURDATE();
SELECT * FROM DailyWasteReport WHERE hostel = 'Veg Mess' ORDER BY date DESC LIMIT 30;
```

### `MonthlyParticipationReport`
Aggregates monthly meal participation per hostel. Useful for trend analysis.

**Usage**:
```sql
SELECT * FROM MonthlyParticipationReport WHERE month = DATE_FORMAT(NOW(), '%Y-%m');
```

---

## Normalization Analysis (up to 3NF)

### First Normal Form (1NF) ✅
- All column values are atomic (no arrays, no nested objects)
- Each column has a single data type
- All tables have a primary key

### Second Normal Form (2NF) ✅
- All non-key attributes depend on the **full** primary key
- `meal_confirmations`: `breakfast`, `lunch`, `dinner` depend on `(student_id, date)` — the full composite unique key
- No partial dependencies on a subset of the PK

### Third Normal Form (3NF) ✅
- No transitive dependencies: no non-key column determines another non-key column
- Example: `users.hostel` does not determine any other column; it's independently stored

### Intentional Denormalization (with justification)
| Denormalized Column | Table | Justification |
|---|---|---|
| `roll_no` | `meal_confirmations` | Avoids a JOIN on the highest-frequency query (student checks own confirmation). Read performance >>> storage cost. |
| `hostel` | `actual_attendance` | Stored as a plain string rather than a FK to a `hostels` table. Keeps the schema simpler since hostel names are managed informally. |

---

## Relationship Summary

```
users (1) ──────< (N) meal_confirmations
  - A student has many meal confirmation records (one per day)
  - Deleting a student cascades and removes all their confirmations

users.hostel ──── (logical) ──── actual_attendance.hostel
  - Supervisor's hostel determines which attendance records they can read/write
  - Not a formal FK — hostel is a shared string value

menus, notices, settings
  - Stand-alone tables with no FK relationships
  - Referenced only by application logic
```

---

## Environment Variables Required

```env
# MySQL connection
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=hosteldb

# Server
PORT=5000
JWT_SECRET=your_jwt_secret_here
NODE_ENV=development
```

---

## Quick Start

```bash
# 1. Ensure MySQL is running
# 2. Set environment variables in Back-End/.env
# 3. Run the seed script (creates DB, tables, and demo data)
cd Back-End
npm run seed

# 4. Start the development server
npm run dev
```
