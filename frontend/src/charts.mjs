function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders a grouped bar chart comparing Previous vs Latest marks per subject.
 */
export function renderComparisonChart(subjects, targetPct = 75) {
  if (!subjects || subjects.length === 0) {
    return '<div class="empty-chart">Add at least one exam to see subject comparisons.</div>';
  }

  const width = 620;
  const height = 270;
  const pad = { top: 24, right: 20, bottom: 54, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const groupW = plotW / subjects.length;
  const barW = Math.min(26, Math.max(12, groupW * 0.28));
  const gap = 5;

  const yPos = (pct) => pad.top + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;
  const targetY = yPos(targetPct);

  const gridLines = [0, 25, 50, 75, 100]
    .map((tick) => {
      const y = yPos(tick);
      return `
        <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3,3" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${tick}%</text>
      `;
    })
    .join('');

  const bars = subjects
    .map((s, idx) => {
      const cx = pad.left + idx * groupW + groupW / 2;
      const hasPrev = s.previousPct !== null;
      const prevX = hasPrev ? cx - barW - gap / 2 : cx - barW / 2;
      const latestX = hasPrev ? cx + gap / 2 : cx - barW / 2;

      const latestY = yPos(s.latestPct);
      const latestH = Math.max(2, pad.top + plotH - latestY);
      const latestColor =
        s.priority === 'high' ? '#e11d48' : s.priority === 'medium' ? '#d97706' : '#0f766e';

      let prevBar = '';
      if (hasPrev) {
        const prevY = yPos(s.previousPct);
        const prevH = Math.max(2, pad.top + plotH - prevY);
        prevBar = `
          <rect x="${prevX}" y="${prevY}" width="${barW}" height="${prevH}" rx="4" fill="#cbd5e1">
            <title>${escapeHtml(s.subject)} Previous: ${s.previousPct}%</title>
          </rect>
          <text x="${prevX + barW / 2}" y="${prevY - 5}" text-anchor="middle" font-size="10" fill="#64748b">${Math.round(s.previousPct)}</text>
        `;
      }

      const shortLabel =
        s.subject.length > 13 ? `${s.subject.slice(0, 12)}…` : s.subject;

      return `
        ${prevBar}
        <rect x="${latestX}" y="${latestY}" width="${barW}" height="${latestH}" rx="4" fill="${latestColor}">
          <title>${escapeHtml(s.subject)} Latest: ${s.latestPct}%</title>
        </rect>
        <text x="${latestX + barW / 2}" y="${latestY - 5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${latestColor}">${Math.round(s.latestPct)}</text>
        <text x="${cx}" y="${height - pad.bottom + 18}" text-anchor="middle" font-size="11" fill="#334155">${escapeHtml(shortLabel)}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="svg-chart" role="img" aria-label="Previous versus latest marks by subject">
      ${gridLines}
      <line x1="${pad.left}" y1="${targetY}" x2="${width - pad.right}" y2="${targetY}" stroke="#4f46e5" stroke-width="1.5" stroke-dasharray="5,4" />
      <text x="${width - pad.right}" y="${targetY - 5}" text-anchor="end" font-size="10.5" font-weight="600" fill="#4f46e5">Target ${targetPct}%</text>
      ${bars}
    </svg>
  `;
}

/**
 * Renders a line chart of overall average percentage across all exams.
 */
export function renderTrendChart(examAverages, targetPct = 75) {
  if (!examAverages || examAverages.length === 0) {
    return '<div class="empty-chart">No exam history yet.</div>';
  }

  const width = 460;
  const height = 270;
  const pad = { top: 24, right: 26, bottom: 54, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const yPos = (pct) => pad.top + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;
  const xPos = (idx) =>
    examAverages.length === 1
      ? pad.left + plotW / 2
      : pad.left + (idx / (examAverages.length - 1)) * plotW;

  const gridLines = [0, 25, 50, 75, 100]
    .map((tick) => {
      const y = yPos(tick);
      return `
        <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3,3" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${tick}%</text>
      `;
    })
    .join('');

  const points = examAverages.map((e, i) => ({
    x: xPos(i),
    y: yPos(e.averagePct),
    ...e,
  }));

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPoints =
    points.length > 1
      ? `${points[0].x},${pad.top + plotH} ${polyline} ${points[points.length - 1].x},${pad.top + plotH}`
      : '';

  const targetY = yPos(targetPct);

  const dots = points
    .map((p) => {
      const shortName = p.name.length > 14 ? `${p.name.slice(0, 13)}…` : p.name;
      return `
        <circle cx="${p.x}" cy="${p.y}" r="5" fill="#4f46e5" stroke="#ffffff" stroke-width="2">
          <title>${escapeHtml(p.name)}: ${p.averagePct}%</title>
        </circle>
        <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" font-size="11" font-weight="600" fill="#1e293b">${p.averagePct}%</text>
        <text x="${p.x}" y="${height - pad.bottom + 18}" text-anchor="middle" font-size="11" fill="#334155">${escapeHtml(shortName)}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="svg-chart" role="img" aria-label="Overall average trend across exams">
      ${gridLines}
      <line x1="${pad.left}" y1="${targetY}" x2="${width - pad.right}" y2="${targetY}" stroke="#4f46e5" stroke-width="1.2" stroke-dasharray="4,4" opacity="0.6" />
      ${areaPoints ? `<polygon points="${areaPoints}" fill="#4f46e5" opacity="0.09" />` : ''}
      ${points.length > 1 ? `<polyline fill="none" stroke="#4f46e5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />` : ''}
      ${dots}
    </svg>
  `;
}
