/* DompetKita - Scan struk (OCR di perangkat; gambar tidak diunggah ke server) */
'use strict';

/* ---------- Pembaca isi struk (fungsi murni, bisa diuji tanpa browser) ---------- */
const TOTAL_RE = /grand\s*t[o0]tal|t[o0]tal\s*(?:bayar|belanja|tagihan|harga|akhir)?|jumlah\s*(?:bayar|tagihan|total)?|amount\s*due|tagihan/i;
const SKIP_RE = /sub\s*-?\s*t[o0]tal|diskon|disc|potongan|ppn|pajak|tax|kembali|change|tunai|cash|dibayar|hemat|poin|point/i;
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const CAT_HINTS = [
  ['Transport & Bensin', /pertamina|spbu|shell|pertalite|pertamax|bensin|\bsolar\b|parkir|\btol\b|grab|gojek|e-?toll/],
  ['Tagihan', /\bpln\b|listrik|pdam|telkom|indihome|pulsa|token|bpjs|\bwifi\b/],
  ['Hiburan & Lifestyle', /cinema|\bxxi\b|\bcgv\b|bioskop|netflix|spotify|karaoke/],
  ['Kebutuhan Pokok', /indomaret|alfamart|alfamidi|superindo|super indo|hypermart|giant|lotte|farmers/],
  ['Makan & Minum', /kopi|coffee|cafe|resto|restaurant|warung|warteg|bakso|ayam|nasi|\bmie\b|burger|pizza|kfc|mcd|starbucks|bakery|roti|\bteh\b|sushi|geprek|\bpb1\b|service charge/],
  ['Kebutuhan Pokok', /beras|minyak|telur|gula|sembako/],
  ['Belanja', /mall|uniqlo|zara|h&m|fashion|toko|store|shop/]
];

const CONFUSABLE = ['08', '06', '09', '38', '56', '58', '68', '89', '17'];
function digitClose(a, b) { // beda tepat satu digit yang lazim tertukar oleh OCR
  const x = String(a), y = String(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) {
    if (x[i] === y[i]) continue;
    if (++diff > 1 || !CONFUSABLE.some(q => (q[0] === x[i] && q[1] === y[i]) || (q[1] === x[i] && q[0] === y[i]))) return false;
  }
  return diff === 1;
}

function amountsIn(line) {
  const out = [], re = /\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/g;
  let m;
  while ((m = re.exec(line))) {
    let t = m[0];
    if (/^\d{1,3}(?:[.,]\d{3})+[.,]\d{1,2}$/.test(t) || /^\d+[.,]\d{1,2}$/.test(t)) t = t.replace(/[.,]\d{1,2}$/, ''); // buang sen: 25.000,00
    out.push(Number(t.replace(/[.,]/g, '')));
  }
  return out.filter(n => n >= 100 && n <= 999999999);
}

function findDate(text, today) {
  const p2 = n => String(n).padStart(2, '0'), c = [];
  let m, re = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})\b/g;
  while ((m = re.exec(text))) c.push([+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]]);
  re = /\b(20\d{2})[\/.\-](\d{1,2})[\/.\-](\d{1,2})\b/g;
  while ((m = re.exec(text))) c.push([+m[1], +m[2], +m[3]]);
  re = /\b(\d{1,2})\s*([a-zA-Z]{3,9})\.?\s*(\d{4}|\d{2})\b/g;
  while ((m = re.exec(text))) { const mo = MON[m[2].slice(0, 3).toLowerCase()]; if (mo) c.push([+m[3] < 100 ? 2000 + +m[3] : +m[3], mo, +m[1]]); }
  for (const [y, mo, d] of c) {
    const dt = new Date(y, mo - 1, d);
    if (y >= 2000 && dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d && dt <= today) return `${y}-${p2(mo)}-${p2(d)}`;
  }
  return '';
}

function findMerchant(lines) {
  for (const l of lines.slice(0, 6)) {
    const letters = (l.match(/[a-zA-Z]/g) || []).length;
    if (letters >= 4 && letters / l.length > 0.6 && !/^(jl|jalan|telp|tel|npwp|www|struk|kasir|nota|no\b)/i.test(l)) {
      const s = l.replace(/\s+/g, ' ').slice(0, 40);
      return s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase()) : s;
    }
  }
  return '';
}

