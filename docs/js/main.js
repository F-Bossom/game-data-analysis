// ---- Live: latest Steam player snapshot ----
function loadLive() {
  fetch('data/latest.json')
    .then((response) => response.json())
    .then((data) => {
      const updated = new Date(data.updated_utc);
      document.getElementById('updated').textContent =
        'Last updated: ' + updated.toLocaleString();

      const tbody = document.querySelector('#live-table tbody');
      data.games.slice(0, 10).forEach((game, i) => {
        const row = tbody.insertRow();
        row.insertCell().textContent = i + 1;
        row.insertCell().textContent = game.name;
        row.insertCell().textContent = game.players.toLocaleString();
      });
    })
    .catch(() => {
      document.getElementById('updated').textContent =
        'Live data is unavailable right now.';
    });
}

loadLive();

// ---- Chart setup (shared) ----
const COLORS = {
  range: '#84b9f3', // middle 50% bar (light blue)
  median: '#0e3d7e', // median dot (dark blue)
  neutral: '#c2c2c2', // reference group, e.g. Multiplatform (gray)
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  text: '#666666',
};
Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", sans-serif';
Chart.defaults.color = COLORS.text;

function loadJSON(file) {
  return fetch(`data/${file}`).then((response) => response.json());
}

// Range chart: bar = middle 50% of games (p25-p75), dot = median
function rangeChart(
  canvasId,
  rows,
  { labelKey = 'grp', xTitle, highlight } = {},
) {
  const labels = rows.map((r) => r[labelKey].replace(/^\d+\.\s*/, '')); // drop "1. " sort prefixes

  // zoom the x-axis to the useful range: just below the lowest p25, up to 100
  const lowest = Math.min(...rows.map((r) => r.p25));
  const xMin = Math.max(0, Math.floor((lowest - 5) / 10) * 10);

  new Chart(document.getElementById(canvasId), {
    data: {
      labels,
      datasets: [
        {
          type: 'bar',
          label: 'Middle 50% of games',
          data: rows.map((r) => [r.p25, r.p75]),
          backgroundColor: labels.map((l) =>
            l === highlight ? COLORS.neutral : COLORS.range,
          ),
          borderRadius: 4,
          borderSkipped: false,
          barPercentage: 0.6,
          order: 2, // drawn underneath the dots
        },
        {
          type: 'line',
          label: 'Median',
          data: rows.map((r, i) => ({ x: r.median, y: labels[i] })), // explicit position
          showLine: false,
          order: 1, // drawn on top of the bars
          backgroundColor: COLORS.median,
          borderColor: COLORS.median,
          pointRadius: 6,
          pointHoverRadius: 8,
          pointBackgroundColor: COLORS.median,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      aspectRatio: 2.5,
      interaction: { mode: 'index', axis: 'y', intersect: false },
      scales: {
        x: {
          min: xMin,
          max: 100,
          title: { display: true, text: xTitle },
          grid: { color: COLORS.grid },
          border: { color: COLORS.axis },
        },
        y: { grid: { display: false }, border: { color: COLORS.axis } },
      },
      plugins: {
        tooltip: {
          callbacks: {
            label: (ctx) =>
              ctx.dataset.type === 'bar'
                ? `Middle 50%: ${ctx.raw[0]} to ${ctx.raw[1]}`
                : `Median: ${ctx.raw.x}`,
            afterBody: (items) => {
              const r = rows[items[0].dataIndex];
              const lines = [`Games: ${r.games.toLocaleString()}`];
              if (r.median_reviews != null) {
                lines.push(
                  `Median reviews: ${r.median_reviews.toLocaleString()}`,
                );
              }
              return lines;
            },
          },
        },
      },
    },
  });
}

// ---- Q1: exclusives ----
loadJSON('q1_party.json').then((rows) =>
  rangeChart('chart-exclusives', rows, {
    labelKey: 'group_name',
    xTitle: 'Critic score (IGDB, 0-100)',
    highlight: 'Multiplatform',
  }),
);

// ---- Q3: genre and play mode ----
loadJSON('q3_genre.json').then((rows) =>
  rangeChart(
    'chart-genre',
    rows.sort((a, b) => b.median - a.median),
    {
      xTitle: '% positive Steam reviews',
    },
  ),
);

loadJSON('q3_play_mode.json').then((rows) =>
  rangeChart('chart-play-mode', rows, { xTitle: '% positive Steam reviews' }),
);
