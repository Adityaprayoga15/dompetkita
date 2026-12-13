/* DompetKita - logika aplikasi */
'use strict';

const KEYS = { tx: 'dompetkita_txs', budget: 'dompetkita_budget', theme: 'dompetkita_theme', name: 'dompetkita_name', ob: 'dompetkita_ob', backup: 'dompetkita_backup', install: 'dompetkita_install_dismissed', wallets: 'dompetkita_wallets', cats: 'dompetkita_cats', catBud: 'dompetkita_catbud', catCol: 'dompetkita_catcol' };
const CATEGORIES = {
  expense: ['Makan & Minum', 'Kebutuhan Pokok', 'Tagihan', 'Transport & Bensin', 'Belanja', 'Hiburan & Lifestyle', 'Investasi / Tabungan', 'Lainnya'],
  income: ['Gaji / Uang Saku', 'Hasil Usaha / Jualan', 'Bonus & Freelance', 'Hadiah / Kiriman', 'Lainnya']
};
(function () { const c = load(KEYS.cats, null); ['expense', 'income'].forEach(t => { if (c && Array.isArray(c[t]) && c[t].length) CATEGORIES[t] = c[t].map(x => String(x).slice(0, 20)).slice(0, 30); }); })();
const PRESETS = [
  { label: '☕ Ngopi', cat: 'Makan & Minum', desc: 'Ngopi', amount: 20000 },
  { label: '🍜 Makan siang', cat: 'Makan & Minum', desc: 'Makan siang', amount: 25000 },
  { label: '⛽ Bensin', cat: 'Transport & Bensin', desc: 'Bensin motor', amount: 30000 },
  { label: '🅿️ Parkir', cat: 'Transport & Bensin', desc: 'Parkir', amount: 2000 }
];
const COLORS = ['#34d399', '#38bdf8', '#fbbf24', '#fb7185', '#a78bfa', '#fb923c', '#2dd4bf', '#f472b6', '#a3e635', '#60a5fa', '#e879f9'];
const MAX_SLICES = 8; // donat menampilkan maksimal 8 irisan; sisanya digabung jadi abu-abu
const SAVING_CATS = ['Investasi / Tabungan']; // bukan pengeluaran konsumtif
const isSaving = t => t.type === 'expense' && SAVING_CATS.includes(t.category);
const $ = id => document.getElementById(id);
const MAX_AMOUNT = 999999999999;
const cleanWallet = (w, i) => ({ id: String((w && w.id) || 'w' + (i + 1)), name: String((w && w.name) || 'Dompet ' + (i + 1)).slice(0, 20), opening: Math.min(Math.max(Number(w && w.opening) || 0, 0), MAX_AMOUNT) });

const cleanBudgets = c => { const o = {}; if (c && typeof c === 'object') Object.keys(c).forEach(k => { const v = Number(c[k]); if (v > 0) o[String(k).slice(0, 20)] = Math.min(v, MAX_AMOUNT); }); return o; };

/* ---------- Util ---------- */
const pad = n => String(n).padStart(2, '0');
const toDateStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => toDateStr(new Date());
const rupiah = n => 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const digits = s => String(s).replace(/\D/g, '');
function load(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (e) { return fallback; } }
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { toast('Gagal menyimpan, penyimpanan browser penuh atau diblokir'); } }
function formatInput(el) { const d = digits(el.value).slice(0, 12); el.value = d ? Number(d).toLocaleString('id-ID') : ''; }

