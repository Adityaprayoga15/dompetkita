/* quick.js — Fitur "Catat cepat lewat teks" untuk DompetKita
   Bagian 1: parser murni (bisa diuji di Node tanpa browser)
   Bagian 2: UI (hanya jalan di browser, dimuat setelah app.js)

   Prinsip: TIDAK PERNAH menyimpan otomatis.
   Parser hanya mengembalikan draf; user harus menekan Simpan.
*/
'use strict';

/* ================= PARSER (fungsi murni) ================= */

var QP_LEARN_KEY = 'dompetkita_quickmap';

var QP_INCOME_WORDS = [
  'gaji', 'gajian', 'bonus', 'thr', 'honor', 'upah', 'jualan', 'usaha', 'jual', 'penjualan', 'laba', 'komisi', 'insentif', 'fee',
  'hadiah', 'kiriman', 'dikasih', 'diberi', 'angpao', 'refund', 'cashback', 'kado',
  /* disamakan dengan kategori income di bawah */
  'saku', 'freelance', 'proyek', 'omzet', 'profit', 'dagang', 'untung', 'lembur', 'tip', 'warisan', 'payroll'
];
/* Kata yang baru berarti pemasukan kalau konteksnya tepat ("terima kasih" dan "tiket masuk" bukan pemasukan) */
var QP_INCOME_CTX = /(^|[^a-z0-9])(terima|nerima|dapat|dapet)(?!\s+(?:kasih|diskon|potongan|promo|voucher|gratis|harga))(?=[^a-z0-9]|$)/i;
var QP_INCOME_PHRASE = /(uang|dana|duit|transfer|saldo|gaji)\s+masuk|pemasukan/i;
var QP_EXPENSE_CUE = /(^|[^a-z0-9])(bayar|bayarin|beli|beliin|kasih|traktir|sedekah|donasi|zakat|infaq|infak|sumbangan|kirim|setor|cicil|lunasi)(?=[^a-z0-9]|$)/i;
var QP_RECEIVE_VERB = /(^|[^a-z0-9])(terima|nerima|dapat|dapet|dikasih|diberi|refund|cashback)(?=[^a-z0-9]|$)/i;
/* Angka yang diikuti satuan ini adalah jumlah barang, bukan harga */
var QP_QTY_UNITS = ['gelas', 'porsi', 'bungkus', 'buah', 'pcs', 'liter', 'lt', 'kg', 'gram', 'gr', 'ons', 'botol', 'biji', 'potong', 'orang', 'hari', 'jam', 'menit', 'kali', 'lembar', 'pak', 'kotak', 'sachet', 'cup', 'unit', 'malam', 'bulan', 'minggu', 'tahun', 'km', 'meter', 'mangkok', 'piring', 'slice', 'butir', 'ekor', 'ikat', 'karung', 'dus', 'x'];

