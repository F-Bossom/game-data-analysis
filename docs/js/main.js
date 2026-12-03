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

// ---- Chart setup (shared, dark theme) ----
const COLORS = {
  range: '#257de0', // middle 50% bar
  median: '#cce3fd', // median dot (light, stands out on the blue bar)
  neutral: '#5c5c5c', // reference group, e.g. Multiplatform
  grid: '#303030',
  axis: '#474747',
  text: '#9c9c9c',
  panel: '#191919',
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
  { labelKey = 'grp', xTitle, highlight, xMin } = {},
) {
  const labels = rows.map((r) => r[labelKey].replace(/^\d+\.\s*/, '')); // drop "1. " sort prefixes

  // zoom the x-axis to the useful range unless a fixed start is given
  const lowest = Math.min(...rows.map((r) => r.p25));
  const start = xMin ?? Math.max(0, Math.floor((lowest - 5) / 10) * 10);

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
          pointBorderColor: COLORS.panel,
          pointBorderWidth: 2,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      aspectRatio: 1.8,
      interaction: { mode: 'index', axis: 'y', intersect: false },
      scales: {
        x: {
          min: start,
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

// ---- Q3: genre and play mode (same fixed scale so they compare fairly) ----
loadJSON('q3_genre.json').then((rows) =>
  rangeChart(
    'chart-genre',
    rows.sort((a, b) => b.median - a.median),
    {
      xTitle: '% positive Steam reviews',
      xMin: 40,
    },
  ),
);

loadJSON('q3_play_mode.json').then((rows) =>
  rangeChart('chart-play-mode', rows, {
    xTitle: '% positive Steam reviews',
    xMin: 40,
  }),
);

// ================= Part 2: remaining charts and tables =================
const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b']; // fixed order, dark-mode steps
const BAR = '#338ced';
const ABOVE = '#eb6263'; // busier than average
const BELOW = '#338ced'; // quieter than average
const signed = (v) => (v > 0 ? '+' : '') + v;

// Vertical bar chart (bars always start at zero)
function barChart(
  canvasId,
  labels,
  values,
  { yTitle, colors = BAR, extra } = {},
) {
  new Chart(document.getElementById(canvasId), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: colors,
          borderRadius: 4,
          barPercentage: 0.7,
        },
      ],
    },
    options: {
      aspectRatio: 2,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            afterBody: (items) => (extra ? extra(items[0].dataIndex) : []),
          },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: COLORS.axis } },
        y: {
          title: { display: true, text: yTitle },
          grid: { color: COLORS.grid },
          border: { color: COLORS.axis },
        },
      },
    },
  });
}

// Simple HTML table: columns = [{ label, value: (row) => text }]
function makeTable(containerId, columns, rows) {
  const table = document.createElement('table');
  const headRow = table.createTHead().insertRow();
  columns.forEach((c) => {
    const th = document.createElement('th');
    th.textContent = c.label;
    headRow.appendChild(th);
  });
  const body = table.createTBody();
  rows.forEach((r) => {
    const tr = body.insertRow();
    columns.forEach((c) => (tr.insertCell().textContent = c.value(r)));
  });
  document.getElementById(containerId).appendChild(table);
}

// ---- Q3: price (reach rises with price; reception shown in tooltip) ----
loadJSON('q3_price.json').then((rows) =>
  barChart(
    'chart-price',
    rows.map((r) => r.grp.replace(/^\d+\.\s*/, '')),
    rows.map((r) => r.median_reviews),
    {
      yTitle: 'Median number of Steam reviews',
      extra: (i) => [
        `Median % positive: ${rows[i].median}`,
        `Games in sample: ${rows[i].games.toLocaleString()}`,
      ],
    },
  ),
);

// ---- Q4: releases per year ----
loadJSON('q4_releases_by_year.json').then((rows) =>
  barChart(
    'chart-releases',
    rows.map((r) => r.year),
    rows.map((r) => r.releases),
    {
      yTitle: 'Games released on Steam',
      extra: (i) => [
        rows[i].pct_reached_10 == null
          ? 'Reached 10 reviews: n/a (review data incomplete)'
          : `Reached 10 reviews: ${rows[i].pct_reached_10}%`,
      ],
    },
  ),
);

// ---- Q4: seasonality (% above/below the year's average month) ----
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
loadJSON('q4_seasonality.json').then((rows) => {
  const values = rows.map((r) => Math.round((r.crowding - 1) * 100));
  barChart(
    'chart-seasonality',
    rows.map((r) => MONTHS[r.cal_month - 1]),
    values,
    {
      yTitle: "% vs. the year's average month",
      colors: values.map((v) => (v >= 0 ? ABOVE : BELOW)),
      extra: (i) => [
        `${signed(values[i])}% releases vs. an average month (2014-2024)`,
      ],
    },
  );
});

// ---- Q4: crowding table ----
loadJSON('q4_crowding.json').then((rows) =>
  makeTable(
    'crowding-table',
    [
      {
        label: 'Release month',
        value: (r) => r.crowding_band.replace(/^\d+\.\s*/, ''),
      },
      { label: 'Games', value: (r) => r.games.toLocaleString() },
      {
        label: 'Rating vs. same-year games',
        value: (r) => `${signed(r.pos_pts_vs_year)} pts`,
      },
      {
        label: 'Reviews vs. same-year games',
        value: (r) => `${r.reviews_x_vs_year}x`,
      },
      {
        label: 'Chance of reaching 10 reviews',
        value: (r) => `${signed(r.reached10_pts_vs_year)} pts`,
      },
    ],
    rows,
  ),
);

// ---- Q2: franchise table ----
loadJSON('q2_franchises.json').then((rows) =>
  makeTable(
    'franchise-table',
    [
      { label: 'Franchise', value: (r) => r.franchise_name },
      { label: 'Company', value: (r) => r.family },
      {
        label: 'Generations',
        value: (r) =>
          `${r.generations} of ${Math.round(r.generations / r.gen_share)}`,
      },
      { label: 'Years', value: (r) => `${r.first_year}-${r.last_year}` },
      { label: 'Median critic score', value: (r) => r.median_score.toFixed(1) },
      { label: 'Scored entries', value: (r) => r.scored_entries },
    ],
    rows,
  ),
);

// ---- Live: day-to-day trend for the top 5 games ----
loadJSON('daily_trend.json').then((data) => {
  const games = data.games.slice(0, 5);
  const dates = [
    ...new Set(games.flatMap((g) => g.daily.map((d) => d.date))),
  ].sort();
  new Chart(document.getElementById('chart-trend'), {
    type: 'line',
    data: {
      labels: dates,
      datasets: games.map((g, i) => {
        const byDate = Object.fromEntries(
          g.daily.map((d) => [d.date, d.highest_snapshot]),
        );
        return {
          label: g.name,
          data: dates.map((d) => byDate[d] ?? null),
          borderColor: SERIES[i],
          backgroundColor: SERIES[i],
          borderWidth: 2,
          pointRadius: 3,
          spanGaps: true,
        };
      }),
    },
    options: {
      aspectRatio: 2,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: { grid: { display: false }, border: { color: COLORS.axis } },
        y: {
          title: { display: true, text: 'Steam players (highest snapshot)' },
          grid: { color: COLORS.grid },
          border: { color: COLORS.axis },
        },
      },
    },
  });
});