/* ---------- State & migrasi data lama ---------- */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
function parseOldDate(s) {
  const m = /(\d+)\s+([a-zA-Z]+)/.exec(String(s));
  const idx = m ? MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) : -1;
  if (idx < 0) return todayStr();
  const now = new Date();
  const year = idx > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear();
  return `${year}-${pad(idx + 1)}-${pad(Number(m[1]))}`;
}
function normalize(tx, i) {
  return {
    id: tx.id || Date.now() + i + Math.floor(Math.random() * 1000),
    type: tx.type === 'income' ? 'income' : 'expense',
    amount: Math.min(Math.abs(Number(tx.amount)) || 0, MAX_AMOUNT),
    category: String(tx.category || 'Lainnya'),
    desc: String(tx.desc || tx.category || ''),
    wallet: String(tx.wallet || 'w1'),
    date: /^\d{4}-\d{2}-\d{2}$/.test(tx.date) ? tx.date : parseOldDate(tx.date)
  };
}
let transactions = [];
let budget = Number(load(KEYS.budget, 0)) || 0;
let wallets = [{ id: 'w1', name: 'Tunai' }, { id: 'w2', name: 'Bank' }, { id: 'w3', name: 'E-wallet' }];
let catBudgets = cleanBudgets(load(KEYS.catBud, {}));
let catColors = (() => { const c = load(KEYS.catCol, {}); return c && typeof c === 'object' ? c : {}; })();
/* Warna kategori dikunci: sekali diberikan, tidak berubah lagi (tersimpan di browser) */
function catColor(name) {
  if (!catColors[name]) {
    const active = new Set([...CATEGORIES.expense, ...transactions.filter(t => t.type === 'expense').map(t => t.category)]);
    const used = new Set(Object.keys(catColors).filter(k => active.has(k)).map(k => catColors[k]));
    let c = COLORS.find(x => !used.has(x));
    if (!c) { let n = used.size; do { c = `hsl(${Math.round((n * 137.508) % 360)}, 65%, ${n % 2 ? 56 : 68}%)`; n++; } while (used.has(c)); }
    catColors[name] = c;
    save(KEYS.catCol, catColors);
  }
  return catColors[name];
}
let userName = load(KEYS.name, '');
let onboarded = load(KEYS.ob, false);
let viewMonth = todayStr().slice(0, 7);
let txType = 'expense', editId = null, armedId = null;

/* ---------- Tab, tema, toast ---------- */
function switchTab(name) {
  document.querySelectorAll('.tab').forEach(e => e.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(e => e.classList.toggle('active', e.dataset.tab === name));
  $('tab' + name).classList.add('active');
  $('monthNav').hidden = name === 'Add';
  window.scrollTo(0, 0);
}
let toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }
function setTheme(t) { t = t === 'light' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; $('themeBtn').textContent = t === 'dark' ? '🌙' : '☀️'; save(KEYS.theme, t); }

/* ---------- Bulan ---------- */
function shiftMonth(d) {
  const [y, m] = viewMonth.split('-').map(Number);
  const nd = new Date(y, m - 1 + d, 1);
  viewMonth = `${nd.getFullYear()}-${pad(nd.getMonth() + 1)}`;
  render();
}
const monthTx = () => transactions.filter(t => t.date.slice(0, 7) === viewMonth);

/* ---------- Render ---------- */
function render() {
  const [y, m] = viewMonth.split('-').map(Number);
  $('monthLabel').textContent = new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  $('nextMonth').disabled = viewMonth >= todayStr().slice(0, 7);
  $('userPill').textContent = userName ? 'Halo, ' + userName : 'Halo!';
  $('onboard').hidden = onboarded || transactions.length > 0;
  const ml = $('monthLabel').textContent;
  $('heroNote').textContent = `Akumulasi semua bulan. Ringkasan di bawah khusus ${ml.charAt(0).toUpperCase() + ml.slice(1)}.`;
  renderBackupNote();

  const all = wallets.reduce((s, w) => s + w.opening, 0) + transactions.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
  const list = monthTx();
  const income = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = list.filter(t => t.type === 'expense' && !isSaving(t));
  const expense = expenses.reduce((s, t) => s + t.amount, 0);

  $('totalBalance').textContent = rupiah(all);
  $('totalIncome').textContent = rupiah(income);
  $('totalExpense').textContent = rupiah(expense);
  const saved = list.filter(isSaving).reduce((s, t) => s + t.amount, 0);
  let sn = $('savingNote');
  if (!sn) { sn = document.createElement('p'); sn.id = 'savingNote'; sn.className = 'hero-note saving-note'; document.querySelector('.hero').appendChild(sn); }
  sn.hidden = !saved;
  sn.textContent = saved ? `Ditabung / diinvestasikan bulan ini: ${rupiah(saved)} (tidak dihitung sebagai pengeluaran)` : '';
  renderBudget(expense);
  renderInsight(expenses, expense, y, m);
  renderBreakdown(expenses, expense);
  renderHistory(list);
  renderWalletBalances();
}

