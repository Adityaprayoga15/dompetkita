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
  'gaji', 'bonus', 'terima', 'dapat', 'masuk', 'thr', 'honor', 'upah',
  'jualan', 'usaha', 'jual', 'laba', 'komisi', 'insentif', 'fee',
  'hadiah', 'kiriman', 'dikasih', 'diberi', 'angpao', 'refund', 'cashback'
];

var QP_CATEGORY_WORDS = {
  expense: {
    'Makan & Minum': ['kopi', 'ngopi', 'makan', 'nasi', 'nasgor', 'ayam', 'bakso', 'mie', 'minum', 'jajan', 'warung', 'cafe', 'kafe', 'resto', 'restoran', 'sarapan', 'snack', 'camilan', 'martabak', 'sate', 'burger', 'pizza', 'boba', 'teh', 'roti', 'kue', 'bakery', 'warteg', 'padang', 'sushi', 'geprek', 'seblak', 'dimsum', 'gofood', 'grabfood'],
    'Kebutuhan Pokok': ['kebutuhan', 'beras', 'minyak', 'sayur', 'telur', 'sabun', 'sampo', 'odol', 'gula', 'tepung', 'daging', 'gas', 'galon', 'tisu', 'deterjen', 'sembako', 'pasar'],
    'Tagihan': ['listrik', 'air', 'internet', 'wifi', 'pulsa', 'kuota', 'bpjs', 'tagihan', 'pdam', 'pln', 'indihome', 'telkom'],
    'Transport & Bensin': ['bensin', 'parkir', 'ojek', 'grab', 'gojek', 'tol', 'bus', 'kereta', 'krl', 'mrt', 'tiket', 'transport', 'bengkel', 'bbm', 'pertalite', 'pertamax', 'travel', 'taksi', 'taxi', 'bahan bakar'],
    'Belanja': ['belanja', 'beli', 'shopee', 'tokopedia', 'lazada', 'baju', 'celana', 'sepatu', 'tas', 'skincare', 'kosmetik', 'elektronik', 'gadget', 'sweatpants', 'sweater', 'hoodie', 'jaket', 'kaos', 'kemeja', 'sandal', 'topi', 'jeans', 'jins'],
    'Hiburan & Lifestyle': ['nonton', 'bioskop', 'game', 'netflix', 'spotify', 'langganan', 'hiburan', 'konser', 'liburan', 'wisata', 'voucher', 'steam', 'topup', 'singapur', 'singapore', 'jalan jalan', 'jalan-jalan', 'bali', 'malaysia', 'thailand', 'jepang', 'japan', 'korea'],
    'Investasi / Tabungan': ['nabung', 'tabung', 'investasi', 'reksa', 'saham', 'emas', 'deposito', 'crypto', 'bitcoin', 'bibit']
  },
  income: {
    'Gaji / Uang Saku': ['gaji', 'saku', 'thr', 'upah', 'honor', 'payroll'],
    'Hasil Usaha / Jualan': ['jualan', 'usaha', 'jual', 'toko', 'omzet', 'laba', 'profit', 'dagang'],
    'Bonus & Freelance': ['bonus', 'freelance', 'proyek', 'komisi', 'insentif', 'fee', 'lembur'],
    'Hadiah / Kiriman': ['hadiah', 'kiriman', 'dikasih', 'diberi', 'angpao', 'transfer', 'refund', 'cashback']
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
function qpExtractAmount(part) {
  var m = /(\d[\d.,]*)\s*(ribu|juta|rb|jt|k)\b/i.exec(part);
  if (m) {
    var mult = /^(ribu|rb)$/i.test(m[2]) ? 1000 : /^(juta|jt)$/i.test(m[2]) ? 1000000 : 1000;
    return { value: Math.round(qpToNumber(m[1], true) * mult), text: m[0], index: m.index };
  }
  var bare = /(\d[\d.,]*)/.exec(part);
  if (bare) return { value: Math.round(qpToNumber(bare[1], false)), text: bare[0], index: bare.index };
  return null;
}

/* Tanggal lokal YYYY-MM-DD (hindari bug timezone toISOString) */
function qpDateStr(d) {
  var p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

/* Deteksi tanggal dari teks: kemarin / hari ini / tadi / YYYY-MM-DD */
function qpExtractDate(part, now) {
  var base = now ? new Date(now) : new Date();
  var lower = String(part).toLowerCase();
  var ymd = /\d{4}-\d{2}-\d{2}/.exec(lower);
  if (ymd) return { value: ymd[0], text: ymd[0] };
  if (qpHasWord(lower, 'kemarin')) {
    var y = new Date(base); y.setDate(y.getDate() - 1);
    return { value: qpDateStr(y), text: 'kemarin' };
  }
  if (qpHasWord(lower, 'hari ini')) return { value: qpDateStr(base), text: 'hari ini' };
  if (qpHasWord(lower, 'tadi')) return { value: qpDateStr(base), text: 'tadi' };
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
function qpMatchCategory(text, type, learned) {
  var lower = String(text).toLowerCase();
  var keys = Object.keys(learned || {}).sort(function (a, b) { return b.length - a.length; });
  for (var i = 0; i < keys.length; i++) {
    if (keys[i] && qpHasWord(lower, keys[i].toLowerCase())) return learned[keys[i]];
  }
  var dict = QP_CATEGORY_WORDS[type] || {};
  var cats = Object.keys(dict);
  for (var c = 0; c < cats.length; c++) {
    var words = dict[cats[c]];
    for (var w = 0; w < words.length; w++) {
      if (qpHasWord(lower, words[w])) return cats[c];
    }
  }
  return null;
}

/* Parser utama.
   text : teks yang diketik user
   opts : { expenseCats, incomeCats, learned, wallets, now }
   Hasil: array draf {type, amount, category, wallet, desc, date} */
function parseQuickText(text, opts) {
  opts = opts || {};
  var expenseCats = opts.expenseCats || [];
  var incomeCats = opts.incomeCats || [];
  var learned = opts.learned || {};
  var walletNames = opts.wallets || [];

  if (!text || !String(text).trim()) return [];

  var parts = String(text).split(/(?:,\s+|;\s*|\n+)/).map(function (p) { return p.trim(); }).filter(Boolean);
  var results = [];

  for (var i = 0; i < parts.length; i++) {
    var part = parts[i];
    var lower = part.toLowerCase();

    /* 1. Nominal */
    var amt = qpExtractAmount(part);

    /* 2. Tipe transaksi */
    var incomeWord = QP_INCOME_WORDS.filter(function (w) { return qpHasWord(lower, w); })[0];
    var type = incomeWord ? 'income' : 'expense';

    /* 3. Tanggal */
    var dt = qpExtractDate(part, opts.now);

    /* 4. Dompet */
    var wal = qpDetectWallet(part, walletNames);

    /* 5. Kategori */
    var category = qpMatchCategory(part, type, learned);
    if (!category) {
      category = 'Lainnya';
      var list = type === 'income' ? incomeCats : expenseCats;
      if (list.length && list.indexOf(category) < 0) category = list[list.length - 1];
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
      QP_INCOME_WORDS.forEach(function (w) {
        desc = desc.replace(new RegExp('(^|[^a-z0-9])' + qpEsc(w) + '([^a-z0-9]|$)', 'i'), ' ');
      });
    }
    desc = desc.replace(/\s+/g, ' ').replace(/^[\s,;.\-–—·]+|[\s,;.\-–—·]+$/g, '').trim();
    if (desc) desc = desc.charAt(0).toUpperCase() + desc.slice(1);
    /* kalau habis dibersihkan: pemasukan pakai kata kuncinya, pengeluaran pakai kategori */
    if (!desc) desc = incomeWord ? incomeWord.charAt(0).toUpperCase() + incomeWord.slice(1) : category;
    desc = desc.slice(0, 50);

    results.push({
      type: type,
      amount: amt ? amt.value : 0,
      category: category,
      wallet: wal ? wal.name : '',
      desc: desc,
      date: dt.value
    });
  }
  return results;
}

/* ================= EKSPOR ================= */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    parseQuickText: parseQuickText,
    qpExtractAmount: qpExtractAmount,
    qpExtractDate: qpExtractDate,
    qpDetectWallet: qpDetectWallet,
    qpMatchCategory: qpMatchCategory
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
    var text = input.value.trim();
    if (!text) return;
    var drafts = parseQuickText(text, {
      expenseCats: CATEGORIES.expense,
      incomeCats: CATEGORIES.income,
      learned: qpLoadLearned(),
      wallets: wallets.map(function (w) { return w.name; })
    });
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

  function qpRender() {
    var box = document.getElementById('quickDrafts');
    if (!qpState.length) { box.innerHTML = ''; return; }
    var html = qpState.map(function (d) {
      var sum = (d.type === 'income' ? '+ ' : '- ') + rupiah(d.amount || 0);
      var meta = [
        esc(d.category),
        '<strong class="draft-sum ' + d.type + '">' + sum + '</strong>',
        esc(qpWalletName(d.wallet)),
        qpDateLabel(d.date)
      ].join(' · ');
      var multi = qpState.length > 1 ? 'editmulti' : 'edit';
      return '<div class="draft">' +
        '<div class="draft-info"><strong>' + esc(d.desc) + '</strong><span>' + meta + '</span></div>' +
        '<div class="draft-actions">' +
          '<button class="draft-btn primary" data-act="save" data-qid="' + d.qid + '">Simpan</button>' +
          '<button class="draft-btn" data-act="' + multi + '" data-qid="' + d.qid + '">Ubah</button>' +
          '<button class="draft-btn ghost" data-act="cancel" data-qid="' + d.qid + '">Batal</button>' +
        '</div></div>';
    }).join('');
    if (qpState.length > 1) {
      html += '<button class="draft-saveall" data-act="saveall">Simpan semua (' + qpState.length + ')</button>';
    }
    box.innerHTML = html;
  }

  function qpSaveOne(qid) {
    var d = qpState.filter(function (x) { return x.qid === qid; })[0];
    if (!d) return;
    if (!d.amount) { toast('Nominal belum terbaca. Pakai Ubah dulu'); return; }
    var tx = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      type: d.type,
      amount: d.amount,
      wallet: qpWalletId(d.wallet),
      category: d.category,
      desc: d.desc,
      date: d.date
    };
    transactions = [tx].concat(transactions);
    idbSaveTxs();
    qpState = qpState.filter(function (x) { return x.qid !== qid; });
    qpRender();
    render();
    toast(d.type === 'income' ? 'Pemasukan disimpan' : 'Pengeluaran disimpan');
  }

  function qpSaveAll() {
    var done = 0;
    qpState.slice().forEach(function (d) {
      if (!d.amount) return;
      var tx = {
        id: Date.now() + Math.floor(Math.random() * 1000) + done,
        type: d.type, amount: d.amount,
        wallet: qpWalletId(d.wallet), category: d.category, desc: d.desc, date: d.date
      };
      transactions = [tx].concat(transactions);
      done++;
    });
    if (!done) { toast('Nominal belum terbaca. Pakai Ubah dulu'); return; }
    idbSaveTxs();
    qpState = qpState.filter(function (d) { return !d.amount; });
    qpRender();
    render();
    toast(done + ' transaksi disimpan');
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