function qpW(s) { return s.split('|'); }
var QP_WEAK = ['beli', 'belanja', 'tiket', 'langganan', 'transfer', 'bayar', 'biaya', 'jual', 'usaha', 'toko', 'bus', 'gas', 'es'];
var QP_CATEGORY_WORDS = {
  expense: {
    'Makan & Minum': qpW('kopi|ngopi|makan|nasi|nasgor|ayam|bakso|mie|mi instan|indomie|minum|jajan|warung|cafe|kafe|resto|restoran|sarapan|snack|camilan|martabak|sate|burger|pizza|boba|teh|roti|kue|bakery|warteg|padang|sushi|geprek|seblak|dimsum|gofood|grabfood|shopeefood|jus|es|susu|soto|bubur|kebab|donat|gorengan|siomay|batagor|pempek|bakmi|lontong|salad|aqua|air mineral|air minum|makanan|minuman|lunch|dinner|starbucks|kfc|mcd|chatime|janji jiwa|kopi kenangan|tomoro'),
    'Kebutuhan Pokok': qpW('kebutuhan|beras|minyak|minyak goreng|sayur|telur|sabun|sampo|odol|pasta gigi|gula|garam|tepung|daging|gas|galon|tisu|deterjen|sembako|pasar|popok|pembalut|laundry|indomaret|alfamart|alfamidi|supermarket|superindo'),
    'Tagihan': qpW('listrik|token listrik|internet|wifi|pulsa|kuota|paket data|bpjs|tagihan|pdam|air pdam|pln|indihome|telkom|cicilan|kredit|kpr|asuransi|pajak|pbb|sewa|kos|kontrakan|iuran|ipl|spp|uang sekolah'),
    'Transport & Bensin': qpW('bensin|parkir|ojek|ojol|grab|gojek|maxim|indrive|tol|etoll|e-toll|bus|kereta|krl|mrt|lrt|tiket|transport|bengkel|servis|oli|bbm|pertalite|pertamax|travel|taksi|taxi|bahan bakar|tiket pesawat|pesawat|transjakarta|busway|angkot|samsat|stnk'),
    'Belanja': qpW('belanja|beli|shopee|tokopedia|lazada|tiktok shop|baju|celana|sepatu|tas|skincare|kosmetik|elektronik|gadget|sweatpants|sweater|hoodie|jaket|kaos|kemeja|sandal|topi|jeans|jins|parfum|makeup|lipstik|charger|earphone|headset|kacamata|jam tangan|furniture|perabot|buku|alat tulis'),
    'Hiburan & Lifestyle': qpW('nonton|bioskop|xxi|cgv|game|netflix|spotify|youtube|disney|vidio|langganan|hiburan|konser|liburan|wisata|voucher|steam|topup|top up|diamond|playstation|singapur|singapore|jalan jalan|jalan-jalan|bali|malaysia|thailand|jepang|japan|korea|hotel|karaoke|salon|spa|gym|olahraga|futsal|badminton'),
    'Investasi / Tabungan': qpW('nabung|tabung|tabungan|investasi|reksa|reksadana|saham|emas|antam|deposito|crypto|bitcoin|bibit|dana darurat')
  },
  income: {
    'Gaji / Uang Saku': qpW('gaji|gajian|saku|thr|upah|honor|payroll'),
    'Hasil Usaha / Jualan': qpW('jualan|usaha|jual|penjualan|omzet|laba|profit|dagang|untung'),
    'Bonus & Freelance': qpW('bonus|freelance|proyek|komisi|insentif|fee|lembur|tip'),
    'Hadiah / Kiriman': qpW('hadiah|kiriman|dikasih|diberi|angpao|ang pao|kado|warisan|transfer|refund|cashback')
  }
};

/* [alias yang diketik user, nama kanonik] — dicek berurutan */
var QP_WALLET_ALIASES = [
  ['gopay', 'GoPay'], ['go pay', 'GoPay'],
  ['shopeepay', 'ShopeePay'], ['shopee pay', 'ShopeePay'],
  ['dana', 'Dana'], ['ovo', 'OVO'], ['linkaja', 'LinkAja'], ['link aja', 'LinkAja'],
  ['seabank', 'SeaBank'], ['jago', 'Jago'],
  ['bca', 'BCA'], ['mandiri', 'Mandiri'], ['bni', 'BNI'], ['bri', 'BRI'],
  ['cimb', 'CIMB'], ['permata', 'Permata'], ['danamon', 'Danamon'],
  ['e wallet', 'E-wallet'], ['ewallet', 'E-wallet'], ['e-money', 'E-wallet'], ['dompet digital', 'E-wallet']
];

/* Brand dompet digital: dipakai saat user menulis "e wallet" generik */
var QP_EWALLET_BRANDS = ['gopay', 'ovo', 'dana', 'shopeepay', 'linkaja', 'seabank', 'jago', 'e-wallet', 'ewallet'];

function qpEsc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/* Cek kata utuh (bukan potongan kata lain) */
function qpHasWord(text, word) {
  return new RegExp('(^|[^a-z0-9])' + qpEsc(word) + '([^a-z0-9]|$)', 'i').test(text);
}

/* Bentuk pola fleksibel: "E-wallet" = "e wallet" = "e-wallet" (spasi/strip boleh beda) */
function qpFlex(word) {
  return String(word).toLowerCase().trim().split(/[\s\-_]+/).map(qpEsc).join('[\\s\\-_]*');
}
function qpHasWordFlex(text, word) {
  return new RegExp('(^|[^a-z0-9])' + qpFlex(word) + '([^a-z0-9]|$)', 'i').test(text);
}