function renderBudget(expense) {
  if (!budget) { $('budgetValue').textContent = 'Belum diatur'; $('budgetPercent').textContent = '-'; $('budgetFill').style.width = '0%'; $('banner').innerHTML = ''; return; }
  const raw = Math.round(expense / budget * 100);
  $('budgetValue').textContent = rupiah(budget);
  $('budgetPercent').textContent = raw + '%';
  const fill = $('budgetFill');
  fill.style.width = Math.min(raw, 100) + '%';
  fill.style.background = raw >= 100 ? 'var(--red)' : raw >= 80 ? 'var(--yellow)' : '#34d399';
  const b = $('banner');
  if (raw >= 100) b.innerHTML = `<div class="banner over">Pengeluaran bulan ini sudah melewati limit sebesar ${rupiah(expense - budget)}.</div>`;
  else if (raw >= 80) b.innerHTML = `<div class="banner warn">Pengeluaran sudah ${raw}% dari limit. Sisa ${rupiah(budget - expense)}.</div>`;
  else b.innerHTML = '';
}

function renderInsight(expenses, expense, y, m) {
  const el = $('insight');
  if (!expenses.length) { el.innerHTML = '<p class="empty">Belum ada pengeluaran bulan ini. Catat transaksi pertamamu di tab Catat.</p>'; return; }
  const daysInMonth = new Date(y, m, 0).getDate();
  const isCurrent = viewMonth === todayStr().slice(0, 7);
  const elapsed = isCurrent ? new Date().getDate() : daysInMonth;
  const avg = expense / elapsed;
  const lines = [`Rata-rata pengeluaranmu <strong>${rupiah(avg)}</strong> per hari.`];
  if (isCurrent && elapsed < 7) lines.push('Proyeksi akhir bulan muncul setelah 7 hari pencatatan, supaya hasilnya tidak menyesatkan.');
  if (isCurrent && elapsed >= 7) {
    const projected = avg * daysInMonth;
    lines.push(`Dengan tempo ini, total pengeluaran bulan ini sekitar <strong>${rupiah(projected)}</strong>.`);
    if (expense < budget && projected > budget) lines.push(`Limit diperkirakan habis sekitar <strong>tanggal ${Math.ceil(budget / avg)}</strong>. Kurangi sekitar ${rupiah((projected - budget) / (daysInMonth - elapsed || 1))} per hari agar cukup sampai akhir bulan.`);
    else if (expense < budget) lines.push('Tempo ini masih aman untuk limit bulananmu.');
  }
  const big = expenses.reduce((a, b) => (b.amount > a.amount ? b : a));
  lines.push(`Pengeluaran terbesar: <strong>${esc(big.desc)}</strong> (${rupiah(big.amount)}).`);
  el.innerHTML = lines.map(l => `<p>${l}</p>`).join('');
}

function renderBreakdown(expenses, expense) {
  const el = $('breakdown');
  const totals = {};
  Object.keys(catBudgets).filter(c => !SAVING_CATS.includes(c)).forEach(c => { totals[c] = 0; });
  expenses.forEach(t => { totals[t.category] = (totals[t.category] || 0) + t.amount; });
  if (!Object.keys(totals).length) { el.innerHTML = '<p class="empty">Rincian per kategori muncul setelah ada pengeluaran.</p>'; return; }
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const spending = sorted.filter(e => e[1] > 0).map(e => e[0]);
  const grouped = new Set(spending.length > MAX_SLICES ? spending.slice(MAX_SLICES - 1) : []);
  const dotColor = cat => grouped.has(cat) ? '#94a3b8' : catColor(cat);
  el.innerHTML = sorted.map(([cat, sum], i) => {
    const lim = catBudgets[cat];
    if (lim) {
      const raw = Math.round(sum / lim * 100);
      const col = raw >= 100 ? 'var(--red)' : raw >= 80 ? 'var(--yellow)' : '#34d399';
      const note = raw >= 100 ? `Lewat ${rupiah(sum - lim)} dari anggaran` : `Sisa ${rupiah(lim - sum)}`;
      return `<div class="cat-row"><div class="cat-top"><span><span class="dot" style="background:${dotColor(cat)}"></span>${esc(cat)}</span><span>${rupiah(sum)} / ${rupiah(lim)} (${raw}%)</span></div>
      <div class="cat-bar"><div style="width:${Math.min(raw, 100)}%;background:${col}"></div></div><p class="hint cat-note">${note}</p></div>`;
    }
    const pct = expense ? Math.round(sum / expense * 100) : 0;
    return `<div class="cat-row"><div class="cat-top"><span><span class="dot" style="background:${dotColor(cat)}"></span>${esc(cat)}</span><span>${rupiah(sum)} (${pct}%)</span></div>
      <div class="cat-bar"><div style="width:${pct}%;background:${dotColor(cat)}"></div></div></div>`;
  }).join('');
}

