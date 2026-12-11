const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend'), { index: false }));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/react-static-ui.html'));
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Fetch all records ordered by newest first
app.get('/api/items', (req, res) => {
  try {
    const items = db
      .prepare('SELECT * FROM items ORDER BY created_at DESC, id DESC')
      .all();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch items', details: err.message });
  }
});

// Create a new record
app.post('/api/items', (req, res) => {
  const { title, subject, marks, max_marks, exam_date } = req.body || {};

  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'title is required and must be a non-empty string' });
  }

  const parsedMarks = marks !== undefined ? Number(marks) : 0;
  const parsedMaxMarks = max_marks !== undefined ? Number(max_marks) : 100;

  if (Number.isNaN(parsedMarks) || Number.isNaN(parsedMaxMarks) || parsedMaxMarks <= 0) {
    return res.status(400).json({ error: 'marks and max_marks must be valid numbers with max_marks > 0' });
  }

  try {
    const stmt = db.prepare(
      'INSERT INTO items (title, subject, marks, max_marks, exam_date) VALUES (?, ?, ?, ?, ?)'
    );
    const info = stmt.run(
      title.trim(),
      typeof subject === 'string' && subject.trim() ? subject.trim() : 'General',
      parsedMarks,
      parsedMaxMarks,
      typeof exam_date === 'string' && exam_date.trim() ? exam_date.trim() : null
    );

    const created = db.prepare('SELECT * FROM items WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create item', details: err.message });
  }
});

// Delete a record by ID
app.delete('/api/items/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid item ID' });
  }

  try {
    const info = db.prepare('DELETE FROM items WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete item', details: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
