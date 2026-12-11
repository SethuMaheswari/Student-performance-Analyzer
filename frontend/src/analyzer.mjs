export const DEFAULT_TARGET_PCT = 75;

/**
 * Normalizes a score entry and computes its percentage.
 */
export function calcPct(marks, maxMarks = 100) {
  const max = Number(maxMarks) > 0 ? Number(maxMarks) : 100;
  const val = Math.max(0, Math.min(Number(marks) || 0, max));
  return Math.round((val / max) * 1000) / 10;
}

/**
 * Sorts exams chronologically by date (ascending).
 */
export function sortExams(exams) {
  return [...exams].sort((a, b) => {
    const da = new Date(a.date || 0).getTime();
    const db = new Date(b.date || 0).getTime();
    if (da !== db) return da - db;
    return String(a.id).localeCompare(String(b.id));
  });
}

/**
 * Builds tailored guidance for a subject based on its latest score,
 * previous score delta, and target percentage.
 */
function buildGuidance({ subject, latestPct, previousPct, delta, targetPct, priority }) {
  const tips = [];
  let headline = '';
  let focusTag = '';

  if (latestPct < 50) {
    headline = `${subject} is critically below target (${latestPct}% vs ${targetPct}%). Prioritize core fundamentals before attempting full papers.`;
    focusTag = 'Foundation Rebuild';
    tips.push(
      `Break ${subject} into 3–4 foundational chapters and master definitions/formulas first.`,
      'Work through solved examples step-by-step before trying untimed practice sets.',
      'Keep an error notebook: write down every mistake and the exact rule missed.'
    );
  } else if (latestPct < 60) {
    headline = `${subject} needs focused recovery (${latestPct}%). Closing a ${Math.round(targetPct - latestPct)}% gap is achievable with daily short drills.`;
    focusTag = 'Intensive Recovery';
    tips.push(
      'Review your last exam paper and categorize lost marks: concept gap vs. silly mistakes.',
      `Dedicate 70% of ${subject} study time to active problem solving, not passive re-reading.`,
      'Complete one 25-minute timed mini-quiz every 2 days to build speed and recall.'
    );
  } else if (latestPct < targetPct) {
    headline = `${subject} is approaching your ${targetPct}% goal (${latestPct}%). Targeted practice on weak topics will push it over.`;
    focusTag = 'Gap Closing';
    tips.push(
      'Identify the 2 lowest-scoring subtopics from your latest assessment and drill them first.',
      'Practice mixed-topic questions under exam timing to improve accuracy under pressure.'
    );
  } else {
    headline = `${subject} is on track (${latestPct}%). Maintain momentum with light weekly revision.`;
    focusTag = 'Maintenance';
    tips.push(
      'Spend 1 short session per week on spaced-repetition flashcards or summary sheets.',
      'Try 2–3 higher-difficulty challenge problems to stay sharp without over-investing time.'
    );
  }

  if (delta !== null && delta <= -5) {
    headline = `Sharp drop in ${subject}: down ${Math.abs(delta)}% (from ${previousPct}% to ${latestPct}%). Audit what changed since the previous exam.`;
    focusTag = priority === 'high' ? 'Urgent Drop Alert' : 'Trend Watch';
    tips.unshift(
      `Compare your latest ${subject} paper against your ${previousPct}% exam to pinpoint newly introduced topics causing trouble.`
    );
  } else if (delta !== null && delta >= 5) {
    tips.push(`Great momentum (+${delta}% since last exam) — keep your current study method for ${subject}.`);
  }

  return { headline, focusTag, tips };
}

/**
 * Analyzes all exams, compares latest vs previous marks per subject,
 * and classifies subjects by priority.
 */