function renderHistory(list) {
  const q = $('searchInput').value.trim().toLowerCase();
  const num = /^[\d.,\s]+$/.test(q) ? digits(q) : '';
  const wName = id => (wallets.find(w => w.id === id) || { name: '' }).name;
  const match = t => (t.desc + ' ' + t.category + ' ' + wName(t.wallet)).toLowerCase().includes(q) || t.date.includes(q) || (num && String(t.amount).includes(num));
  const shown = (q ? transactions.filter(match) : list).slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  $('txCount').textContent = shown.length + (q ? ' hasil, semua bulan' : ' transaksi');
  const fmt = q ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' };
  $('txList').innerHTML = shown.length ? shown.map(t => {
    const d = new Date(t.date + 'T00:00:00').toLocaleDateString('id-ID', fmt);
    return `<li class="tx-item"><div class="tx-info"><strong>${esc(t.desc)}</strong><span>${esc(t.category)} - ${esc(wName(t.wallet))} - ${d}</span></div>
      <div class="tx-side"><span class="tx-sum ${t.type}">${t.type === 'income' ? '+' : '-'} ${rupiah(t.amount)}</span>
      <div class="tx-actions"><button data-edit="${t.id}">Ubah</button><button class="del ${armedId === t.id ? 'armed' : ''}" data-del="${t.id}">${armedId === t.id ? 'Yakin hapus?' : 'Hapus'}</button></div></div></li>`;
  }).join('') : `<li class="empty">${q ? 'Tidak ada transaksi yang cocok di semua bulan.' : 'Belum ada transaksi di bulan ini.'}</li>`;
}

/* ---------- Form transaksi ---------- */
function setType(type) {
  txType = type;
  $('segExpense').classList.toggle('active', type === 'expense');
  $('segIncome').classList.toggle('active', type === 'income');
  $('segExpense').setAttribute('aria-pressed', type === 'expense'); $('segIncome').setAttribute('aria-pressed', type === 'income');
  $('txCategory').innerHTML = CATEGORIES[type].map(c => `<option>${esc(c)}</option>`).join('');
}
function resetForm() {
  editId = null; setType('expense'); fillWallets();
  $('txAmount').value = ''; $('txDesc').value = ''; $('txDate').value = todayStr(); $('txDate').max = todayStr();
  $('formError').textContent = ''; $('formTitle').textContent = 'Catat transaksi';
  $('saveTx').textContent = 'Simpan transaksi'; $('cancelEdit').hidden = true;
}
function applyPreset(p) {
  setType('expense');
  $('txCategory').value = p.cat; $('txDesc').value = p.desc; $('txAmount').value = p.amount.toLocaleString('id-ID');
  $('txAmount').focus(); $('txAmount').select();
}
/* Pesan setelah menyimpan: peringatan anggaran kategori dan catatan tabungan (dipakai formulir dan Catat cepat) */
function saveNotice(tx, base) {
  let msg = base;
  const lim = tx.type === 'expense' && !SAVING_CATS.includes(tx.category) && catBudgets[tx.category];
  if (lim) {
    const used = monthTx().filter(t => t.type === 'expense' && t.category === tx.category).reduce((s, t) => s + t.amount, 0);
    if (used >= lim) msg += `. Anggaran ${tx.category} sudah lewat`;
    else if (used >= lim * 0.8) msg += `. Anggaran ${tx.category} tinggal ${rupiah(lim - used)}`;
  }
  if (isSaving(tx)) msg += '. Dicatat sebagai tabungan, tidak masuk pengeluaran';
  return msg;
}

