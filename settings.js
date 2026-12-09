/* DompetKita - Pengaturan & Kategori */
'use strict';

function renderSettings() {
  renderWalletEdit();
  const renderCats = (type, elId) => {
    $(elId).innerHTML = CATEGORIES[type].map((cat, i) => `<div class="chip"><span>${esc(cat)}</span><span class="chip-del" role="button" tabindex="0" aria-label="Hapus ${esc(cat)}" data-type="${type}" data-i="${i}">✕</span></div>`).join('');
  };
  renderCats('expense', 'catExpenseEdit');
  renderCats('income', 'catIncomeEdit');
  $('catBudgetEdit').innerHTML = CATEGORIES.expense.filter(c => !SAVING_CATS.includes(c)).map((c, i) => `<div class="budget-edit"><label class="bud-label" for="cb${i}">${esc(c)}</label><input type="text" inputmode="numeric" id="cb${i}" data-cat="${esc(c)}" value="${catBudgets[c] ? catBudgets[c].toLocaleString('id-ID') : ''}" placeholder="Tanpa batas"></div>`).join('');
}

function removeCat(type, idx) {
  if (CATEGORIES[type].length <= 1) return toast('Minimal harus ada 1 kategori');
  if (type === 'expense') { delete catBudgets[CATEGORIES[type][idx]]; save(KEYS.catBud, catBudgets); }
  CATEGORIES[type].splice(idx, 1);
  saveCats();
}

function addCat(type, inputId) {
  const val = $(inputId).value.trim();
  if (!val) return;
  if (CATEGORIES[type].some(c => c.toLowerCase() === val.toLowerCase())) return toast('Kategori sudah ada');
  CATEGORIES[type].push(val);
  $(inputId).value = '';
  saveCats();
}

function saveCats() {
  save(KEYS.cats, CATEGORIES);
  const cur = $('txCategory').value;
  setType(txType);
  if (CATEGORIES[txType].includes(cur)) $('txCategory').value = cur;
  renderSettings();
  render();
}

['catExpenseEdit', 'catIncomeEdit'].forEach(id => $(id).addEventListener('click', e => {
  const b = e.target.closest('.chip-del');
  if (b) removeCat(b.dataset.type, Number(b.dataset.i));
}));

/* Modal */
const modal = $('settingsModal');
const closeModal = () => modal.classList.remove('show');
$('settingsBtn').addEventListener('click', () => { renderSettings(); modal.classList.add('show'); });
$('closeSettings').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
$('addCatExpense').addEventListener('click', () => addCat('expense', 'newCatExpense'));
$('addCatIncome').addEventListener('click', () => addCat('income', 'newCatIncome'));

/* Anggaran per kategori */
$('catBudgetEdit').addEventListener('input', e => { if (e.target.dataset.cat !== undefined) formatInput(e.target); });
$('saveCatBudgets').addEventListener('click', () => {
  const o = {};
  document.querySelectorAll('#catBudgetEdit [data-cat]').forEach(el => { const v = Number(digits(el.value)); if (v > 0) o[el.dataset.cat] = Math.min(v, MAX_AMOUNT); });
  catBudgets = o; save(KEYS.catBud, catBudgets); render(); toast('Anggaran disimpan');
});