export function analyzePerformance(exams, targetPct = DEFAULT_TARGET_PCT) {
  const sorted = sortExams(exams);
  if (sorted.length === 0) {
    return {
      exams: [],
      latestExam: null,
      previousExam: null,
      overallLatestPct: 0,
      overallPreviousPct: null,
      overallDelta: null,
      subjects: [],
      lowSubjects: [],
      strongSubjects: [],
      examAverages: [],
    };
  }

  const examAverages = sorted.map((exam) => {
    const scores = exam.scores || [];
    const avg =
      scores.length > 0
        ? Math.round(
            (scores.reduce((sum, s) => sum + calcPct(s.marks, s.maxMarks), 0) / scores.length) * 10
          ) / 10
        : 0;
    return {
      id: exam.id,
      name: exam.name,
      date: exam.date,
      averagePct: avg,
      subjectCount: scores.length,
    };
  });

  const latestExam = sorted[sorted.length - 1];
  const previousExam = sorted.length >= 2 ? sorted[sorted.length - 2] : null;

  const overallLatestPct = examAverages[examAverages.length - 1].averagePct;
  const overallPreviousPct = examAverages.length >= 2 ? examAverages[examAverages.length - 2].averagePct : null;
  const overallDelta =
    overallPreviousPct !== null
      ? Math.round((overallLatestPct - overallPreviousPct) * 10) / 10
      : null;

  // Build subject history across all exams
  const subjectMap = new Map();
  for (const exam of sorted) {
    for (const entry of exam.scores || []) {
      const name = entry.subject.trim();
      if (!name) continue;
      if (!subjectMap.has(name)) {
        subjectMap.set(name, []);
      }
      subjectMap.get(name).push({
        examId: exam.id,
        examName: exam.name,
        date: exam.date,
        marks: Number(entry.marks) || 0,
        maxMarks: Number(entry.maxMarks) || 100,
        pct: calcPct(entry.marks, entry.maxMarks),
      });
    }
  }

  const latestSubjectNames = new Set(
    (latestExam.scores || []).map((s) => s.subject.trim()).filter(Boolean)
  );

  const subjects = [];
  for (const [subject, history] of subjectMap.entries()) {
    // Only rank subjects that are in the latest exam, or include all with latest entry
    if (!latestSubjectNames.has(subject)) continue;

    const latest = history[history.length - 1];
    const previous = history.length >= 2 ? history[history.length - 2] : null;
    const delta =
      previous !== null ? Math.round((latest.pct - previous.pct) * 10) / 10 : null;

    let trend = 'new';
    if (delta !== null) {
      if (delta >= 2) trend = 'up';
      else if (delta <= -2) trend = 'down';
      else trend = 'stable';
    }

    let priority = 'low';
    if (latest.pct < 60 || (latest.pct < targetPct && delta !== null && delta <= -5)) {
      priority = 'high';
    } else if (latest.pct < targetPct || (delta !== null && delta <= -5)) {
      priority = 'medium';
    }

    const gapToTarget = Math.max(0, Math.round((targetPct - latest.pct) * 10) / 10);
    const guidance = buildGuidance({
      subject,
      latestPct: latest.pct,
      previousPct: previous ? previous.pct : null,
      delta,
      targetPct,
      priority,
    });

    subjects.push({
      subject,
      latestMarks: latest.marks,
      latestMax: latest.maxMarks,
      latestPct: latest.pct,
      previousMarks: previous ? previous.marks : null,
      previousMax: previous ? previous.maxMarks : null,
      previousPct: previous ? previous.pct : null,
      delta,
      trend,
      priority,
      gapToTarget,
      history,
      guidance,
    });
  }

  // Sort subjects: high priority first, then lowest score first
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  subjects.sort((a, b) => {
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }
    return a.latestPct - b.latestPct;
  });

  return {
    exams: sorted,
    latestExam,
    previousExam,
    overallLatestPct,
    overallPreviousPct,
    overallDelta,
    subjects,
    lowSubjects: subjects.filter((s) => s.priority === 'high' || s.priority === 'medium'),
    strongSubjects: subjects.filter((s) => s.priority === 'low'),
    examAverages,
  };
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const WINDOW_SLOTS = {
  morning: ['07:30 – 09:00', '09:15 – 10:45', '11:00 – 12:00'],
  afternoon: ['14:00 – 15:30', '15:45 – 17:15', '17:30 – 18:30'],
  evening: ['18:00 – 19:30', '19:45 – 21:15', '21:30 – 22:15'],
};

const ACTIVITIES_BY_PRIORITY = {
  high: [
    'Core Concept Rebuild & Notes',
    'Guided Practice Problems',
    'Weak-Topic Timed Drill',
    'Error Log & Past Paper Review',
  ],
  medium: [
    'Targeted Weak-Topic Practice',
    'Timed Mixed Question Set',
    'Formula & Concept Recap',
  ],
  low: [
    'Light Spaced-Repetition Review',
    'Challenge Problems & Summary',
  ],
};

/**
 * Generates a priority-weighted weekly study plan giving significantly more
 * time and session frequency to low-scoring and declining subjects.
 */