function saveTx() {
  const amount = Number(digits($('txAmount').value));
  const date = $('txDate').value;
  const err = $('formError');
  if (!amount) { err.textContent = 'Isi nominal lebih dari 0.'; $('txAmount').focus(); return; }
  if (!date) { err.textContent = 'Pilih tanggal transaksi.'; return; }
  const category = $('txCategory').value;
  const tx = { id: editId || Date.now(), type: txType, amount, wallet: $('txWallet').value, category, desc: $('txDesc').value.trim() || category, date };
  const wasEdit = editId !== null;
  transactions = wasEdit ? transactions.map(t => (t.id === editId ? tx : t)) : [tx, ...transactions];
  idbSaveTxs();
  viewMonth = date.slice(0, 7);
  resetForm(); render(); switchTab('History');
  toast(saveNotice(tx, wasEdit ? 'Perubahan disimpan' : 'Transaksi disimpan'));
}
function startEdit(id) {
  const t = transactions.find(x => x.id === id); if (!t) return;
  setType(t.type);
  $('txCategory').innerHTML = [...new Set([...CATEGORIES[t.type], t.category])].map(c => `<option>${esc(c)}</option>`).join('');
  $('txCategory').value = t.category; $('txAmount').value = t.amount.toLocaleString('id-ID');
  fillWallets(t.wallet); $('txDesc').value = t.desc; $('txDate').value = t.date; editId = id;
  $('formTitle').textContent = 'Ubah transaksi'; $('saveTx').textContent = 'Simpan perubahan'; $('cancelEdit').hidden = false;
  switchTab('Add');
}
function deleteTx(id) {
  if (armedId !== id) { armedId = id; renderHistory(monthTx()); setTimeout(() => { if (armedId === id) { armedId = null; renderHistory(monthTx()); } }, 3000); return; }
  armedId = null; transactions = transactions.filter(t => t.id !== id);
  idbSaveTxs(); render(); toast('Transaksi dihapus');
}

/* ---------- Cadangan data ---------- */
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
function exportCsv() {
  const safe = s => /^[=+\-@\t\r]/.test(String(s)) ? "'" + s : String(s);
  const q = s => '"' + safe(s).replace(/"/g, '""') + '"';
  const wn = id => (wallets.find(w => w.id === id) || wallets[0]).name;
  const rows = ['tanggal;tipe;dompet;kategori;catatan;nominal', ...transactions.map(t => [t.date, t.type === 'income' ? 'pemasukan' : 'pengeluaran', q(wn(t.wallet)), q(t.category), q(t.desc), t.amount].join(';'))];
  download('dompetkita-' + todayStr() + '.csv', '\uFEFF' + rows.join('\r\n'), 'text/csv;charset=utf-8');
}
function importJson(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      const list = Array.isArray(data) ? data : data.transactions;
      if (!Array.isArray(list)) throw new Error();
      const have = new Set(transactions.map(t => t.id));
      const added = list.filter(t => t && t.amount).map(normalize).filter(t => !have.has(t.id));
      transactions = [...added, ...transactions];
      if (!Array.isArray(data)) {
        if (Number(data.budget) > 0) { budget = Number(data.budget); save(KEYS.budget, budget); }
        if (data.name) { userName = String(data.name).slice(0, 20); save(KEYS.name, userName); $('nameInput').value = userName; }
        if (Array.isArray(data.wallets) && data.wallets.length) { wallets = data.wallets.slice(0, 8).map(cleanWallet); idbSaveWallets(); renderWalletEdit(); fillWallets(); }
        if (data.categories && typeof data.categories === 'object') { ['expense', 'income'].forEach(t => { if (Array.isArray(data.categories[t]) && data.categories[t].length) CATEGORIES[t] = data.categories[t].map(x => String(x).slice(0, 20)).slice(0, 30); }); save(KEYS.cats, CATEGORIES); setType(txType); }
        if (data.catBudgets) { catBudgets = cleanBudgets(data.catBudgets); save(KEYS.catBud, catBudgets); }
      }
      onboarded = true; save(KEYS.ob, true);
      idbSaveTxs(); render();
      toast(added.length + ' transaksi dipulihkan');
    } catch (e) { toast('File tidak valid. Pakai file JSON hasil cadangan DompetKita.'); }
  };
  r.readAsText(file);
}

