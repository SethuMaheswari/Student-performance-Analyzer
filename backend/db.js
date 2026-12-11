const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// Create initial table for student performance records
db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT 'General',
    marks REAL NOT NULL DEFAULT 0,
    max_marks REAL NOT NULL DEFAULT 100,
    exam_date TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Seed 2 sample rows if the table is empty
const { count } = db.prepare('SELECT COUNT(*) AS count FROM items').get();
if (count === 0) {
  const insert = db.prepare(
    'INSERT INTO items (title, subject, marks, max_marks, exam_date) VALUES (?, ?, ?, ?, ?)'
  );
  insert.run('Midterm Exam - Mathematics', 'Mathematics', 62, 100, '2026-11-15');
  insert.run('Unit Test 2 - Physics', 'Physics', 84, 100, '2026-12-01');
}

module.exports = db;
