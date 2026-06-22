/**
 * controllers/uploadController.js
 * ─────────────────────────────────────────────────────────────
 * CSV/XLSX bulk student import — logic unchanged, queries updated.
 *
 * Key changes from original:
 *  - User.findOneAndUpdate({ rollNo }, data, { upsert: true })
 *    → User.upsertByRollNo(student)
 *    Returns { isNew } for insert/update tracking.
 *
 *  - Original insert/update detection used MongoDB's createdAt === updatedAt
 *    comparison (fragile). MySQL version uses a pre-check SELECT
 *    inside upsertByRollNo() — cleaner and more reliable.
 *
 *  - User.find({ role: 'student' }).select(...).sort(...)
 *    → User.find({ role: 'student' }, { sortBy: 'roll_no' })
 *
 * All file reading logic (xlsx) and column-name normalization is UNCHANGED.
 * ─────────────────────────────────────────────────────────────
 */
const XLSX = require('xlsx');
const fs   = require('fs');
const User = require('../models/User');

// ── uploadStudents ─────────────────────────────────────────────
// @route  POST /api/upload/students
// @access Warden
// Parses an Excel/CSV file and bulk-upserts student records.
// Each row is upserted by roll_no (INSERT or UPDATE).
const uploadStudents = async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400);
      throw new Error('Please upload an Excel or CSV file');
    }

    const filePath = req.file.path;

    // ── Parse the uploaded file with xlsx ─────────────────────
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet     = workbook.Sheets[sheetName];
    const data      = XLSX.utils.sheet_to_json(sheet);

    // Clean up the temporary uploaded file immediately after parsing
    fs.unlinkSync(filePath);

    if (data.length === 0) {
      res.status(400);
      throw new Error('The file is empty');
    }

    // ── Validate and normalise columns ─────────────────────────
    // Accepts various column name formats for each field.
    const students = [];
    const errors   = [];

    for (let i = 0; i < data.length; i++) {
      const row = data[i];

      // Accept various roll number column headers
      const rollNo = (
        row['Roll Number'] || row['RollNo']  || row['Roll No'] ||
        row['rollNo']      || row['roll_no'] || row['ROLL NO'] ||
        row['Roll_Number'] || ''
      ).toString().trim().toUpperCase();

      // Accept various name column headers
      const name = (
        row['Name']         || row['name']        || row['NAME'] ||
        row['Student Name'] || row['StudentName'] || ''
      ).toString().trim();

      const department = (
        row['Department'] || row['department'] || row['DEPARTMENT'] ||
        row['Dept']       || row['dept']       || ''
      ).toString().trim();

      const hostel = (
        row['Hostel']      || row['hostel']      || row['HOSTEL'] ||
        row['Mess']        || row['mess']        || row['Hostel/Mess'] || ''
      ).toString().trim();

      if (!rollNo) {
        errors.push(`Row ${i + 2}: Missing Roll Number`);
        continue;
      }
      if (!name) {
        errors.push(`Row ${i + 2}: Missing Name for Roll No ${rollNo}`);
        continue;
      }

      students.push({
        rollNo,
        name,
        department : department || 'Not specified',
        hostel     : hostel     || 'Not specified'
      });
    }

    if (students.length === 0) {
      res.status(400);
      throw new Error('No valid student records found. Errors: ' + errors.join('; '));
    }

    // ── Bulk upsert via MySQL ──────────────────────────────────
    // User.upsertByRollNo does a pre-SELECT then INSERT ON DUPLICATE KEY UPDATE.
    // Returns { isNew: Boolean } for each student.
    let inserted = 0;
    let updated  = 0;

    for (const student of students) {
      const { isNew } = await User.upsertByRollNo(student);
      if (isNew) {
        inserted++;
      } else {
        updated++;
      }
    }

    res.json({
      message    : `Successfully processed ${students.length} students`,
      inserted,
      updated,
      errors     : errors.length > 0 ? errors : undefined,
      totalInFile: data.length
    });
  } catch (error) {
    // Clean up file on unexpected error (xlsx parse failure, DB error, etc.)
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(error);
  }
};

// ── getStudents ────────────────────────────────────────────────
// @route  GET /api/upload/students
// @access Warden
// Returns the list of all students, optionally filtered by hostel.
const getStudents = async (req, res, next) => {
  try {
    const { hostel } = req.query;

    const filter = { role: 'student' };
    if (hostel) filter.hostel = hostel;

    // User.find() returns id, rollNo, name, department, hostel, role
    // sorted by roll_no ascending — matches original .sort({ rollNo: 1 })
    const students = await User.find(filter, { sortBy: 'roll_no', order: 'ASC' });

    res.json({
      total    : students.length,
      students : students.map(s => ({
        rollNo     : s.rollNo,
        name       : s.name,
        department : s.department,
        hostel     : s.hostel
      }))
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { uploadStudents, getStudents };