function exportJson() {
  download('dompetkita-' + todayStr() + '.json', JSON.stringify({ transactions, budget, name: userName, wallets, categories: CATEGORIES, catBudgets }, null, 2), 'application/json');
  save(KEYS.backup, todayStr()); renderBackupNote(); toast('Cadangan diunduh');
}
function renderBackupNote() {
  const last = load(KEYS.backup, '');
  const days = last ? Math.floor((Date.now() - new Date(last + 'T00:00:00')) / 864e5) : null;
  const need = transactions.length >= 5 && (days === null || days > 30);
  $('backupNote').innerHTML = need ? `<div class="banner info">${days === null ? 'Datamu belum pernah dicadangkan.' : 'Sudah ' + days + ' hari sejak cadangan terakhir.'} Simpan cadangan agar catatanmu aman.<button class="btn-small" id="backupNow">Cadangkan sekarang</button></div>` : '';
}
function finishOnboarding(useInput) {
  if (useInput) {
    const n = $('obName').value.trim(), v = Number(digits($('obBudget').value));
    if (n) { userName = n; save(KEYS.name, n); $('nameInput').value = n; }
    if (v) { budget = v; save(KEYS.budget, v); }
  }
  onboarded = true; save(KEYS.ob, true); render();
  if (useInput) toast('Siap! Catat transaksi pertamamu di tab Catat');
}

/* ---------- Event ---------- */
document.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
$('themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('prevMonth').addEventListener('click', () => shiftMonth(-1));
$('nextMonth').addEventListener('click', () => shiftMonth(1));
$('segExpense').addEventListener('click', () => setType('expense'));
$('segIncome').addEventListener('click', () => setType('income'));
$('txAmount').addEventListener('input', e => formatInput(e.target));
$('budgetInput').addEventListener('input', e => formatInput(e.target));
$('saveTx').addEventListener('click', saveTx);
$('cancelEdit').addEventListener('click', () => { resetForm(); switchTab('History'); });
$('searchInput').addEventListener('input', () => renderHistory(monthTx()));
$('saveBudget').addEventListener('click', () => {
  const v = Number(digits($('budgetInput').value));
  if (!v) return toast('Isi limit lebih dari 0');
  budget = v; save(KEYS.budget, v); $('budgetInput').value = ''; render(); toast('Limit diperbarui');
});
$('saveName').addEventListener('click', () => { userName = $('nameInput').value.trim(); save(KEYS.name, userName); render(); toast('Nama disimpan'); });
$('txList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.edit) startEdit(Number(b.dataset.edit));
  if (b.dataset.del) deleteTx(Number(b.dataset.del));
});
$('exportJson').addEventListener('click', exportJson);
$('backupNote').addEventListener('click', e => { if (e.target.id === 'backupNow') exportJson(); });
$('obBudget').addEventListener('input', e => formatInput(e.target));
$('obSave').addEventListener('click', () => finishOnboarding(true));
$('obSkip').addEventListener('click', () => finishOnboarding(false));
let clearTxArmed = false;
$('clearTx').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!clearTxArmed) { clearTxArmed = true; b.textContent = 'Yakin hapus transaksi?'; setTimeout(() => { clearTxArmed = false; b.textContent = 'Hapus semua transaksi'; }, 4000); return; }
  idbClearTxs(); render();
  toast('Semua riwayat transaksi dihapus');
  b.textContent = 'Hapus semua transaksi';
  clearTxArmed = false;
});

let resetArmed = false;
$('resetAll').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!resetArmed) { resetArmed = true; b.textContent = 'Yakin reset total?'; setTimeout(() => { resetArmed = false; b.textContent = 'Reset total aplikasi'; }, 4000); return; }
  idbClearAll().then(() => location.reload());
});
$('exportCsv').addEventListener('click', exportCsv);
$('importBtn').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', e => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; });

/* ---------- Kartu pasang aplikasi ---------- */
const installCard = $('installCard');
const installText = $('installText');
const installBtn = $('installBtn');
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const installDismissed = () => load(KEYS.install, false) === true;
let deferredPrompt = null;