export function generateStudyPlan(analysis, options = {}) {
  const {
    dailyHours = 3,
    targetPct = DEFAULT_TARGET_PCT,
    studyWindow = 'evening',
    includeWeekends = true,
  } = options;

  const subjects = analysis?.subjects || [];
  if (subjects.length === 0) {
    return {
      weeklyHours: 0,
      allocations: [],
      schedule: [],
    };
  }

  const activeDays = includeWeekends ? DAYS : DAYS.slice(0, 5);
  const totalWeeklyHours = Math.max(1, Number(dailyHours) || 3) * activeDays.length;

  // Compute priority weights
  const rawWeights = subjects.map((s) => {
    let weight = Math.max(4, targetPct - s.latestPct + 12);
    if (s.latestPct < 50) weight *= 1.45;
    else if (s.latestPct < 60) weight *= 1.25;
    if (s.delta !== null && s.delta < 0) {
      weight += Math.min(20, Math.abs(s.delta) * 1.4);
    }
    return { subject: s.subject, weight, meta: s };
  });

  const totalWeight = rawWeights.reduce((sum, w) => sum + w.weight, 0);

  // Allocate hours rounded to nearest 0.5h
  let allocations = rawWeights.map((w) => {
    const exact = (w.weight / totalWeight) * totalWeeklyHours;
    const hours = Math.max(0.5, Math.round(exact * 2) / 2);
    return {
      subject: w.subject,
      priority: w.meta.priority,
      latestPct: w.meta.latestPct,
      delta: w.meta.delta,
      sharePct: Math.round((w.weight / totalWeight) * 100),
      weeklyHours: hours,
    };
  });

  // Normalize sum of allocations to match totalWeeklyHours within 0.5h
  let allocatedSum = allocations.reduce((sum, a) => sum + a.weeklyHours, 0);
  let guard = 0;
  while (Math.abs(allocatedSum - totalWeeklyHours) >= 0.5 && guard < 40) {
    guard++;
    if (allocatedSum > totalWeeklyHours) {
      // Trim from lowest-priority subject with > 0.5h
      const candidate = [...allocations]
        .reverse()
        .find((a) => a.weeklyHours > 0.5);
      if (!candidate) break;
      candidate.weeklyHours -= 0.5;
      allocatedSum -= 0.5;
    } else {
      // Add to highest-priority subject
      allocations[0].weeklyHours += 0.5;
      allocatedSum += 0.5;
    }
  }

  // Build session chunks (0.5h to 1.5h each)
  const sessionsPool = [];
  for (const alloc of allocations) {
    let remaining = alloc.weeklyHours;
    const activities = ACTIVITIES_BY_PRIORITY[alloc.priority] || ACTIVITIES_BY_PRIORITY.medium;
    let idx = 0;
    while (remaining > 0) {
      const chunk =
        alloc.priority === 'high'
          ? Math.min(1.5, remaining)
          : alloc.priority === 'medium'
          ? Math.min(1.0, remaining)
          : Math.min(1.0, remaining);
      sessionsPool.push({
        subject: alloc.subject,
        priority: alloc.priority,
        latestPct: alloc.latestPct,
        durationHours: chunk,
        activity: activities[idx % activities.length],
        reason:
          alloc.priority === 'high'
            ? `Low score (${alloc.latestPct}%) — high priority`
            : alloc.priority === 'medium'
            ? `Below ${targetPct}% target (${alloc.latestPct}%)`
            : `Strong (${alloc.latestPct}%) — maintenance`,
      });
      remaining = Math.round((remaining - chunk) * 10) / 10;
      idx++;
    }
  }

  // Distribute sessions across activeDays round-robin so high-priority subjects
  // appear consistently across the week without bunching on one day.
  const dayBuckets = activeDays.map((day) => ({ day, hours: 0, items: [] }));
  const slots = WINDOW_SLOTS[studyWindow] || WINDOW_SLOTS.evening;

  let dayCursor = 0;
  for (const session of sessionsPool) {
    // Find day with fewest hours, starting from dayCursor to spread evenly
    let bestIdx = dayCursor;
    let minHours = Infinity;
    for (let offset = 0; offset < dayBuckets.length; offset++) {
      const idx = (dayCursor + offset) % dayBuckets.length;
      const alreadyHasSubject = dayBuckets[idx].items.some((it) => it.subject === session.subject);
      const effectiveLoad = dayBuckets[idx].hours + (alreadyHasSubject ? 1.2 : 0);
      if (effectiveLoad < minHours) {
        minHours = effectiveLoad;
        bestIdx = idx;
      }
    }
    const bucket = dayBuckets[bestIdx];
    const slotLabel = slots[bucket.items.length % slots.length];
    bucket.items.push({
      id: `${bucket.day}-${bucket.items.length}-${session.subject.replace(/\s+/g, '-').toLowerCase()}`,
      day: bucket.day,
      timeSlot: slotLabel,
      ...session,
    });
    bucket.hours += session.durationHours;
    dayCursor = (bestIdx + 1) % dayBuckets.length;
  }

  return {
    weeklyHours: Math.round(allocatedSum * 10) / 10,
    allocations,
    schedule: dayBuckets,
  };
}
