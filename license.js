// license.js - Gerbang Lisensi DompetKita (Supabase)
// ------------------------------------------------------------
// CARA KONFIGURASI (baca komentar di bawah):
// 1. Buat project Gratis di supabase.com (daftar dengan email).
// 2. Jalankan SQL di file supabase-setup.sql di Supabase Dashboard → SQL Editor
// 3. Salin project_url dan anon_public_key ke baris CONFIG di bawah ini.
// 4. Deploy app ke HTTPS (localhost juga bole, asal pakai http://127.0.0.1).
// ------------------------------------------------------------

// === KONFIGURASI — Isi setelah buat project Supabase ===
var SUPABASE_URL = 'https://uizlmhunpmemsfmsnoqr.supabase.co'; // project Adit (DompetKita)
var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVpemxtaHVucG1lbXNmbXNub3FyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMDM3NjEsImV4cCI6MjExMjc3OTc2MX0.X61GIjPRAWdXMlIdYjes9Uk6qm8KTW0otvNLbR81uYI'; // anon key (public, aman di client)

// Jika URL-nya masih placeholder, fitur lisensi akan fallback ke flag lokal pro.js
var supabaseClient = null;
var licenseReady = false;

// Inisialisasi klien Supabase saat halaman siap
function initLicense() {
  // Cek apakah konfigurasi sudah diisi user
  if (!SUPABASE_URL || SUPABASE_URL === 'https://YOUR-PROJECT.supabase.co') {
    licenseReady = false;
    // Fallback: biarkan pro.js toggle saja yang mengontrol flag lokal
    if (typeof console !== 'undefined') console.info('🔧 License not configured — using localStorage flag only');
    return;
  }

  try {
    // Supabase JS SDK via CDN (sudah ada di index.html sebagai umumnya)
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    licenseReady = true;
    if (typeof console !== 'undefined') console.info('🔑 License server ready — Supabase terhubung');
  } catch (e) {
    console.warn('⚠️ License init failed, fallback ke localStorage', e);
    licenseReady = false;
  }
}

// Verify kode lisensi satu pakai
// Mengembalikan true kalau valid, setelah itu user dianggap Pro
async function verifyLicense(key, email) {
  // Jika server belum ready, fallback ke localStorage saja
  if (!licenseReady || !supabaseClient) {
    var localPro = localStorage.getItem('dompetkita_pro');
    return localPro === '1';
  }

  var k = (key || '').trim();
  var e = (email || '').trim();
  if (!k) return false;

  // Panggil fungsi RPC di Supabase (atomik, 1 kode hanya bisa dipakai sekali)
  // Email ikut disimpan supaya admin tahu siapa yang memakai kode.
  var { data, error } = await supabaseClient.rpc('redeem_license', { p_key: k, p_email: e });

  if (error) {
    console.warn('License RPC error:', error);
    return false;
  }
  if (!data) return false; // kode tidak ada / sudah dipakai

  // Set flag lokal biar UI langsung update
  localStorage.setItem('dompetkita_pro', '1');
  if (typeof setPro === 'function') setPro(true);
  if (typeof toast === 'function') toast('DompetKita Pro aktif via lisensi ✓');
  return true;
}

// Batalkan lisensi (hapus flag Pro)
function revokeLicense() {
  localStorage.removeItem('dompetkita_pro');
  if (typeof setPro === 'function') setPro(false);
  if (typeof toast === 'function') toast('Mode Pro dimatikan');
}

// Tampilkan pesan status di UI lisensi
function showLicenseMsg(text, ok) {
  var msg = document.getElementById('licenseMsg');
  if (!msg) return;
  msg.hidden = false;
  msg.textContent = text;
  msg.style.color = ok ? 'var(--accent, #4ade80)' : '#f87171';
}

// Pasang event ke tombol Verifikasi lisensi
function initLicenseUI() {
  var btn = document.getElementById('licenseBtn');
  var input = document.getElementById('licenseInput');
  var emailInput = document.getElementById('licenseEmail');
  if (!btn || !input) return;

  async function doVerify() {
    var key = input.value.trim();
    var email = emailInput ? emailInput.value.trim() : '';
    if (!email) { showLicenseMsg('Masukkan email kamu dulu ya, Sayang.', false); return; }
    // Validasi sederhana format email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showLicenseMsg('Format email belum benar. Contoh: nama@email.com', false); return; }
    if (!key) { showLicenseMsg('Masukkan kode lisensi dulu, Sayang.', false); return; }
    btn.disabled = true;
    btn.textContent = 'Memeriksa...';
    try {
      var ok = await verifyLicense(key, email);
      if (ok) {
        showLicenseMsg('✓ Lisensi valid — DompetKita Pro aktif!', true);
        input.value = '';
        if (emailInput) emailInput.value = '';
      } else if (!licenseReady) {
        showLicenseMsg('Server lisensi belum dikonfigurasi. Isi SUPABASE_URL & ANON_KEY di license.js dulu.', false);
      } else {
        showLicenseMsg('Kode tidak valid atau sudah pernah dipakai.', false);
      }
    } catch (e) {
      showLicenseMsg('Gagal memeriksa lisensi. Cek koneksi lalu coba lagi.', false);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Verifikasi';
    }
  }

  btn.addEventListener('click', doVerify);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); doVerify(); }
  });
  if (emailInput) emailInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); doVerify(); }
  });
}

// Ekspor ke window agar bisa dipakai dari HTML/inline script
if (typeof window !== 'undefined') {
  window.verifyLicense = verifyLicense;
  window.revokeLicense = revokeLicense;
  window.initLicense = initLicense;
  window.initLicenseUI = initLicenseUI;
  // Auto-init saat halaman muat (akan cek config)
  document.addEventListener('DOMContentLoaded', function () {
    initLicense();
    initLicenseUI();
  });
}
