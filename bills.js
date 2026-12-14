/* bills.js — Fitur Tagihan Rutin untuk DompetKita
   Parser murni (bisa diuji di Node) + nanti UI.
   Prinsip: TIDAK PERNAH menyimpan otomatis. Parser hanya bikin draf;
   user tetap harus tekan Simpan.

   Format: [nama tagihan] [nominal] tiap [tanggal X | minggu | bulan | hari]
   Contoh:
     kos 1.2jt tiap tanggal 1
     listrik 200rb tiap tanggal 15
     netflix 60rb tiap minggu
     pulsa 50k tiap bulan
     minum 5k tiap hari

   Semua nama fungsi diawali BP_ supaya tidak bentrok dengan quick.js.
*/
'use strict';

/* ---------- nominal ---------- */
function BP_ExtractAmount(text) {
  var m = text.match(/([0-9][0-9.,]*)\s*(jt|juta|rb|ribu|k)?/i);
  if (!m) return 0;
  var raw = m[1];
  var unit = (m[2] || '').toLowerCase();
  var num;
  if (unit === 'jt' || unit === 'juta') {
    num = parseFloat(raw.replace(',', '.'));   // 1,2jt → 1,2jt; 1.2jt → 1,2jt
    return isNaN(num) ? 0 : Math.round(num * 1000000);
  }
  if (unit === 'rb' || unit === 'ribu' || unit === 'k') {
    num = parseFloat(raw.replace(/\./g, '').replace(',', '.')); // 1.200rb → 1200
    return isNaN(num) ? 0 : Math.round(num * 1000);
  }
  num = parseFloat(raw.replace(/\./g, '').replace(',', '.'));   // 35.000 → 35000
  return isNaN(num) ? 0 : Math.round(num);
}

/* ---------- frekuensi ---------- */
function BP_DetectRecurrence(text) {
  var lower = String(text).toLowerCase();
  var m = lower.match(/(?:tiap|setiap)\s+(?:tanggal|tgl)\s+(\d{1,2})(?![0-9])/i);
  if (!m) m = lower.match(/(?:tiap|setiap)\s+(\d{1,2})(?![0-9])/i);
  if (m) {
    var day = parseInt(m[1], 10);
    if (day >= 1 && day <= 31) return { freq: 'tanggal', dayOfMonth: day };
  }
  if (/\b(?:tiap|setiap)\s+(?:hari|harian)\b/i.test(lower)) return { freq: 'harian' };
  if (/\b(?:tiap|setiap)\s+(?:minggu|mingguan)\b/i.test(lower)) return { freq: 'mingguan' };
  if (/\b(?:tiap|setiap)\s+(?:bulan|bulanan|bln)\b/i.test(lower)) return { freq: 'bulanan' };
  return null;
}

/* ---------- dompet ---------- */
var BP_WALLET_ALIASES = [
  ['gopay', 'GoPay'], ['go pay', 'GoPay'],
  ['shopeepay', 'ShopeePay'], ['shopee pay', 'ShopeePay'],
  ['dana', 'Dana'], ['ovo', 'OVO'], ['linkaja', 'LinkAja'], ['link aja', 'LinkAja'],
  ['bca', 'BCA'], ['mandiri', 'Mandiri'], ['bni', 'BNI'], ['bri', 'BRI'],
  ['e wallet', 'E-wallet'], ['ewallet', 'E-wallet'], ['e-money', 'E-wallet']
];
function BP_Flex(word) {
  return String(word).toLowerCase().trim().split(/[\s\-_]+/)
    .map(function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); })
    .join('[\\s\\-_]*');
}
function BP_DetectWallet(text, wallets) {
  var lower = String(text).toLowerCase();
  var i, j;
  for (i = 0; i < wallets.length; i++) {
    var w = String(wallets[i]);
    if (w && new RegExp('(^|[^a-z0-9])' + BP_Flex(w) + '([^a-z0-9]|$)', 'i').test(lower)) {
      return { name: w, matched: w };
    }
  }
  for (i = 0; i < BP_WALLET_ALIASES.length; i++) {
    var alias = BP_WALLET_ALIASES[i][0], canon = BP_WALLET_ALIASES[i][1];
    if (new RegExp('(^|[^a-z0-9])' + BP_Flex(alias) + '([^a-z0-9]|$)', 'i').test(lower)) {
      for (j = 0; j < wallets.length; j++) {
        if (String(wallets[j]).toLowerCase() === canon.toLowerCase()) {
          return { name: wallets[j], matched: alias };
        }
      }
      return null;
    }
  }
  return null;
}

function BP_DateStr(d) {
  var y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + dd;
}