/* Ubah potongan angka jadi nilai rupiah:
   "20rb" -> 20000, "5jt" -> 5000000, "2,5jt" -> 2500000, "35.000" -> 35000 */
function qpToNumber(str, hasSuffix) {
  var s = String(str).replace(/\s/g, '');
  if (hasSuffix) {
    var seps = s.match(/[.,]/g) || [];
    if (seps.length === 1 && /[.,]\d{1,2}$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    return Number(s.replace(/[.,]/g, ''));
  }
  return Number(s.replace(/[.,]/g, ''));
}

/* Ambil nominal dari teks. Kembalikan {value, text, index} atau null */
var QP_NUMWORD = '(?:nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|belas|puluh|ratus|ribu|juta|seratus|seribu|setengah)';
/* "dua puluh ribu" -> 20000, "seratus lima puluh ribu" -> 150000, "setengah juta" -> 500000 */
function qpWordsToNumber(s) {
  var U = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
  var res = 0, small = 0, pend = 0;
  String(s).toLowerCase().split(/\s+/).forEach(function (t) {
    if (t in U) pend += U[t];
    else if (t === 'setengah') pend += 0.5;
    else if (t === 'sepuluh') small += 10;
    else if (t === 'sebelas') small += 11;
    else if (t === 'seratus') small += 100;
    else if (t === 'seribu') res += 1000;
    else if (t === 'belas') { small += pend + 10; pend = 0; }
    else if (t === 'puluh') { small += (pend || 1) * 10; pend = 0; }
    else if (t === 'ratus') { small += (pend || 1) * 100; pend = 0; }
    else if (t === 'ribu') { res += ((small + pend) || 1) * 1000; small = pend = 0; }
    else if (t === 'juta') { res += ((small + pend) || 1) * 1000000; small = pend = 0; }
  });
  return Math.round(res + small + pend);
}

/* Ambil nominal dari teks. Urutan: angka+akhiran (20rb) -> angka berupa kata -> angka polos
   (angka yang diikuti satuan seperti "2 gelas" dilewati, lalu ambil yang terbesar) */
function qpExtractAmount(part) {
  var m = /(\d[\d.,]*)\s*(ribu|juta|rb|jt|k)\b/i.exec(part);
  if (m) {
    var mult = /^(ribu|rb)$/i.test(m[2]) ? 1000 : /^(juta|jt)$/i.test(m[2]) ? 1000000 : 1000;
    return { value: Math.round(qpToNumber(m[1], true) * mult), text: m[0], index: m.index };
  }
  var wre = new RegExp('(?:^|[^a-z])(' + QP_NUMWORD + '(?:\\s+' + QP_NUMWORD + ')*)(?![a-z])', 'ig'), wm;
  while ((wm = wre.exec(part))) {
    if (/ribu|juta/i.test(wm[1])) {
      var wv = qpWordsToNumber(wm[1]);
      if (wv > 0) return { value: wv, text: wm[1], index: wm.index + wm[0].length - wm[1].length };
    }
  }
  var re = /\d[\d.,]*/g, c = [], b;
  while ((b = re.exec(part))) {
    var rest = part.slice(b.index + b[0].length).trim().split(/[^a-z]+/i)[0].toLowerCase();
    if (QP_QTY_UNITS.indexOf(rest) >= 0) continue;
    var val = Math.round(qpToNumber(b[0], false));
    if (val > 0) c.push({ value: val, text: b[0], index: b.index });
  }
  if (!c.length) return null;
  c.sort(function (x, y) { return y.value - x.value; });
  return c[0];
}

/* Tanggal lokal YYYY-MM-DD (hindari bug timezone toISOString) */
function qpDateStr(d) {
  var p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

/* Deteksi tanggal dari teks: kemarin / hari ini / tadi / YYYY-MM-DD */
var QP_MON = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, jun: 5, jul: 6, agu: 7, agt: 7, sep: 8, okt: 9, nov: 10, des: 11 };
function qpExtractDate(part, now) {
  var base = now ? new Date(now) : new Date(), lower = String(part).toLowerCase(), m;
  base.setHours(0, 0, 0, 0);
  function p2(n) { return String(n).padStart(2, '0'); }
  function ago(n, text) { var d = new Date(base); d.setDate(d.getDate() - n); return { value: qpDateStr(d), text: text }; }
  function ok(y, mo, d) { var t = new Date(y, mo, d); return y >= 2000 && t.getFullYear() === y && t.getMonth() === mo && t.getDate() === d && t <= base; }
  if ((m = /\d{4}-\d{2}-\d{2}/.exec(lower))) { var p = m[0].split('-').map(Number); if (ok(p[0], p[1] - 1, p[2])) return { value: m[0], text: m[0] }; }
  if ((m = /(\d{1,3})\s*hari\s*(?:yang\s*)?lalu/.exec(lower)) && +m[1] <= 365) return ago(+m[1], m[0]);
  if ((m = /(?:kemarin|kemaren)\s+lusa/.exec(lower))) return ago(2, m[0]);
  if ((m = /minggu\s+(?:yang\s+)?lalu/.exec(lower))) return ago(7, m[0]);
  if (qpHasWord(lower, 'kemarin')) return ago(1, 'kemarin');
  if (qpHasWord(lower, 'kemaren')) return ago(1, 'kemaren');
  if (qpHasWord(lower, 'hari ini')) return ago(0, 'hari ini');
  if (qpHasWord(lower, 'tadi')) return ago(0, 'tadi');
  m = /(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|agt|sept|sep|okt|nov|des)(?![a-z])(?:\s+(\d{4}))?/.exec(lower);
  if (m) {
    var mo = QP_MON[m[2].slice(0, 3)], y = m[3] ? +m[3] : base.getFullYear(), d = +m[1];
    if (!m[3] && !ok(y, mo, d)) y--;
    if (ok(y, mo, d)) return { value: y + '-' + p2(mo + 1) + '-' + p2(d), text: m[0] };
  }
  if ((m = /(?:tgl|tanggal)\s*(\d{1,2})(?![0-9])/.exec(lower))) {
    var yy = base.getFullYear(), mm = base.getMonth(), dd = +m[1];
    if (!ok(yy, mm, dd)) { mm--; if (mm < 0) { mm = 11; yy--; } }
    if (ok(yy, mm, dd)) return { value: yy + '-' + p2(mm + 1) + '-' + p2(dd), text: m[0] };
  }
  return { value: qpDateStr(base), text: '' };
}

/* Deteksi dompet. Hanya cocok kalau namanya ada di daftar dompet user */
function qpDetectWallet(part, walletNames) {
  var lower = String(part).toLowerCase();
  var i, j;
  /* 1. Cocokkan langsung dengan nama dompet milik user (spasi/strip boleh beda) */
  for (i = 0; i < walletNames.length; i++) {
    var w = String(walletNames[i]);
    if (w && qpHasWordFlex(lower, w)) return { name: w, alias: w };
  }
  /* 2. Cocokkan alias umum lalu cek dompet user */
  for (i = 0; i < QP_WALLET_ALIASES.length; i++) {
    var alias = QP_WALLET_ALIASES[i][0], canon = QP_WALLET_ALIASES[i][1];
    if (qpHasWordFlex(lower, alias)) {
      for (j = 0; j < walletNames.length; j++) {
        if (String(walletNames[j]).toLowerCase() === canon.toLowerCase()) {
          return { name: walletNames[j], alias: alias };
        }
      }
      /* "e-wallet" generik: kalau user cuma punya SATU dompet digital, pakai itu */
      if (canon === 'E-wallet') {
        var hits = walletNames.filter(function (n) {
          return QP_EWALLET_BRANDS.some(function (b) {
            return String(n).toLowerCase().replace(/[\s\-_]/g, '').indexOf(b) >= 0;
          });
        });
        if (hits.length === 1) return { name: hits[0], alias: alias };
      }
      return null;
    }
  }
  return null;
}

/* Cocokkan kategori: kamus belajar user dulu, lalu kata kunci, lalu null */
/* Kamus belajar user dulu; lalu skor kata kunci (kata panjang/spesifik menang, kata umum seperti "beli" lemah);
   nama kategori buatan user sendiri ikut dicocokkan */
function qpMatchCategory(text, type, learned, cats) {
  var lower = String(text).toLowerCase();
  var keys = Object.keys(learned || {}).sort(function (a, b) { return b.length - a.length; });
  for (var i = 0; i < keys.length; i++) {
    if (keys[i] && qpHasWord(lower, keys[i].toLowerCase())) return learned[keys[i]];
  }
  var best = null, bestScore = 0, dict = QP_CATEGORY_WORDS[type] || {};
  Object.keys(dict).forEach(function (c) {
    var s = 0;
    dict[c].forEach(function (w) { if (qpHasWord(lower, w)) s += QP_WEAK.indexOf(w) >= 0 ? 1 : w.length; });
    if (s > bestScore) { best = c; bestScore = s; }
  });
  (cats || []).forEach(function (c) {
    String(c).toLowerCase().split(/[^a-z0-9]+/).forEach(function (t) {
      if (t.length >= 4 && ['uang', 'lain', 'lainnya', 'hasil'].indexOf(t) < 0 && qpHasWord(lower, t) && t.length + 5 > bestScore) { best = c; bestScore = t.length + 5; }
    });
  });
  return best;
}

/* Parser utama.
   text : teks yang diketik user
   opts : { expenseCats, incomeCats, learned, wallets, now }
   Hasil: array draf {type, amount, category, wallet, desc, date} */
function parseQuickText(text, opts) {
  opts = opts || {};
  var expenseCats = opts.expenseCats || [], incomeCats = opts.incomeCats || [];
  var learned = opts.learned || {}, walletNames = opts.wallets || [];
  if (!text || !String(text).trim()) return [];

  var raw = String(text).split(/(?:,\s+|;\s*|\n+)/).map(function (p) { return p.trim(); }).filter(Boolean);
  var parts = [];
  raw.forEach(function (p) { /* "kopi 20rb dan roti 15rb" -> dua transaksi */
    var n = (p.match(/\d[\d.,]*\s*(?:ribu|juta|rb|jt|k)\b/gi) || []).length;
    if (n >= 2) parts = parts.concat(p.split(/\s+(?:dan|terus|lalu|sama|\+)\s+/i).filter(Boolean)); else parts.push(p);
  });
  var results = [];

  parts.forEach(function (part) {
    var lower = part.toLowerCase();

    /* 1. Tanggal dulu; teksnya ditutup spasi supaya "5 des" tidak terbaca sebagai nominal */
    var dt = qpExtractDate(part, opts.now);
    var masked = dt.text ? part.replace(new RegExp(qpEsc(dt.text), 'i'), function (s) { return new Array(s.length + 1).join(' '); }) : part;
    /* 2. Nominal */
    var amt = qpExtractAmount(masked);
    /* 3. Dompet */
    var wal = qpDetectWallet(part, walletNames);
    /* 4. Tipe: kata pemasukan + konteks; kata kerja pengeluaran (bayar, beli, kasih...) membatalkannya */
    var incomeWord = QP_INCOME_WORDS.filter(function (w) { return qpHasWord(lower, w); })[0] || '';
    var ctx = QP_INCOME_CTX.exec(lower);
    if (!incomeWord && ctx) incomeWord = ctx[2];
    if (!incomeWord && QP_INCOME_PHRASE.test(lower)) incomeWord = 'masuk';
    var type = incomeWord ? 'income' : 'expense';
    if (type === 'income' && QP_EXPENSE_CUE.test(lower) && !QP_RECEIVE_VERB.test(lower)) { type = 'expense'; incomeWord = ''; }

    /* 5. Kategori (harus ada di daftar kategori user) */
    var cats = type === 'income' ? incomeCats : expenseCats;
    var category = qpMatchCategory(part, type, learned, cats);
    if (!category || (cats.length && cats.indexOf(category) < 0)) {
      category = 'Lainnya';
      if (cats.length && cats.indexOf(category) < 0) category = cats[cats.length - 1];
    }

    /* 6. Deskripsi */
    var desc = part;
    if (amt) desc = desc.slice(0, amt.index) + ' ' + desc.slice(amt.index + amt.text.length);
    if (dt.text) desc = desc.replace(new RegExp(qpEsc(dt.text), 'i'), ' ');
    if (wal) {
      desc = desc.replace(new RegExp('(pakai|pake|via|dompet)\\s+' + qpFlex(wal.alias), 'i'), ' ');
      desc = desc.replace(new RegExp(qpFlex(wal.alias), 'i'), ' ');
    }
    if (type === 'income') {
      QP_INCOME_WORDS.concat(incomeWord ? [incomeWord] : []).forEach(function (w) {
        desc = desc.replace(new RegExp('(^|[^a-z0-9])' + qpEsc(w) + '([^a-z0-9]|$)', 'i'), ' ');
      });
    }
    desc = desc.replace(/\s+/g, ' ').replace(/^[\s,;.\-–—·]+|[\s,;.\-–—·]+$/g, '').trim();
    if (desc) desc = desc.charAt(0).toUpperCase() + desc.slice(1);
    if (!desc) desc = incomeWord ? incomeWord.charAt(0).toUpperCase() + incomeWord.slice(1) : category;
    desc = desc.slice(0, 50);

    results.push({ type: type, amount: amt ? Math.min(amt.value, 999999999999) : 0, category: category, wallet: wal ? wal.name : '', desc: desc, date: dt.value });
  });
  return results;
}

/* ================= EKSPOR ================= */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    parseQuickText: parseQuickText,
    qpExtractAmount: qpExtractAmount,
    qpExtractDate: qpExtractDate,
    qpDetectWallet: qpDetectWallet,
    qpMatchCategory: qpMatchCategory,
    qpWordsToNumber: qpWordsToNumber
  };
}
if (typeof window !== 'undefined') window.QuickParse = { parseQuickText: parseQuickText };

