import { analyzePerformance, generateStudyPlan, calcPct } from './analyzer.mjs';
import { loadState, saveState, resetToDemoState, DEFAULT_SETTINGS } from './storage.mjs';
import { renderComparisonChart, renderTrendChart } from './charts.mjs';

let state = loadState();

const el = {
  kpiStrip: document.getElementById('kpi-strip'),
  comparisonSubtitle: document.getElementById('comparison-subtitle'),
  comparisonChart: document.getElementById('comparison-chart'),
  trendChart: document.getElementById('trend-chart'),
  comparisonTableWrap: document.getElementById('comparison-table-wrap'),
  guidanceGrid: document.getElementById('guidance-grid'),
  allocationBars: document.getElementById('allocation-bars'),
  scheduleGrid: document.getElementById('schedule-grid'),
  progressLabel: document.getElementById('planner-progress-label'),
  progressFill: document.getElementById('planner-progress-fill'),
  examHistoryList: document.getElementById('exam-history-list'),
  ctrlTarget: document.getElementById('ctrl-target'),
  ctrlHours: document.getElementById('ctrl-hours'),
  ctrlWindow: document.getElementById('ctrl-window'),
  ctrlWeekends: document.getElementById('ctrl-weekends'),
  btnAddExam: document.getElementById('btn-add-exam'),
  btnResetDemo: document.getElementById('btn-reset-demo'),
  btnClearAll: document.getElementById('btn-clear-all'),
  modal: document.getElementById('exam-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelModal: document.getElementById('btn-cancel-modal'),
  examForm: document.getElementById('exam-form'),
  inputExamName: document.getElementById('input-exam-name'),
  inputExamDate: document.getElementById('input-exam-date'),
  subjectRows: document.getElementById('subject-rows'),
  btnAddSubjectRow: document.getElementById('btn-add-subject-row'),
  formError: document.getElementById('form-error'),
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDelta(delta) {
  if (delta === null || delta === undefined) return '<span class="delta-flat">New</span>';
  if (delta > 0) return `<span class="delta-up">+${delta}%</span>`;
  if (delta < 0) return `<span class="delta-down">${delta}%</span>`;
  return '<span class="delta-flat">0%</span>';
}

function priorityBadge(priority) {
  if (priority === 'high') return '<span class="badge badge-high">High Priority</span>';
  if (priority === 'medium') return '<span class="badge badge-medium">Needs Focus</span>';
  return '<span class="badge badge-low">On Track</span>';
}

function renderAll() {
  const { targetPct, dailyHours, studyWindow, includeWeekends } = state.settings;
  el.ctrlTarget.value = targetPct;
  el.ctrlHours.value = dailyHours;
  el.ctrlWindow.value = studyWindow;
  el.ctrlWeekends.checked = includeWeekends;

  const analysis = analyzePerformance(state.exams, targetPct);
  const plan = generateStudyPlan(analysis, {
    dailyHours,
    targetPct,
    studyWindow,
    includeWeekends,
  });

  renderKpis(analysis, plan, targetPct);
  renderCharts(analysis, targetPct);
  renderComparisonTable(analysis, targetPct);
  renderGuidance(analysis);
  renderPlanner(plan);
  renderExamHistory(analysis.exams);
}

function renderKpis(analysis, plan, targetPct) {
  if (!analysis.latestExam) {
    el.kpiStrip.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">No Data</div>
        <div class="kpi-value">—</div>
        <div class="kpi-note">Click "+ Add Exam Marks" to begin.</div>
      </div>
    `;
    return;
  }

  const weakest = analysis.subjects[0];
  const lowCount = analysis.lowSubjects.length;

  el.kpiStrip.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Latest Overall Average</div>
      <div class="kpi-value">
        ${analysis.overallLatestPct}%
        <span style="font-size:0.95rem;">${formatDelta(analysis.overallDelta)}</span>
      </div>
      <div class="kpi-note">${esc(analysis.latestExam.name)}${analysis.previousExam ? ` vs ${esc(analysis.previousExam.name)}` : ''}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Top Priority Subject</div>
      <div class="kpi-value" style="font-size:1.3rem;">${weakest ? esc(weakest.subject) : '—'}</div>
      <div class="kpi-note">${weakest ? `${weakest.latestPct}% (${weakest.delta !== null ? (weakest.delta >= 0 ? '+' : '') + weakest.delta + '% change' : 'first entry'})` : 'Add subjects'}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Subjects Below ${targetPct}% Target</div>
      <div class="kpi-value">${lowCount} <span style="font-size:0.95rem;color:var(--text-soft);font-weight:600;">/ ${analysis.subjects.length}</span></div>
      <div class="kpi-note">${lowCount > 0 ? 'Receiving boosted study hours' : 'All subjects meet target!'}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Weekly Study Plan</div>
      <div class="kpi-value">${plan.weeklyHours}h</div>
      <div class="kpi-note">${state.settings.dailyHours}h/day · ${state.settings.includeWeekends ? '7 days' : '5 weekdays'}</div>
    </div>
  `;
}

function renderCharts(analysis, targetPct) {
  if (analysis.latestExam && analysis.previousExam) {
    el.comparisonSubtitle.textContent = `${analysis.previousExam.name} vs. ${analysis.latestExam.name}`;
  } else if (analysis.latestExam) {
    el.comparisonSubtitle.textContent = `${analysis.latestExam.name} (add another exam to compare trends)`;
  } else {
    el.comparisonSubtitle.textContent = 'No exams recorded yet';
  }

  el.comparisonChart.innerHTML = renderComparisonChart(analysis.subjects, targetPct);
  el.trendChart.innerHTML = renderTrendChart(analysis.examAverages, targetPct);
}

function renderComparisonTable(analysis, targetPct) {
  if (analysis.subjects.length === 0) {
    el.comparisonTableWrap.innerHTML = '<div class="empty-chart">No subject scores recorded yet.</div>';
    return;
  }

  const rows = analysis.subjects
    .map((s) => {
      const prevCell =
        s.previousPct !== null
          ? `${s.previousMarks}/${s.previousMax} (${s.previousPct}%)`
          : '—';
      const latestCell = `${s.latestMarks}/${s.latestMax} (${s.latestPct}%)`;
      const gapCell = s.gapToTarget > 0 ? `-${s.gapToTarget}%` : 'Met';
      return `
        <tr>
          <td><strong>${esc(s.subject)}</strong></td>
          <td>${prevCell}</td>
          <td><strong>${latestCell}</strong></td>
          <td>${formatDelta(s.delta)}</td>
          <td>${gapCell} <span style="color:var(--text-soft);font-size:0.78rem;">(Goal ${targetPct}%)</span></td>
          <td>${priorityBadge(s.priority)}</td>
        </tr>
      `;
    })
    .join('');

  el.comparisonTableWrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Subject</th>
          <th>Previous Exam</th>
          <th>Latest Exam</th>
          <th>Change</th>
          <th>Gap to Target</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderGuidance(analysis) {
  if (analysis.subjects.length === 0) {
    el.guidanceGrid.innerHTML = '<div class="card empty-chart">Add exam marks to receive subject-specific guidance.</div>';
    return;
  }

  const targets =
    analysis.lowSubjects.length > 0 ? analysis.lowSubjects : analysis.subjects.slice(0, 2);

  el.guidanceGrid.innerHTML = targets
    .map((s) => {
      const tipsHtml = s.guidance.tips.map((t) => `<li>${esc(t)}</li>`).join('');
      return `
        <article class="guidance-card priority-${s.priority}">
          <div class="guidance-top">
            <h3>${esc(s.subject)} · ${s.latestPct}%</h3>
            ${priorityBadge(s.priority)}
          </div>
          <p class="guidance-headline"><strong>${esc(s.guidance.focusTag)}:</strong> ${esc(s.guidance.headline)}</p>
          <ul class="guidance-tips">${tipsHtml}</ul>
        </article>
      `;
    })
    .join('');
}

const DAY_QUOTES = {
  Mon: 'Start strong — small steps today build big results.',
  Tue: 'Consistency beats intensity; focus on one topic at a time.',
  Wed: 'Mistakes are proof that you are learning and growing.',
  Thu: 'Every weak subject turns strong with deliberate practice.',
  Fri: 'Push through today; your future self will thank you.',
  Sat: 'Review, refine, and turn effort into exam confidence.',
  Sun: 'Reflect, recharge, and prepare for a sharper week ahead.',
};

function renderPlanner(plan) {
  if (plan.allocations.length === 0) {
    el.allocationBars.innerHTML = '';
    el.scheduleGrid.innerHTML = '<div class="empty-chart">Add exam marks to generate your study schedule.</div>';
    el.progressLabel.textContent = '0 / 0 sessions completed';
    el.progressFill.style.width = '0%';
    return;
  }

  el.allocationBars.innerHTML = plan.allocations
    .map((a) => {
      const color =
        a.priority === 'high' ? 'var(--high)' : a.priority === 'medium' ? 'var(--med)' : 'var(--ok)';
      return `
        <div class="alloc-item">
          <div class="alloc-top">
            <span>${esc(a.subject)} <span style="color:var(--text-soft);font-weight:500;">(${a.latestPct}%)</span></span>
            <span>${a.weeklyHours}h / wk (${a.sharePct}%)</span>
          </div>
          <div class="alloc-bar-track">
            <div class="alloc-bar-fill" style="width:${Math.min(100, a.sharePct * 1.4)}%;background:${color};"></div>
          </div>
        </div>
      `;
    })
    .join('');

  let totalSessions = 0;
  let completedCount = 0;

  el.scheduleGrid.innerHTML = plan.schedule
    .map((dayCol) => {
      const itemsHtml = dayCol.items
        .map((item) => {
          totalSessions++;
          const done = Boolean(state.completedSessions[item.id]);
          if (done) completedCount++;
          return `
            <div class="session-card priority-${item.priority} ${done ? 'completed' : ''}" data-session-id="${esc(item.id)}" title="Click to mark complete">
              <div class="session-top">
                <span>${esc(item.subject)}</span>
                <span>${item.durationHours}h</span>
              </div>
              <div class="session-meta">${esc(item.timeSlot)}</div>
              <div class="session-activity">${esc(item.activity)}</div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="day-col">
          <div class="day-header">
            <span>${dayCol.day}</span>
            <span class="day-hours">${Math.round(dayCol.hours * 10) / 10}h</span>
          </div>
          <div class="day-quote">“${esc(DAY_QUOTES[dayCol.day] || 'Keep going — progress happens daily.')}”</div>
          ${itemsHtml || '<div style="font-size:0.78rem;color:var(--text-soft);">Rest day</div>'}
        </div>
      `;
    })
    .join('');

  const pct = totalSessions > 0 ? Math.round((completedCount / totalSessions) * 100) : 0;
  el.progressLabel.textContent = `${completedCount} / ${totalSessions} sessions completed (${pct}%)`;
  el.progressFill.style.width = `${pct}%`;
}

function renderExamHistory(exams) {
  if (exams.length === 0) {
    el.examHistoryList.innerHTML = '<div class="empty-chart">No assessments recorded yet.</div>';
    return;
  }

  el.examHistoryList.innerHTML = [...exams]
    .reverse()
    .map((exam) => {
      const pills = (exam.scores || [])
        .map((s) => `<span class="score-pill">${esc(s.subject)}: <strong>${s.marks}/${s.maxMarks}</strong> (${calcPct(s.marks, s.maxMarks)}%)</span>`)
        .join('');
      return `
        <div class="exam-history-item">
          <div>
            <strong>${esc(exam.name)}</strong>
            <span style="color:var(--text-soft);font-size:0.84rem;margin-left:8px;">${esc(exam.date || '')}</span>
            <div class="exam-history-scores">${pills}</div>
          </div>
          <button class="btn btn-danger-text" type="button" data-delete-exam="${esc(exam.id)}">Delete</button>
        </div>
      `;
    })
    .join('');
}

// Modal helpers
function createSubjectRow(subject = '', marks = '', maxMarks = 100) {
  const row = document.createElement('div');
  row.className = 'subject-row';
  row.innerHTML = `
    <input type="text" class="inp-subj" placeholder="Subject name" value="${esc(subject)}" required />
    <input type="number" class="inp-marks" placeholder="Marks" min="0" step="0.5" value="${marks}" required />
    <input type="number" class="inp-max" placeholder="Max" min="1" step="1" value="${maxMarks}" required />
    <button type="button" class="btn btn-danger-text btn-remove-row" aria-label="Remove subject">&times;</button>
  `;
  row.querySelector('.btn-remove-row').addEventListener('click', () => {
    if (el.subjectRows.children.length > 1) {
      row.remove();
    }
  });
  return row;
}

function openExamModal() {
  el.formError.classList.add('hidden');
  el.inputExamName.value = '';
  el.inputExamDate.value = new Date().toISOString().slice(0, 10);
  el.subjectRows.innerHTML = '';

  const analysis = analyzePerformance(state.exams, state.settings.targetPct);
  const existingSubjects =
    analysis.subjects.length > 0
      ? analysis.subjects.map((s) => s.subject)
      : ['Mathematics', 'Physics', 'Chemistry', 'English'];

  for (const subj of existingSubjects) {
    el.subjectRows.appendChild(createSubjectRow(subj, '', 100));
  }

  el.modal.classList.remove('hidden');
  el.inputExamName.focus();
}

function closeExamModal() {
  el.modal.classList.add('hidden');
}

// Event Listeners
el.btnAddExam.addEventListener('click', openExamModal);
el.btnCloseModal.addEventListener('click', closeExamModal);
el.btnCancelModal.addEventListener('click', closeExamModal);
el.modal.addEventListener('click', (e) => {
  if (e.target === el.modal) closeExamModal();
});

el.btnAddSubjectRow.addEventListener('click', () => {
  el.subjectRows.appendChild(createSubjectRow('', '', 100));
});

el.examForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = el.inputExamName.value.trim();
  const date = el.inputExamDate.value;
  const rows = [...el.subjectRows.querySelectorAll('.subject-row')];

  const scores = [];
  for (const row of rows) {
    const subject = row.querySelector('.inp-subj').value.trim();
    const marks = Number(row.querySelector('.inp-marks').value);
    const maxMarks = Number(row.querySelector('.inp-max').value);
    if (!subject) continue;
    if (Number.isNaN(marks) || Number.isNaN(maxMarks) || maxMarks <= 0 || marks < 0 || marks > maxMarks) {
      el.formError.textContent = `Check marks for "${subject}": marks must be between 0 and ${maxMarks}.`;
      el.formError.classList.remove('hidden');
      return;
    }
    scores.push({ subject, marks, maxMarks });
  }

  if (!name || scores.length === 0) {
    el.formError.textContent = 'Please provide an exam name and at least one subject.';
    el.formError.classList.remove('hidden');
    return;
  }

  state.exams.push({
    id: `exam-${Date.now()}`,
    name,
    date,
    scores,
  });
  state.completedSessions = {};
  saveState(state);
  closeExamModal();
  renderAll();
});

// Planner settings listeners
function updateSettings() {
  state.settings = {
    targetPct: Math.max(40, Math.min(100, Number(el.ctrlTarget.value) || DEFAULT_SETTINGS.targetPct)),
    dailyHours: Math.max(1, Math.min(10, Number(el.ctrlHours.value) || DEFAULT_SETTINGS.dailyHours)),
    studyWindow: el.ctrlWindow.value,
    includeWeekends: el.ctrlWeekends.checked,
  };
  saveState(state);
  renderAll();
}

el.ctrlTarget.addEventListener('change', updateSettings);
el.ctrlHours.addEventListener('change', updateSettings);
el.ctrlWindow.addEventListener('change', updateSettings);
el.ctrlWeekends.addEventListener('change', updateSettings);

// Toggle study session completion
el.scheduleGrid.addEventListener('click', (e) => {
  const card = e.target.closest('[data-session-id]');
  if (!card) return;
  const id = card.getAttribute('data-session-id');
  state.completedSessions[id] = !state.completedSessions[id];
  saveState(state);
  renderAll();
});

// Delete exam
el.examHistoryList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-delete-exam]');
  if (!btn) return;
  const id = btn.getAttribute('data-delete-exam');
  state.exams = state.exams.filter((ex) => ex.id !== id);
  state.completedSessions = {};
  saveState(state);
  renderAll();
});

el.btnResetDemo.addEventListener('click', () => {
  state = resetToDemoState();
  renderAll();
});

el.btnClearAll.addEventListener('click', () => {
  state = {
    exams: [],
    settings: { ...DEFAULT_SETTINGS },
    completedSessions: {},
  };
  saveState(state);
  renderAll();
});

renderAll();
