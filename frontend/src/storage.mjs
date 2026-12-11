const STORAGE_KEY = 'spa_student_data_v1';

export const DEMO_EXAMS = [
  {
    id: 'exam-ut1',
    name: 'Unit Test 1',
    date: '2026-09-12',
    scores: [
      { subject: 'Mathematics', marks: 66, maxMarks: 100 },
      { subject: 'Physics', marks: 71, maxMarks: 100 },
      { subject: 'Chemistry', marks: 58, maxMarks: 100 },
      { subject: 'Computer Science', marks: 82, maxMarks: 100 },
      { subject: 'English', marks: 80, maxMarks: 100 },
    ],
  },
  {
    id: 'exam-midterm',
    name: 'Midterm Exam',
    date: '2026-10-22',
    scores: [
      { subject: 'Mathematics', marks: 54, maxMarks: 100 },
      { subject: 'Physics', marks: 64, maxMarks: 100 },
      { subject: 'Chemistry', marks: 62, maxMarks: 100 },
      { subject: 'Computer Science', marks: 86, maxMarks: 100 },
      { subject: 'English', marks: 83, maxMarks: 100 },
    ],
  },
  {
    id: 'exam-prefinal',
    name: 'Pre-Final Assessment',
    date: '2026-12-02',
    scores: [
      { subject: 'Mathematics', marks: 48, maxMarks: 100 },
      { subject: 'Physics', marks: 57, maxMarks: 100 },
      { subject: 'Chemistry', marks: 69, maxMarks: 100 },
      { subject: 'Computer Science', marks: 91, maxMarks: 100 },
      { subject: 'English', marks: 85, maxMarks: 100 },
    ],
  },
];

export const DEFAULT_SETTINGS = {
  targetPct: 75,
  dailyHours: 3,
  studyWindow: 'evening',
  includeWeekends: true,
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        exams: structuredClone(DEMO_EXAMS),
        settings: { ...DEFAULT_SETTINGS },
        completedSessions: {},
      };
    }
    const parsed = JSON.parse(raw);
    return {
      exams: Array.isArray(parsed.exams) ? parsed.exams : structuredClone(DEMO_EXAMS),
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      completedSessions: parsed.completedSessions || {},
    };
  } catch {
    return {
      exams: structuredClone(DEMO_EXAMS),
      settings: { ...DEFAULT_SETTINGS },
      completedSessions: {},
    };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetToDemoState() {
  const next = {
    exams: structuredClone(DEMO_EXAMS),
    settings: { ...DEFAULT_SETTINGS },
    completedSessions: {},
  };
  saveState(next);
  return next;
}
