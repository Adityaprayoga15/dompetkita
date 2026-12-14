/* DompetKita - Gerbang Pro (SIMULASI LOKAL, bukan lisensi asli)
   Catatan: flag ini cuma disimpan di localStorage perangkat.
   Siapa pun bisa mengubahnya lewat DevTools — jangan dipakai untuk pembayaran nyata. */
'use strict';

var PRO_KEY = 'dompetkita_pro';

function isPro() {
  try { return localStorage.getItem(PRO_KEY) === '1'; } catch (e) { return false; }
}

function setPro(on) {
  try {
    if (on) localStorage.setItem(PRO_KEY, '1');
    else localStorage.removeItem(PRO_KEY);
  } catch (e) {}
  proSyncUI();
  if (typeof BP_RenderBills === 'function') BP_RenderBills();
  if (typeof renderSettings === 'function') renderSettings();
  if (typeof render === 'function') render();
  if (typeof toast === 'function') toast(on ? 'DompetKita Pro aktif ✓' : 'Mode Pro dimatikan');
}

function proLockHTML(feature) {
  return '<div class="pro-lock">' +
    '<span class="pro-pill">🔒 PRO</span>' +
    '<p><strong>' + feature + '</strong> khusus pengguna DompetKita Pro.</p>' +
    '<button type="button" class="btn-small solid" data-pro-open="1">Lihat DompetKita Pro</button>' +
    '</div>';
}

function proOpenSettings() {
  var modal = document.getElementById('settingsModal');
  if (modal) modal.classList.add('show');
  if (typeof renderSettings === 'function') renderSettings();
}

function proSyncUI() {
  var pro = isPro();

  /* Kunci input Catat cepat */
  var input = document.getElementById('quickInput');
  var go = document.getElementById('quickGo');
  var note = document.getElementById('quickProNote');
  if (input) {
    input.disabled = !pro;
    input.placeholder = pro ? 'Contoh: kopi 20rb' : '🔒 Khusus DompetKita Pro';
  }
  if (go) go.disabled = !pro;
  if (note) note.hidden = pro;

  /* Status di panel Pengaturan */
  var state = document.getElementById('proState');
  var toggle = document.getElementById('proToggle');
  if (state) state.textContent = pro ? 'Status: Pro aktif ✓' : 'Status: Gratis';
  if (toggle) {
    var dev = false;
    try { dev = localStorage.getItem('dompetkita_dev') === '1'; } catch (e) {}
    toggle.hidden = !dev; /* tombol manual cuma untuk developer */
    toggle.textContent = pro ? 'Matikan Pro (dev)' : 'Aktifkan Pro (dev)';
    toggle.classList.toggle('solid', !pro);
    toggle.classList.toggle('danger', pro);
    var adminLink = document.getElementById('adminLink');
    if (adminLink) adminLink.hidden = !dev;
  }
}

function proInit() {
  proSyncUI();
  var toggle = document.getElementById('proToggle');
  if (toggle) toggle.addEventListener('click', function () { setPro(!isPro()); });

  document.addEventListener('click', function (e) {
    var open = e.target.closest('[data-pro-open]');
    if (open && typeof proOpenSettings === 'function') proOpenSettings();
  });
}

if (typeof window !== 'undefined') {
  window.isPro = isPro;
  window.setPro = setPro;
  window.proLockHTML = proLockHTML;
  window.proSyncUI = proSyncUI;
  window.proOpenSettings = proOpenSettings;
  document.addEventListener('DOMContentLoaded', proInit);
}