/* ================= UI (browser saja) ================= */
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { qpInit(); });
  } else {
    qpInit();
  }
}

function qpLoadLearned() {
  try {
    var v = JSON.parse(localStorage.getItem(QP_LEARN_KEY));
    return v && typeof v === 'object' ? v : {};
  } catch (e) { return {}; }
}
function qpSaveLearned(map) {
  try { localStorage.setItem(QP_LEARN_KEY, JSON.stringify(map)); } catch (e) {}
}

var qpState = [];
var qpSeq = 0;
var qpLearnPending = null;

function qpInit() {
  if (window.$$dompetReady) return;
  var input = document.getElementById('quickInput');
  if (!input) return;
  window.$$dompetReady = true;

  var goBtn = document.getElementById('quickGo');
  var draftsBox = document.getElementById('quickDrafts');

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); qpSubmit(); }
  });
  if (goBtn) goBtn.addEventListener('click', qpSubmit);

  draftsBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    var qid = Number(b.dataset.qid);
    var act = b.dataset.act;
    if (act === 'save') qpSaveOne(qid);
    else if (act === 'edit' || act === 'editmulti') qpEdit(qid);
    else if (act === 'cancel') { qpState = qpState.filter(function (d) { return d.qid !== qid; }); qpRender(); }
    else if (act === 'saveall') qpSaveAll();
  });

  document.addEventListener('click', function (e) {
    if (!qpLearnPending) return;
    if (!e.target.closest || !e.target.closest('#saveTx')) return;
    var catEl = document.getElementById('txCategory');
    var cat = catEl ? catEl.value : '';
    if (cat && cat !== qpLearnPending.category) {
      var map = qpLoadLearned();
      map[qpLearnPending.key] = cat;
      qpSaveLearned(map);
    }
    qpLearnPending = null;
  }, true);
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#cancelEdit')) qpLearnPending = null;
  });

  function qpSubmit() {
    if (!window.isPro || !window.isPro()) {
      if (!window.isPro) toast("Fitur Cek Baru belum tersedia — memuat pro.js");
      else toast("Catat cepat dan Tagihan rutin khusus DompetKita Pro");
      if (document.getElementById('settingsModal')) document.getElementById("settingsModal").classList.add("show");
      return;
    }
    var text = input.value.trim();
    if (!text) return;
    /* Cek tagihan rutin dulu: ada "tiap"/"setiap" + nominal → parser bills */
    var drafts = [];
    if (typeof window.BP_Parse === 'function' && /\b(?:tiap|setiap)\b/i.test(text)) {
      drafts = window.BP_Parse(text, { wallets: wallets.map(function (w) { return w.name; }) });
      if (drafts.length) toast('Tagihan rutin dikenali — cek lalu simpan');
    }
    if (!drafts.length) {
      drafts = parseQuickText(text, {
        expenseCats: CATEGORIES.expense,
        incomeCats: CATEGORIES.income,
        learned: qpLoadLearned(),
        wallets: wallets.map(function (w) { return w.name; })
      });
    }
    if (!drafts.length) return;
    drafts.forEach(function (d) { d.qid = ++qpSeq; qpState.push(d); });
    input.value = '';
    qpRender();
    input.focus();
  }

  function qpWalletId(name) {
    if (name) {
      var hit = wallets.filter(function (w) { return w.name.toLowerCase() === String(name).toLowerCase(); })[0];
      if (hit) return hit.id;
    }
    var sel = document.getElementById('txWallet');
    if (sel && sel.value) return sel.value;
    return wallets[0] ? wallets[0].id : 'w1';
  }
  function qpWalletName(name) {
    var id = qpWalletId(name);
    var hit = wallets.filter(function (w) { return w.id === id; })[0];
    return hit ? hit.name : 'Tunai';
  }

  function qpDateLabel(dateStr) {
    var today = qpDateStr(new Date());
    var y = new Date(); y.setDate(y.getDate() - 1);
    if (dateStr === today) return 'hari ini';
    if (dateStr === qpDateStr(y)) return 'kemarin';
    var d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  }

  function qpRecurLabel(rec) {
    if (!rec) return '';
    if (rec.freq === 'harian') return 'tiap hari';
    if (rec.freq === 'mingguan') return 'tiap minggu';
    if (rec.freq === 'tanggal') return 'tiap tgl ' + (rec.dayOfMonth || '?');
    return 'tiap bulan';
  }

  function qpRender() {
    var box = document.getElementById('quickDrafts');
    if (!qpState.length) { box.innerHTML = ''; return; }
    var html = qpState.map(function (d) {
      var isBill = !!d.recurring;
      var sum = isBill
        ? rupiah(d.amount || 0)
        : (d.type === 'income' ? '+ ' : '- ') + rupiah(d.amount || 0);
      var meta = [
        esc(d.category),
        '<strong class="draft-sum ' + (isBill ? '' : d.type) + '">' + sum + '</strong>',
        esc(qpWalletName(d.wallet)),
        isBill ? qpRecurLabel(d.recurring) : qpDateLabel(d.date)
      ].join(' · ');
      var hint = isBill ? '<em class="draft-hint">Belum masuk pengeluaran — tandai Lunas di Beranda saat dibayar</em>' : '';
      var multi = qpState.length > 1 ? 'editmulti' : 'edit';
      return '<div class="draft">' +
        '<div class="draft-info"><strong>' + esc(d.desc) + '</strong><span>' + meta + '</span>' + hint + '</div>' +
        '<div class="draft-actions">' +
          '<button class="draft-btn primary" data-act="save" data-qid="' + d.qid + '">' + (isBill ? 'Simpan tagihan' : 'Simpan') + '</button>' +
          '<button class="draft-btn" data-act="' + multi + '" data-qid="' + d.qid + '">Ubah</button>' +
          '<button class="draft-btn ghost" data-act="cancel" data-qid="' + d.qid + '">Batal</button>' +
        '</div></div>';
    }).join('');
    if (qpState.length > 1) {
      html += '<button class="draft-saveall" data-act="saveall">Simpan semua (' + qpState.length + ')</button>';
    }
    box.innerHTML = html;
  }

  function qpMakeTx(d, k) {
    return { id: Date.now() + Math.floor(Math.random() * 1000) + k, type: d.type, amount: Math.min(d.amount, MAX_AMOUNT), wallet: qpWalletId(d.wallet), category: d.category, desc: d.desc, date: d.date };
  }

  function qpSaveOne(qid) {
    var d = qpState.filter(function (x) { return x.qid === qid; })[0];
    if (!d) return;
    if (!d.amount) { toast('Nominal belum terbaca. Pakai Ubah dulu'); return; }
    /* Tagihan rutin: simpan aturan saja, BELUM dicatat sebagai pengeluaran */
    if (d.recurring && typeof window.BP_AddBillFromDraft === 'function') {
      var added = window.BP_AddBillFromDraft(d);
      qpState = qpState.filter(function (x) { return x.qid !== qid; });
      qpRender();
      toast(added
        ? 'Tagihan disimpan — tekan Lunas di Beranda saat dibayar'
        : 'Tagihan ini sudah ada di daftar');
      return;
    }
    var tx = qpMakeTx(d, 0);
    transactions = [tx].concat(transactions);
    idbSaveTxs();
    qpState = qpState.filter(function (x) { return x.qid !== qid; });
    viewMonth = tx.date.slice(0, 7);
    qpRender();
    render();
    toast(saveNotice(tx, d.type === 'income' ? 'Pemasukan disimpan' : 'Pengeluaran disimpan'));
  }

  function qpSaveAll() {
    var saved = [];
    var bills = 0;
    qpState.slice().forEach(function (d) {
      if (!d.amount) return;
      /* Tagihan rutin: simpan aturan saja, tidak membuat transaksi */
      if (d.recurring && typeof window.BP_AddBillFromDraft === 'function') {
        if (window.BP_AddBillFromDraft(d)) bills++;
        return;
      }
      saved.push(qpMakeTx(d, saved.length));
    });
    if (!saved.length && !bills) { toast('Nominal belum terbaca. Pakai Ubah dulu'); return; }
    if (saved.length) {
      transactions = saved.slice().reverse().concat(transactions);
      idbSaveTxs();
      viewMonth = saved.map(function (t) { return t.date; }).sort().pop().slice(0, 7);
    }
    qpState = qpState.filter(function (d) { return !d.amount; });
    qpRender();
    render();
    var extra = [];
    saved.forEach(function (t) { var n = saveNotice(t, '').replace(/^\.\s*/, ''); if (n && extra.indexOf(n) < 0) extra.push(n); });
    var msg = [];
    if (saved.length) msg.push(saved.length + ' transaksi disimpan');
    if (bills) msg.push(bills + ' tagihan rutin disimpan (belum dicatat)');
    toast(msg.join(' · ') + (extra.length ? '. ' + extra.join('. ') : ''));
  }

  function qpEdit(qid) {
    var d = qpState.filter(function (x) { return x.qid === qid; })[0];
    if (!d) return;
    qpFillForm(d);
    qpState = qpState.filter(function (x) { return x.qid !== qid; });
    qpRender();
  }

  function qpFillForm(d) {
    setType(d.type);
    var catSel = document.getElementById('txCategory');
    if (CATEGORIES[d.type].indexOf(d.category) < 0) {
      var opts = CATEGORIES[d.type].concat([d.category]).map(function (c) { return '<option>' + esc(c) + '</option>'; });
      catSel.innerHTML = opts.join('');
    }
    catSel.value = d.category;
    fillWallets(qpWalletId(d.wallet));
    document.getElementById('txAmount').value = d.amount ? d.amount.toLocaleString('id-ID') : '';
    document.getElementById('txDesc').value = d.desc;
    document.getElementById('txDate').value = d.date;
    editId = null;
    document.getElementById('formTitle').textContent = 'Catat transaksi';
    document.getElementById('saveTx').textContent = 'Simpan transaksi';
    document.getElementById('cancelEdit').hidden = true;
    qpLearnPending = { key: d.desc.toLowerCase(), category: d.category };
    document.getElementById('formTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('txAmount').focus();
    toast('Formulir terisi. Periksa lalu simpan');
  }
}