function parseReceipt(text, cats, today) {
  const lines = String(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const cands = [];
  lines.forEach((l, i) => {
    if (!TOTAL_RE.test(l) || SKIP_RE.test(l)) return;
    let a = amountsIn(l);
    if (!a.length && lines[i + 1] && !SKIP_RE.test(lines[i + 1])) a = amountsIn(lines[i + 1]);
    if (a.length) cands.push(Math.max(...a));
  });
  let total = cands.length ? Math.max(...cands) : 0, approx = false;
  if (!total) { // cadangan: angka berformat ribuan terbesar di baris yang bukan tunai/kembalian/diskon
    const all = [];
    lines.forEach(l => { if (!SKIP_RE.test(l)) (l.match(/\d{1,3}(?:\.\d{3})+/g) || []).forEach(t => all.push(Number(t.replace(/\./g, '')))); });
    if (all.length) { total = Math.max(...all); approx = true; }
  }
  const mx = ls => Math.max(0, ...ls.map(l => Math.max(0, ...amountsIn(l))));
  const paid = mx(lines.filter(l => /tunai|cash|dibayar|diterima/i.test(l) && !/kembali|change/i.test(l)));
  const change = mx(lines.filter(l => /kembali|change/i.test(l)));
  const derived = change > 0 && paid > change ? paid - change : 0;
  let fixed = false, alt = 0;
  if (derived && total && derived !== total) { if (digitClose(total, derived)) { total = derived; fixed = true; } else alt = derived; }
  else if (derived && !total) { total = derived; approx = true; }
  const low = String(text).toLowerCase();
  const hint = CAT_HINTS.find(([c, re]) => cats.includes(c) && re.test(low));
  return { total, approx, fixed, alt, date: findDate(String(text), today), merchant: findMerchant(lines), category: hint ? hint[0] : '' };
}

/* ---------- Pemindaian di browser ---------- */
let scanWorker = null, scanLog = () => {};

function ensureTesseract() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload = res; s.onerror = () => rej(new Error('Tesseract gagal dimuat'));
    document.head.appendChild(s);
  });
}

async function getWorker() {
  if (!scanWorker) {
    scanWorker = await Tesseract.createWorker('ind', 1, { logger: m => scanLog(m) });
    try { await scanWorker.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' }); } catch (e) { /* pakai bawaan */ }
  }
  return scanWorker;
}

/* Kecilkan, ubah ke abu-abu, dan tajamkan kontras agar tulisan struk termal lebih terbaca */
async function prepImage(file) {
  const bmp = await createImageBitmap(file);
  const long = Math.max(bmp.width, bmp.height);
  const k = long > 2400 ? 2400 / long : long < 1400 ? 1400 / long : 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d'); g.drawImage(bmp, 0, 0, c.width, c.height);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Array(256).fill(0);
  for (let i = 0; i < d.length; i += 4) { const y = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]); d[i] = y; hist[y]++; }
  const n = d.length / 4; let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.02) { lo = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.02) { hi = v; break; } }
  const span = Math.max(hi - lo, 1);
  for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, (d[i] - lo) * 255 / span)); }
  g.putImageData(im, 0, 0);
  return c;
}

function applyScan(text) {
  const r = parseReceipt(text, CATEGORIES.expense, new Date());
  $('scanText').textContent = text; $('scanRaw').hidden = false;
  setType('expense');
  if (r.total) $('txAmount').value = r.total.toLocaleString('id-ID');
  if (r.date) $('txDate').value = r.date;
  if (r.merchant) $('txDesc').value = r.merchant;
  if (r.category) $('txCategory').value = r.category;
  const got = [r.total && 'total ' + rupiah(r.total) + (r.approx ? ' (perkiraan)' : ''), r.date && 'tanggal ' + r.date, r.merchant && 'toko ' + r.merchant, r.category && 'kategori ' + r.category].filter(Boolean);
  const miss = [!r.total && 'total', !r.date && 'tanggal'].filter(Boolean);
  const notes = [];
  if (r.fixed) notes.push('Total dikoreksi otomatis dari tunai dikurangi kembalian.');
  if (r.alt) notes.push('Perhatian: tunai dikurangi kembalian = ' + rupiah(r.alt) + ', berbeda dari total terbaca. Cek struk aslinya.');
  if (!r.total || text.replace(/\W/g, '').length < 40) notes.push('Struk sulit dibaca. Ratakan kertasnya, foto lurus dari atas dengan cahaya merata, dan penuhi layar dengan struk.');
  $('scanStatus').textContent = (got.length ? 'Terbaca: ' + got.join(', ') + '. ' : 'Tidak ada yang terbaca. ') + (miss.length ? 'Isi manual: ' + miss.join(' dan ') + '. ' : '') + 'Periksa dulu sebelum menyimpan.' + (notes.length ? ' ' + notes.join(' ') : '');
}

async function runScan(file) {
  const st = $('scanStatus'); $('scanBtn').disabled = true;
  try {
    st.textContent = 'Menyiapkan pemindai (pertama kali perlu internet untuk mengunduh model)...';
    await ensureTesseract();
    scanLog = m => { if (m.status === 'recognizing text') st.textContent = 'Membaca struk ' + Math.round(m.progress * 100) + '%'; };
    let img; try { img = await prepImage(file); } catch (e) { img = file; }
    const w = await getWorker();
    st.textContent = 'Membaca struk...';
    const { data } = await w.recognize(img);
    applyScan(data.text || '');
  } catch (e) {
    console.warn('Scan gagal:', e);
    st.textContent = 'Scan gagal. Pemakaian pertama butuh internet untuk mengunduh model. Coba lagi, atau isi manual.';
  }
  $('scanBtn').disabled = false; $('scanFile').value = '';
}

if (typeof document !== 'undefined' && document.getElementById('scanBtn')) {
  $('scanBtn').addEventListener('click', () => $('scanFile').click());
  $('scanFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) runScan(f); });
}
if (typeof module !== 'undefined') module.exports = { parseReceipt, amountsIn };
