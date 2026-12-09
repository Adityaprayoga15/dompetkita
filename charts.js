/* DompetKita - Visualisasi Grafik */
'use strict';

let trendChart, pieChart, pieTotal = 0;
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* Teks di tengah donat: total pengeluaran bulan ini */
const centerText = {
  id: 'centerText',
  afterDraw(chart) {
    const a = chart.chartArea, x = (a.left + a.right) / 2, y = (a.top + a.bottom) / 2;
    const ctx = chart.ctx;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = cssVar('--muted'); ctx.font = '600 12px sans-serif';
    ctx.fillText(pieTotal ? 'Total pengeluaran' : 'Belum ada pengeluaran', x, pieTotal ? y - 13 : y);
    if (pieTotal) {
      const txt = rupiah(pieTotal);
      ctx.fillStyle = cssVar('--head'); ctx.font = '800 ' + (txt.length > 13 ? 16 : 20) + 'px sans-serif';
      ctx.fillText(txt, x, y + 11);
    }
    ctx.restore();
  }
};

function initCharts() {
  trendChart = new Chart($('trendChart').getContext('2d'), {
    type: 'line',
    data: { labels: [], datasets: [{ label: 'Pemasukan', data: [], borderColor: '#10b981', tension: 0.3 }, { label: 'Pengeluaran', data: [], borderColor: '#ff7a90', tension: 0.3 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: {} } }, scales: { x: { ticks: {} }, y: { ticks: {} } } }
  });
  pieChart = new Chart($('pieChart').getContext('2d'), {
    type: 'doughnut',
    data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderWidth: 0, borderRadius: 8, spacing: 4, hoverOffset: 6 }] },
    options: {
      cutout: '72%', responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: item => { const p = pieTotal ? Math.round(item.raw / pieTotal * 100) : 0; return ` ${item.label}: ${rupiah(item.raw)} (${p}%)`; } } }
      }
    },
    plugins: [centerText]
  });
}

function applyChartTheme() {
  const c = cssVar('--muted');
  trendChart.options.plugins.legend.labels.color = c;
  trendChart.options.scales.x.ticks.color = c;
  trendChart.options.scales.y.ticks.color = c;
}

function updateCharts() {
  if (typeof Chart === 'undefined') return; // CDN gagal dimuat (offline): app tetap jalan tanpa grafik
  if (!trendChart) initCharts();
  applyChartTheme();

  const labels = [], incData = [], expData = [], now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const m = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    labels.push(d.toLocaleDateString('id-ID', { month: 'short' }));
    const inM = transactions.filter(t => t.date.slice(0, 7) === m);
    incData.push(inM.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0));
    expData.push(inM.filter(t => t.type === 'expense' && !isSaving(t)).reduce((s, t) => s + t.amount, 0));
  }
  trendChart.data.labels = labels;
  trendChart.data.datasets[0].data = incData;
  trendChart.data.datasets[1].data = expData;
  trendChart.update();

  const totals = {};
  monthTx().filter(t => t.type === 'expense' && !isSaving(t)).forEach(t => { totals[t.category] = (totals[t.category] || 0) + t.amount; });
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  pieTotal = entries.reduce((s, e) => s + e[1], 0);
  let slices = entries;
  if (entries.length > MAX_SLICES) {
    const rest = entries.slice(MAX_SLICES - 1);
    slices = [...entries.slice(0, MAX_SLICES - 1), ['Kategori lain (' + rest.length + ')', rest.reduce((s, e) => s + e[1], 0), '#94a3b8']];
  }
  const ds = pieChart.data.datasets[0];
  if (entries.length) { pieChart.data.labels = slices.map(e => e[0]); ds.data = slices.map(e => e[1]); ds.backgroundColor = slices.map(e => e[2] || catColor(e[0])); }
  else { pieChart.data.labels = ['']; ds.data = [1]; ds.backgroundColor = [cssVar('--line')]; }
  pieChart.options.plugins.tooltip.enabled = entries.length > 0;
  pieChart.update();
}

// Hook ke fungsi render dan tema
const originalRender = render;
render = function () { originalRender(); try { updateCharts(); } catch (e) { console.warn('Grafik gagal:', e); } };
const originalSetTheme = setTheme;
setTheme = function (t) { originalSetTheme(t); if (trendChart) { try { updateCharts(); } catch (e) {} } };