function showInstallCard(msg, showButton) {
  installText.textContent = msg;
  installBtn.hidden = !showButton;
  installCard.hidden = false;
}
function hideInstallCard() { installCard.hidden = true; }

// Android/Chrome: simpan event lalu tampilkan kartu dengan tombol pasang resmi
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  if (!isStandalone && !installDismissed()) showInstallCard('Pasang ke layar utama agar bisa dibuka seperti aplikasi biasa.', true);
});

installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  const prompt = deferredPrompt;
  deferredPrompt = null; // event hanya bisa dipakai sekali
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  hideInstallCard();
  if (outcome === 'dismissed') save(KEYS.install, true);
});

// iPhone/iPad: tidak ada API pasang, jadi kartu berupa panduan manual
if (isIOS && !isStandalone && !installDismissed()) {
  showInstallCard('Di iPhone, buka di Safari lalu ketuk ikon Bagikan, pilih "Tambah ke Layar Utama". Sebelum pindah, cadangkan datamu dulu lewat Data dan pengaturan.', false);
}

$('installDismiss').addEventListener('click', () => { hideInstallCard(); save(KEYS.install, true); });
window.addEventListener('appinstalled', () => { hideInstallCard(); save(KEYS.install, true); });

/* ---------- IndexedDB ---------- */
const DB_NAME = 'dompetkita_db', DB_VER = 1;
let _db = null;