/* ---------- parser utama ---------- */
function BP_Parse(text, opts) {
  opts = opts || {};
  var wallets = opts.wallets || [];
  var now = opts.now ? new Date(opts.now) : new Date();
  var raw = String(text || '').trim();
  if (!raw) return [];

  var rec = BP_DetectRecurrence(raw);
  if (!rec) return [];

  var idx = raw.search(/\b(?:tiap|setiap)\b/i);
  var head = idx > 0 ? raw.slice(0, idx).trim() : '';
  if (!head) return [];

  var amount = BP_ExtractAmount(head);
  if (!amount) return [];

  var amountMatch = head.match(/([0-9][0-9.,]*)\s*(jt|juta|rb|ribu|k)?/i);
  var amountText = amountMatch ? amountMatch[0] : '';
  var name = head.replace(amountText, ' ')
    .replace(/\b(?:pakai|pake|via|dompet|dari)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  if (!name) name = 'Tagihan';

  var wallet = BP_DetectWallet(head, wallets);
  var date = BP_DateStr(now);

  return [{
    type: 'expense',
    amount: amount,
    category: 'Tagihan',
    wallet: wallet ? wallet.name : '',
    desc: name.charAt(0).toUpperCase() + name.slice(1),
    date: date,
    recurring: {
      freq: rec.freq,
      dayOfMonth: rec.dayOfMonth || null,
      startDate: date,
      raw: raw
    }
  }];
}


/* ==========================================================
   STORAGE + UI  (dipakai di browser, aman diabaikan di Node)
   ========================================================== */

var bpBills = [];

/* tanggal lokal YYYY-MM-DD (sudah ada BP_DateStr di atas) */

function bpLoadLS() {
  var ls = (typeof load === 'function') ? load('dompetkita_bills', null) : null;
  bpBills = Array.isArray(ls) ? ls : [];
}

function BP_LoadBills() {
  return new Promise(function (res) {
    if (typeof idbGet === 'function') {
      idbGet('kv', 'bills').then(function (v) {
        bpBills = Array.isArray(v) ? v : [];
        res(bpBills);
      }).catch(function () { bpLoadLS(); res(bpBills); });
    } else { bpLoadLS(); res(bpBills); }
  });
}

function bpSaveLS() {
  if (typeof save === 'function') save('dompetkita_bills', bpBills);
}

function BP_SaveBills() {
  if (typeof _idbTx === 'function') {
    _idbTx('kv', 'readwrite', function (st) { st.put(bpBills, 'bills'); }).catch(bpSaveLS);
  } else bpSaveLS();
}

/* dipanggil quick.js saat user menekan "Simpan tagihan".
   Aturan saja yang disimpan — TIDAK membuat transaksi/pengeluaran.
   Pengeluaran baru terjadi saat user menekan "Tandai Lunas" di Beranda.
   Return true jika aturan baru ditambahkan, false jika duplikat. */
function BP_AddBillFromDraft(d) {
  if (!d || !d.recurring) return false;
  if (!window.isPro || !window.isPro()) {
    if (typeof toast === 'function') toast('Tagihan rutin khusus DompetKita Pro');
    return false;
  }
  var name = String(d.desc || '').toLowerCase();
  var dup = bpBills.filter(function (b) {
    return b.active && String(b.desc || '').toLowerCase() === name && b.amount === d.amount;
  })[0];
  if (dup) return false;
  bpBills.push({
    id: Date.now() + Math.floor(Math.random() * 1000),
    desc: d.desc, amount: d.amount, category: d.category, wallet: d.wallet || 'Tunai',
    freq: d.recurring.freq, dayOfMonth: d.recurring.dayOfMonth || null,
    startDate: d.recurring.startDate || d.date, lastPaid: null, active: true
  });
  BP_SaveBills();
  BP_RenderBills();
  return true;
}

function BP_BillPaidThisMonth(b) {
  if (!b.lastPaid) return false; /* belum pernah ditandai lunas */
  var lp = new Date(b.lastPaid + 'T00:00:00');
  if (isNaN(lp.getTime())) return false;
  var t = new Date(), lp = new Date(b.lastPaid + 'T00:00:00');
  if (b.freq === 'harian') return lp.toDateString() === t.toDateString();
  if (b.freq === 'mingguan') {
    var diffDays = Math.floor((t - lp) / 86400000);
    return diffDays >= 0 && diffDays < 7;
  }
  return lp.getFullYear() === t.getFullYear() && lp.getMonth() === t.getMonth();
}

function BP_FreqLabel(b) {
  var names = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  if (b.freq === 'harian') return 'tiap hari';
  if (b.freq === 'mingguan') return 'tiap minggu';
  var day = b.dayOfMonth || (b.startDate ? Number(b.startDate.slice(8, 10)) : 1);
  return 'tiap tgl ' + day;
}

function BP_RenderBills() {
  var box = document.getElementById('billsBox');
  if (!box) return;
  if (!window.isPro || !window.isPro()) { box.innerHTML = '<div class="card bills-section"><h2>📅 Tagihan Rutin</h2>' + '<div class="pro-lock"><span class="pro-pill">🔒 PRO</span><p><strong>Tagihan Rutin</strong> khusus pengguna DompetKita Pro.<button type="button" class="btn-small solid" data-pro-open="1">Lihat DompetKita Pro</button></p></div>' + '</div>'; return; }
  if (!bpBills.length) { box.innerHTML = ''; return; }
  var rows = bpBills.map(function (b) {
    if (!b.active) return '';
    var paid = BP_BillPaidThisMonth(b);
    return '<div class="bill-item">' +
      '<div class="bill-info"><strong>' + (typeof esc === 'function' ? esc(b.desc) : b.desc) + '</strong>' +
      '<span>' + (typeof rupiah === 'function' ? rupiah(b.amount) : 'Rp ' + b.amount) + ' · ' + BP_FreqLabel(b) + '</span></div>' +
      (paid
        ? '<span class="bill-paid">✓ Lunas</span>'
        : '<button class="draft-btn primary" data-bill-pay="' + b.id + '">Tandai Lunas</button><em class="bill-hint">belum dicatat</em>') +
      '<button class="draft-btn ghost" data-bill-del="' + b.id + '" aria-label="Hentikan tagihan">×</button>' +
      '</div>';
  }).join('');
  box.innerHTML = '<div class="card bills-section"><h2>📅 Tagihan Rutin</h2>' + rows + '</div>';
}

function BP_PayBill(id) {
  var b = bpBills.filter(function (x) { return x.id === id; })[0];
  if (!b) return;
  if (!window.isPro || !window.isPro()) {
    if (typeof toast === 'function') toast('Tagihan rutin khusus DompetKita Pro');
    return;
  }
  var tx = { id: Date.now() + Math.floor(Math.random() * 1000), type: 'expense', amount: b.amount, wallet: b.wallet, category: b.category, desc: b.desc, date: BP_DateStr(new Date()) };
  if (typeof transactions !== 'undefined') {
    transactions = [tx].concat(transactions);
    if (typeof idbSaveTxs === 'function') idbSaveTxs();
    if (typeof viewMonth !== 'undefined') viewMonth = tx.date.slice(0, 7);
  }
  b.lastPaid = tx.date;
  BP_SaveBills();
  BP_RenderBills();
  if (typeof render === 'function') render();
  if (typeof toast === 'function') toast('Tagihan dibayar & dicatat');
}

function BP_DeleteBill(id) {
  bpBills = bpBills.filter(function (x) { return x.id !== id; });
  BP_SaveBills();
  BP_RenderBills();
  if (typeof toast === 'function') toast('Tagihan rutin dihentikan');
}

function BP_InitBills() {
  if (window.$$bpReady) return;
  window.$$bpReady = true;
  BP_LoadBills().then(function () {
    if (!document.getElementById('billsBox')) {
      var banner = document.getElementById('banner');
      var holder = document.createElement('div');
      holder.id = 'billsBox';
      if (banner && banner.parentNode) banner.parentNode.insertBefore(holder, banner.nextSibling);
      else document.getElementById('tabHome').prepend(holder);
    }
    BP_RenderBills();
    var box = document.getElementById('billsBox');
    box.addEventListener('click', function (e) {
      var pay = e.target.closest('[data-bill-pay]');
      var del = e.target.closest('[data-bill-del]');
      if (pay) BP_PayBill(Number(pay.dataset.billPay));
      else if (del) BP_DeleteBill(Number(del.dataset.billDel));
    });
  });
  if (typeof render === 'function' && !window.$$bpRenderHooked) {
    window.$$bpRenderHooked = true;
    var origRender = render;
    window.render = function () { origRender.apply(this, arguments); BP_RenderBills(); };
  }
  window.BP_AddBillFromDraft = BP_AddBillFromDraft;
  window.BP_PayBill = BP_PayBill;
  window.BP_Parse = BP_Parse;
  window.BP_GetBills = function () { return bpBills; };
  window.BP_SetLastPaid = function (id, d) {
    var b = bpBills.filter(function (x) { return x.id === id; })[0];
    if (b) { b.lastPaid = d; BP_SaveBills(); BP_RenderBills(); }
  };
}

if (typeof window !== 'undefined') {
  window.BP_AddBillFromDraft = BP_AddBillFromDraft;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(BP_InitBills, 60); });
  else setTimeout(BP_InitBills, 60);
}

/* ekspor Node; di browser cukup pakai BP_Parse */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BP_Parse: BP_Parse, BP_DetectRecurrence: BP_DetectRecurrence, BP_ExtractAmount: BP_ExtractAmount };
}