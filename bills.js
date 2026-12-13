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
  var date = now.toISOString().slice(0, 10);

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

/* ekspor Node; di browser cukup pakai BP_Parse */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BP_Parse: BP_Parse, BP_DetectRecurrence: BP_DetectRecurrence, BP_ExtractAmount: BP_ExtractAmount };
}