function dbOpen() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = e => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('transactions')) d.createObjectStore('transactions', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
    };
    req.onsuccess = e => res(e.target.result);
    req.onerror = () => rej(req.error);
    req.onblocked = () => rej(new Error('IDB blocked'));
  });
}
function _idbTx(store, mode, fn) {
  return new Promise((res, rej) => {
    const tx = _db.transaction(store, mode);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
    try { fn(tx.objectStore(store)); } catch (e) { rej(e); }
  });
}
function idbGetAll(store) {
  return new Promise((res, rej) => {
    const tx = _db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
function idbGet(store, key) {
  return new Promise((res, rej) => {
    const tx = _db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
function idbSaveTxs() {
  if (!_db) { try { localStorage.setItem(KEYS.tx, JSON.stringify(transactions)); } catch {} return; }
  _idbTx('transactions', 'readwrite', st => { st.clear(); transactions.forEach(t => st.put(t)); })
    .catch(e => { console.warn('IDB saveTxs:', e); try { localStorage.setItem(KEYS.tx, JSON.stringify(transactions)); } catch {} });
}
function idbSaveWallets() {
  if (!_db) { try { localStorage.setItem(KEYS.wallets, JSON.stringify(wallets)); } catch {} return; }
  _idbTx('kv', 'readwrite', st => st.put(wallets, 'wallets'))
    .catch(e => { console.warn('IDB saveWallets:', e); try { localStorage.setItem(KEYS.wallets, JSON.stringify(wallets)); } catch {} });
}
function idbClearTxs() {
  transactions = [];
  if (!_db) { try { localStorage.removeItem(KEYS.tx); } catch {} return; }
  _idbTx('transactions', 'readwrite', st => st.clear()).catch(e => console.warn('IDB clearTxs:', e));
}
function idbClearAll() {
  if (!_db) {
    Object.values(KEYS).filter(k => k !== KEYS.theme).forEach(k => { try { localStorage.removeItem(k); } catch {} });
    return Promise.resolve();
  }
  return Promise.all([
    _idbTx('transactions', 'readwrite', st => st.clear()),
    _idbTx('kv', 'readwrite', st => st.clear())
  ]).catch(() => {}).then(() => {
    Object.values(KEYS).filter(k => k !== KEYS.theme).forEach(k => { try { localStorage.removeItem(k); } catch {} });
  });
}

/* ---------- Dompet ---------- */
function fillWallets(sel) { $('txWallet').innerHTML = wallets.map(w => `<option value="${esc(w.id)}">${esc(w.name)}</option>`).join(''); if (sel) $('txWallet').value = sel; }
function walletBalance(w) { return w.opening + transactions.filter(t => t.wallet === w.id).reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0); }
function renderWalletBalances() { $('walletBal').innerHTML = wallets.map(w => `<div class="cat-row"><div class="cat-top"><span>${esc(w.name)}</span><span>${rupiah(walletBalance(w))}</span></div></div>`).join(''); }
function renderWalletEdit() { $('walletEdit').innerHTML = wallets.map((w, i) => `<div class="budget-edit"><input type="text" maxlength="20" data-wn="${i}" value="${esc(w.name)}" aria-label="Nama dompet"><input type="text" inputmode="numeric" data-wo="${i}" value="${w.opening ? w.opening.toLocaleString('id-ID') : ''}" placeholder="Saldo awal" aria-label="Saldo awal"><button class="btn-small solid danger" data-wd="${i}" aria-label="Hapus dompet">✕</button></div>`).join(''); }
function readWalletInputs() {
  document.querySelectorAll('[data-wn]').forEach(el => { const w = wallets[Number(el.dataset.wn)]; w.name = el.value.trim().slice(0, 20) || w.name; });
  document.querySelectorAll('[data-wo]').forEach(el => { wallets[Number(el.dataset.wo)].opening = Math.min(Number(digits(el.value)) || 0, MAX_AMOUNT); });
}
$('walletEdit').addEventListener('input', e => { if (e.target.dataset.wo !== undefined) formatInput(e.target); });
$('walletEdit').addEventListener('click', e => {
  const b = e.target.closest('[data-wd]'); if (!b) return;
  readWalletInputs();
  const i = Number(b.dataset.wd);
  if (wallets.length <= 1) return toast('Minimal harus ada 1 dompet');
  if (transactions.some(t => t.wallet === wallets[i].id)) return toast('Dompet ini masih punya transaksi');
  wallets.splice(i, 1); idbSaveWallets(); renderWalletEdit(); fillWallets(); render(); toast('Dompet dihapus');
});
$('addWallet').addEventListener('click', () => { if (wallets.length >= 8) return toast('Maksimal 8 dompet'); readWalletInputs(); wallets.push({ id: 'w' + Date.now(), name: 'Dompet baru', opening: 0 }); renderWalletEdit(); });
$('saveWallets').addEventListener('click', () => { readWalletInputs(); idbSaveWallets(); renderWalletEdit(); fillWallets($('txWallet').value); render(); toast('Dompet disimpan'); });

/* ---------- Mulai ---------- */
async function init() {
  try {
    _db = await dbOpen();
    // Muat transaksi (atau migrasi dari localStorage)
    const rawTxs = await idbGetAll('transactions');
    if (rawTxs.length > 0) {
      transactions = rawTxs.filter(t => t && t.amount).map(normalize);
    } else {
      const lsTxs = load(KEYS.tx, []);
      if (Array.isArray(lsTxs) && lsTxs.length > 0) {
        transactions = lsTxs.filter(t => t && t.amount).map(normalize);
        idbSaveTxs(); // simpan ke IDB
        try { localStorage.removeItem(KEYS.tx); } catch {}
      }
    }
    // Muat dompet (atau migrasi dari localStorage)
    const savedW = await idbGet('kv', 'wallets');
    if (Array.isArray(savedW) && savedW.length) {
      wallets = savedW.slice(0, 8).map(cleanWallet);
    } else {
      const lsW = load(KEYS.wallets, null);
      wallets = (Array.isArray(lsW) && lsW.length ? lsW : wallets).slice(0, 8).map(cleanWallet);
      idbSaveWallets();
      if (lsW) { try { localStorage.removeItem(KEYS.wallets); } catch {} }
    }
  } catch (e) {
    // Fallback ke localStorage (mode privat / browser lama)
    console.warn('IndexedDB tidak tersedia, menggunakan localStorage:', e);
    transactions = load(KEYS.tx, []).filter(t => t && t.amount).map(normalize);
    const lsW = load(KEYS.wallets, null);
    wallets = (Array.isArray(lsW) && lsW.length ? lsW : wallets).slice(0, 8).map(cleanWallet);
  }
  $('presets').innerHTML = PRESETS.map((p, i) => `<button class="chip" data-i="${i}">${p.label}</button>`).join('');
  $('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) applyPreset(PRESETS[b.dataset.i]); });
  $('nameInput').value = userName;
  setTheme(document.documentElement.dataset.theme);
  resetForm(); render(); renderWalletEdit();
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

init();
