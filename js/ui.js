/**
 * Sculpted Ledger - Shared UI helpers
 */

// ─── Helpers ──────────────────────────────────────────────────────────────
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Theme color from css/theme.css as CSS color string, e.g. themeColor('accent', .3)
function themeColor(name, alpha = 1) {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--c-' + name).trim();
  return `rgb(${v} / ${alpha})`;
}

if (window.Chart) {
  Chart.defaults.color = themeColor('ink-2');
  Chart.defaults.borderColor = themeColor('line', .15);
  Chart.defaults.font.family = '-apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", Inter, sans-serif';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
}

const NAV_PAGES = [
  { id: 'dashboard',    href: 'index.html',        icon: 'space_dashboard',   label: 'Übersicht',     short: 'Start' },
  { id: 'transactions', href: 'transactions.html', icon: 'receipt_long',      label: 'Buchungen',     short: 'Buchungen' },
  { id: 'wealth',       href: 'vermoegen.html',    icon: 'monitoring',        label: 'Vermögen',      short: 'Vermögen' },
  { id: 'planning',     href: 'planning.html',     icon: 'event_repeat',      label: 'Planung',       short: 'Planung' },
  { id: 'reports',      href: 'reports.html',      icon: 'bar_chart',         label: 'Berichte',      short: 'Berichte' },
  { id: 'settings',     href: 'settings.html',     icon: 'tune',              label: 'Einstellungen', short: 'Mehr' },
];

// ─── Sidebar / Navigation ─────────────────────────────────────────────────
function renderSidebar(activePage) {
  DB.init();
  const activeId = DB.getActiveAccountId();
  const accOptions = DB.getAccounts().map(a =>
    `<option value="${a.id}" ${a.id === activeId ? 'selected' : ''}>${esc(a.name)}</option>`
  ).join('');
  const fill = `style="font-variation-settings:'FILL' 1"`;

  const items = NAV_PAGES.map(p => p.id === activePage
    ? `<a class="flex items-center gap-3 rounded-2xl px-3 py-2.5 bg-primary/15 text-primary" href="${p.href}">
         <span class="material-symbols-outlined" ${fill}>${p.icon}</span><span class="font-semibold text-sm">${p.label}</span></a>`
    : `<a class="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors" href="${p.href}">
         <span class="material-symbols-outlined">${p.icon}</span><span class="font-medium text-sm">${p.label}</span></a>`
  ).join('');

  const tabs = NAV_PAGES.map(p => {
    const active = p.id === activePage;
    return `<a href="${p.href}" class="flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-2xl ${active ? 'text-primary bg-primary/15' : 'text-on-surface-variant'}">
      <span class="material-symbols-outlined text-[22px]" ${active ? fill : ''}>${p.icon}</span>
      <span class="text-[9.5px] font-semibold tracking-tight">${p.short}</span></a>`;
  }).join('');

  const logo = `<img src="icon.svg" alt="" class="w-9 h-9 rounded-[11px] shadow-lg"/>`;

  return `
<header class="md:hidden fixed top-0 inset-x-0 z-50 glass !border-x-0 !border-t-0 !rounded-none" style="padding-top:env(safe-area-inset-top)">
  <div class="flex items-center gap-3 px-4 h-14">
    ${logo}
    <select onchange="switchAccount(this.value)" aria-label="Konto"
      class="flex-grow min-w-0 bg-surface-container sculpted-recessed rounded-xl border-none text-sm font-semibold py-1.5">
      ${accOptions}
    </select>
  </div>
</header>
<nav class="md:hidden fixed inset-x-3 z-50 glass rounded-[26px] flex gap-0.5 p-1.5" style="bottom:calc(env(safe-area-inset-bottom) + 10px)">${tabs}</nav>
<aside class="hidden md:flex fixed left-4 top-4 bottom-4 w-60 z-50 glass rounded-[28px] p-5 flex-col">
  <div class="flex items-center gap-3 mb-6 px-1">
    ${logo}
    <div class="leading-tight">
      <div class="font-headline font-bold text-[15px] text-on-surface">Sculpted Ledger</div>
      <div class="text-[11px] text-on-surface-variant">Finanzen & Vermögen</div>
    </div>
  </div>

  <div class="mb-5 px-3 py-2.5 bg-surface-container-low rounded-2xl sculpted-recessed">
    <label class="text-[10px] font-semibold uppercase tracking-widest text-on-surface-variant block">Konto</label>
    <select id="accountSwitcher" onchange="switchAccount(this.value)"
      class="w-full bg-transparent text-on-surface font-semibold text-sm border-none p-0 pr-6 focus:ring-0 cursor-pointer">
      ${accOptions}
    </select>
  </div>

  <nav class="flex flex-col gap-1 flex-grow">${items}</nav>

  <div class="mt-4 pt-4 border-t border-outline/20 flex flex-col gap-1">
    <div id="syncSlot">${typeof SYNC !== 'undefined' ? SYNC.slotHTML() : ''}</div>
    <a class="flex items-center gap-3 text-on-surface-variant px-3 py-2.5 rounded-2xl hover:text-on-surface hover:bg-surface-container transition-colors" href="settings.html#export">
      <span class="material-symbols-outlined text-[20px]">download</span>
      <span class="font-medium text-sm">Export / Import</span>
    </a>
  </div>
</aside>`;
}

function switchAccount(id) {
  DB.setActiveAccount(id);
  location.reload();
}

// ─── Formatting Helpers ───────────────────────────────────────────────────
function fmt(amount, currency = 'EUR') {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(amount);
}

function fmtDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}.${m}.${y}`;
}

function today() {
  return ymd(new Date());
}

function monthStart(offset = 0) {
  const d = new Date();
  d.setMonth(d.getMonth() + offset, 1);
  return ymd(d);
}

function monthEnd(offset = 0) {
  const d = new Date();
  d.setMonth(d.getMonth() + 1 + offset, 0);
  return ymd(d);
}

// ─── Category badge ───────────────────────────────────────────────────────
function categoryBadge(categoryId) {
  const cats = DB.getCategories();
  const cat  = cats.find(c => c.id === categoryId);
  if (!cat) return '<span class="text-xs text-outline">-</span>';
  return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium" style="background:${cat.color}26;color:color-mix(in srgb, ${cat.color} 65%, rgb(var(--c-ink)))">
    <span class="material-symbols-outlined text-xs" style="font-size:12px">${cat.icon}</span>
    ${esc(cat.name)}
  </span>`;
}

// ─── Toast ────────────────────────────────────────────────────────────────
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `fixed left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-6 z-[200] px-5 py-3 rounded-2xl text-sm font-semibold shadow-xl glass
    ${type === 'success' ? 'text-on-surface' : 'text-error'}`;
  el.style.bottom = 'calc(env(safe-area-inset-bottom) + 96px)';
  if (matchMedia('(min-width: 768px)').matches) el.style.bottom = '24px';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

// ─── Modal helpers ────────────────────────────────────────────────────────
function showModal(id)  { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// Close modal on backdrop click
document.addEventListener('click', e => {
  if (e.target.dataset.modalBackdrop) closeModal(e.target.id);
});

// ─── Amount / badge helpers (transfers are +/- depending on the account) ──
function amountHTML(delta, cls = 'font-semibold') {
  const pos = delta >= 0;
  return `<span class="${cls} tabular-nums ${pos ? 'text-pos' : 'text-on-surface'}">${pos ? '+' : '−'}${fmt(Math.abs(delta))}</span>`;
}

function txBadge(tx, accountId) {
  if (tx.type !== 'transfer') return categoryBadge(tx.categoryId);
  const outgoing = tx.accountId === accountId;
  const other = DB.getAccount(outgoing ? tx.toAccountId : tx.accountId);
  return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/15 text-primary">
    <span class="material-symbols-outlined" style="font-size:12px">${outgoing ? 'north_east' : 'south_west'}</span>
    ${outgoing ? 'an' : 'von'} ${esc(other ? other.name : '?')}</span>`;
}

function txIcon(tx) {
  if (tx.type === 'transfer') return { icon: 'swap_horiz', color: 'rgb(var(--c-accent))' };
  const cat = DB.getCategories().find(c => c.id === tx.categoryId);
  return cat ? { icon: cat.icon, color: cat.color } : { icon: 'more_horiz', color: 'rgb(var(--c-line))' };
}

// ─── Shared transaction dialog ────────────────────────────────────────────
const TX_TYPES = { expense: 'Ausgabe', income: 'Einnahme', transfer: 'Umbuchung' };
let txModalSaved = null;

function ensureTxModal() {
  if (document.getElementById('txModal')) return;
  const field = 'w-full bg-surface-container-low sculpted-recessed border-none rounded-xl px-4 py-2.5 text-sm';
  document.body.insertAdjacentHTML('beforeend', `
<div id="txModal" class="hidden fixed inset-0 bg-black/40 z-[100] flex items-end md:items-center justify-center md:p-4" data-modal-backdrop>
  <div class="glass rounded-t-[28px] md:rounded-[28px] w-full max-w-md p-6 max-h-[92vh] overflow-y-auto" style="padding-bottom:calc(env(safe-area-inset-bottom) + 24px)" onclick="event.stopPropagation()">
    <div class="flex justify-between items-center mb-5">
      <h3 class="font-headline font-bold text-lg" id="txModalTitle">Neue Buchung</h3>
      <button type="button" onclick="closeModal('txModal')" class="w-9 h-9 rounded-full bg-surface-container grid place-items-center text-on-surface-variant">
        <span class="material-symbols-outlined text-[20px]">close</span></button>
    </div>
    <form id="txForm" class="flex flex-col gap-4">
      <input type="hidden" id="txId"/>
      <div class="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-surface-container-low sculpted-recessed" id="txTypeSeg">
        ${Object.entries(TX_TYPES).map(([k, l]) => `<button type="button" data-type="${k}" onclick="setTxType('${k}')" class="py-2 rounded-xl text-sm font-semibold transition-all">${l}</button>`).join('')}
      </div>
      <input type="hidden" id="txType" value="expense"/>
      <div class="text-center">
        <input id="txAmount" type="number" inputmode="decimal" step="0.01" min="0.01" required placeholder="0,00"
          class="w-full bg-transparent border-none text-center font-headline font-bold text-4xl focus:ring-0 p-0"/>
        <div class="text-xs text-on-surface-variant mt-1">Betrag in €</div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div id="txFromWrap" class="hidden">
          <label class="text-xs font-semibold text-on-surface-variant block mb-1">Von Konto</label>
          <select id="txFrom" class="${field}"></select>
        </div>
        <div id="txToWrap" class="hidden">
          <label class="text-xs font-semibold text-on-surface-variant block mb-1">Auf Konto</label>
          <select id="txTo" onchange="fillTxPositions()" class="${field}"></select>
        </div>
        <div id="txPosWrap" class="hidden col-span-2">
          <label class="text-xs font-semibold text-on-surface-variant block mb-1">Position (Kauf)</label>
          <select id="txPos" class="${field}"></select>
        </div>
        <div id="txCatWrap" class="col-span-2 md:col-span-1">
          <label class="text-xs font-semibold text-on-surface-variant block mb-1">Kategorie</label>
          <select id="txCategory" class="${field}"></select>
        </div>
        <div class="col-span-2 md:col-span-1" id="txDateWrap">
          <label class="text-xs font-semibold text-on-surface-variant block mb-1">Datum</label>
          <input id="txDate" type="date" required class="${field}"/>
        </div>
      </div>
      <div>
        <label class="text-xs font-semibold text-on-surface-variant block mb-1">Beschreibung</label>
        <input id="txDesc" type="text" placeholder="Wofür?" class="${field}"/>
      </div>
      <div class="flex gap-3 pt-1">
        <button type="button" id="txDeleteBtn" onclick="deleteTxFromModal()"
          class="hidden w-12 rounded-xl bg-surface-container text-error grid place-items-center"><span class="material-symbols-outlined">delete</span></button>
        <button type="submit" class="flex-1 py-3 rounded-xl text-sm font-semibold bg-primary text-on-primary hover:bg-primary-dim transition-colors">Speichern</button>
      </div>
    </form>
  </div>
</div>`);
  document.getElementById('txForm').addEventListener('submit', submitTxModal);
}

function setTxType(type) {
  document.getElementById('txType').value = type;
  document.querySelectorAll('#txTypeSeg button').forEach(b => {
    const on = b.dataset.type === type;
    b.className = `py-2 rounded-xl text-sm font-semibold transition-all ${on ? 'bg-primary text-on-primary shadow' : 'text-on-surface-variant'}`;
  });
  const transfer = type === 'transfer';
  ['txFromWrap', 'txToWrap'].forEach(id => document.getElementById(id).classList.toggle('hidden', !transfer));
  document.getElementById('txCatWrap').classList.toggle('hidden', transfer);
  if (!transfer) {
    document.getElementById('txCategory').innerHTML = DB.getCategories().filter(c => c.type === type)
      .map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  }
  fillTxPositions();
}

function fillTxPositions() {
  const to = DB.getAccount(document.getElementById('txTo').value);
  const show = document.getElementById('txType').value === 'transfer' && to && to.type === 'investment' && (to.positions || []).length;
  document.getElementById('txPosWrap').classList.toggle('hidden', !show);
  document.getElementById('txPos').innerHTML = show
    ? '<option value="">Nur Guthaben (kein Kauf)</option>' + to.positions.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')
    : '';
}

function openTxModal(tx, opts = {}) {
  ensureTxModal();
  txModalSaved = opts.onSaved || null;
  const active = DB.getActiveAccountId();
  const accOpts = DB.getAccounts().map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
  document.getElementById('txFrom').innerHTML = accOpts;
  document.getElementById('txTo').innerHTML = accOpts;
  document.getElementById('txModalTitle').textContent = tx && tx.id ? 'Buchung bearbeiten' : 'Neue Buchung';
  document.getElementById('txId').value = tx && tx.id ? tx.id : '';
  document.getElementById('txDate').value = (tx && tx.date) || today();
  document.getElementById('txAmount').value = tx && tx.amount ? tx.amount : '';
  document.getElementById('txDesc').value = (tx && tx.description) || '';
  document.getElementById('txDeleteBtn').classList.toggle('hidden', !(tx && tx.id));
  const from = (tx && tx.accountId) || opts.from || active;
  const others = DB.getAccounts().filter(a => a.id !== from);
  document.getElementById('txFrom').value = from;
  document.getElementById('txTo').value = (tx && tx.toAccountId) || opts.to || (others[0] && others[0].id) || from;
  setTxType((tx && tx.type) || opts.type || 'expense');
  if (tx && tx.categoryId) document.getElementById('txCategory').value = tx.categoryId;
  if (tx && tx.positionId) document.getElementById('txPos').value = tx.positionId;
  showModal('txModal');
  setTimeout(() => document.getElementById('txAmount').focus(), 50);
}

function editTx(id, onSaved) {
  const tx = DB.getTransactions().find(t => t.id === id);
  if (tx) openTxModal(tx, { onSaved });
}

function submitTxModal(e) {
  e.preventDefault();
  const type = document.getElementById('txType').value;
  const id = document.getElementById('txId').value;
  const old = id ? DB.getTransactions().find(t => t.id === id) : null;
  const tx = {
    ...(old || {}),
    id: id || undefined,
    type,
    date: document.getElementById('txDate').value,
    amount: parseFloat(document.getElementById('txAmount').value),
    description: document.getElementById('txDesc').value,
  };
  if (type === 'transfer') {
    tx.accountId = document.getElementById('txFrom').value;
    tx.toAccountId = document.getElementById('txTo').value;
    if (tx.accountId === tx.toAccountId) { toast('Bitte zwei verschiedene Konten wählen.', 'error'); return; }
    tx.positionId = document.getElementById('txPos').value || undefined;
    delete tx.categoryId;
    if (!old || old.amount !== tx.amount || old.positionId !== tx.positionId) { delete tx.price; delete tx.shares; }
  } else {
    tx.accountId = old && old.type !== 'transfer' ? old.accountId : DB.getActiveAccountId();
    tx.categoryId = document.getElementById('txCategory').value;
    delete tx.toAccountId; delete tx.positionId; delete tx.price; delete tx.shares;
  }
  DB.saveTransaction(tx);
  closeModal('txModal');
  toast('Gespeichert');
  if (txModalSaved) txModalSaved();
}

function deleteTxFromModal() {
  const id = document.getElementById('txId').value;
  if (!id || !confirm('Buchung löschen?')) return;
  DB.deleteTransaction(id);
  closeModal('txModal');
  toast('Gelöscht');
  if (txModalSaved) txModalSaved();
}

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
}

// Mini line chart as inline SVG
function sparkline(values, color = 'rgb(var(--c-accent))', w = 120, h = 36) {
  if (!values.length) return '';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - 3 - ((v - min) / span) * (h - 6)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" class="w-full h-9" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// ─── Shared account dialog (fields depend on account type) ────────────────
let accModalSaved = null;
const FIELD = 'w-full bg-surface-container-low sculpted-recessed border-none rounded-xl px-4 py-2.5 text-sm';

function fieldHTML(id, label, type = 'number', extra = '', wrap = '') {
  return `<div class="${wrap}"><label class="text-xs font-semibold text-on-surface-variant block mb-1" for="${id}">${label}</label>
    <input id="${id}" type="${type}" ${type === 'number' ? 'step="0.01"' : ''} ${extra} class="${FIELD}"/></div>`;
}

function ensureAccModal() {
  if (document.getElementById('accModal')) return;
  document.body.insertAdjacentHTML('beforeend', `
<div id="accModal" class="hidden fixed inset-0 bg-black/40 z-[100] flex items-end md:items-center justify-center md:p-4" data-modal-backdrop>
  <div class="glass rounded-t-[28px] md:rounded-[28px] w-full max-w-lg p-6 max-h-[92vh] overflow-y-auto" style="padding-bottom:calc(env(safe-area-inset-bottom) + 24px)" onclick="event.stopPropagation()">
    <div class="flex justify-between items-center mb-5">
      <h3 class="font-headline font-bold text-lg" id="accModalTitle">Neues Konto</h3>
      <button type="button" onclick="closeModal('accModal')" class="w-9 h-9 rounded-full bg-surface-container grid place-items-center text-on-surface-variant">
        <span class="material-symbols-outlined text-[20px]">close</span></button>
    </div>
    <form id="accForm" class="grid grid-cols-2 gap-3">
      <input type="hidden" id="accId"/>
      <div class="col-span-2"><label class="text-xs font-semibold text-on-surface-variant block mb-1">Art</label>
        <select id="accType" onchange="updateAccFields()" class="${FIELD}">
          ${Object.entries(ACCOUNT_TYPES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}
        </select></div>
      ${fieldHTML('accName', 'Name', 'text', 'required placeholder="z. B. Girokonto"')}
      ${fieldHTML('accBank', 'Bank / Anbieter', 'text', 'placeholder="z. B. Sparkasse"')}
      <div data-for="checking savings cash credit investment p2p" class="col-span-2 grid grid-cols-2 gap-3">
        ${fieldHTML('accBalance', 'Anfangssaldo (€)', 'number', 'value="0"')}
        <div><label class="text-xs font-semibold text-on-surface-variant block mb-1">Währung</label>
          <select id="accCurrency" class="${FIELD}"><option>EUR</option><option>USD</option><option>CHF</option><option>GBP</option></select></div>
      </div>
      <div data-for="p2p" class="col-span-2 grid grid-cols-2 gap-3">
        ${fieldHTML('accRateP2P', 'Zinssatz p. a. (%)', 'number', 'placeholder="z. B. 6"')}
        ${fieldHTML('accStartP2P', 'Saldo gilt ab', 'date')}
        <p class="col-span-2 text-xs text-on-surface-variant">Bondora Go &amp; Grow verzinst täglich. Den aktuellen Zinssatz findest du in der Bondora-App. Den Stand kannst du jederzeit auf der Vermögen-Seite abgleichen.</p>
      </div>
      <div data-for="investment" class="col-span-2">
        ${fieldHTML('accReturn', 'Erwartete Rendite p. a. für die Prognose (%)', 'number', 'placeholder="z. B. 7"')}
      </div>
      <div data-for="property" class="col-span-2">
        ${fieldHTML('accValue', 'Aktueller Wert (€)', 'number')}
      </div>
      <div data-for="loan" class="col-span-2 grid grid-cols-2 gap-3">
        ${fieldHTML('accPrincipal', 'Darlehensbetrag (€)', 'number')}
        ${fieldHTML('accRateLoan', 'Sollzins p. a. (%)', 'number', 'placeholder="z. B. 3,5"')}
        ${fieldHTML('accStartLoan', 'Auszahlung am', 'date')}
        ${fieldHTML('accFixedUntil', 'Zinsbindung bis', 'date')}
        <div class="col-span-2 pt-2 text-xs font-semibold uppercase tracking-widest text-on-surface-variant">Monatliche Rate</div>
        ${fieldHTML('accPayment', 'Rate (€)', 'number')}
        ${fieldHTML('accPayDay', 'Abbuchung am (Tag)', 'number', 'min="1" max="31" step="1" value="1"')}
        <div class="col-span-2"><label class="text-xs font-semibold text-on-surface-variant block mb-1">Abbuchung von</label>
          <select id="accPayFrom" class="${FIELD}"></select></div>
        ${fieldHTML('accPayStart', 'Erste Rate am', 'date', '', 'col-span-2')}
      </div>
      <div class="col-span-2 flex gap-3 pt-2">
        <button type="button" id="accDeleteBtn" onclick="deleteAccFromModal()" class="hidden w-12 rounded-xl bg-surface-container text-error grid place-items-center">
          <span class="material-symbols-outlined">delete</span></button>
        <button type="submit" class="flex-1 py-3 rounded-xl text-sm font-semibold bg-primary text-on-primary hover:bg-primary-dim">Speichern</button>
      </div>
    </form>
  </div>
</div>`);
  document.getElementById('accForm').addEventListener('submit', submitAccModal);
}

function updateAccFields() {
  const type = document.getElementById('accType').value;
  document.querySelectorAll('#accForm [data-for]').forEach(el => el.classList.toggle('hidden', !el.dataset.for.split(' ').includes(type)));
}

const val = id => document.getElementById(id).value;
const setVal = (id, v) => { document.getElementById(id).value = v ?? ''; };

function openAccountModal(acc, opts = {}) {
  ensureAccModal();
  accModalSaved = opts.onSaved || null;
  const rule = acc && acc.paymentRuleId ? DB.getRecurringRules().find(r => r.id === acc.paymentRuleId) : null;
  document.getElementById('accModalTitle').textContent = acc ? 'Konto bearbeiten' : 'Neues Konto';
  document.getElementById('accPayFrom').innerHTML = DB.getAccounts().filter(a => !['loan', 'property'].includes(a.type))
    .map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
  setVal('accId', acc ? acc.id : '');
  setVal('accType', acc ? acc.type : (opts.type || 'checking'));
  setVal('accName', acc ? acc.name : '');
  setVal('accBank', acc ? acc.bank : '');
  setVal('accBalance', acc ? acc.initialBalance || 0 : 0);
  setVal('accCurrency', acc ? acc.currency || 'EUR' : 'EUR');
  setVal('accRateP2P', acc && acc.type === 'p2p' ? acc.interestRate : '');
  setVal('accStartP2P', acc && acc.type === 'p2p' ? acc.startDate : today());
  setVal('accReturn', acc && acc.type === 'investment' ? acc.expectedReturn ?? 6 : 6);
  setVal('accValue', acc && acc.type === 'property' ? acc.initialBalance : '');
  setVal('accPrincipal', acc ? acc.principal : '');
  setVal('accRateLoan', acc && acc.type === 'loan' ? acc.interestRate : '');
  setVal('accStartLoan', acc && acc.type === 'loan' ? acc.startDate : today());
  setVal('accFixedUntil', acc ? acc.fixedUntil : '');
  setVal('accPayment', rule ? rule.amount : '');
  setVal('accPayDay', rule ? rule.dayOfMonth : 1);
  if (rule) setVal('accPayFrom', rule.accountId);
  setVal('accPayStart', rule ? rule.startDate : '');
  document.getElementById('accType').disabled = !!acc;
  document.getElementById('accDeleteBtn').classList.toggle('hidden', !acc || DB.getAccounts().length < 2);
  updateAccFields();
  showModal('accModal');
}

function submitAccModal(e) {
  e.preventDefault();
  const id = val('accId');
  const type = val('accType');
  const num = x => parseFloat(String(val(x)).replace(',', '.')) || 0;
  const acc = { id: id || undefined, type, name: val('accName'), bank: val('accBank'), currency: val('accCurrency') };
  if (!id) acc.createdAt = new Date().toISOString();
  if (['checking', 'savings', 'cash', 'credit', 'investment', 'p2p'].includes(type)) acc.initialBalance = num('accBalance');
  if (type === 'p2p') Object.assign(acc, { interestRate: num('accRateP2P'), startDate: val('accStartP2P') || today() });
  if (type === 'investment') acc.expectedReturn = num('accReturn');
  if (type === 'property') Object.assign(acc, { initialBalance: num('accValue'), snapshots: [] });
  if (type === 'loan') Object.assign(acc, { principal: num('accPrincipal'), interestRate: num('accRateLoan'), startDate: val('accStartLoan') || today(), fixedUntil: val('accFixedUntil') });
  const saved = DB.saveAccount(acc);

  if (type === 'loan') {
    const existing = DB.getAccount(saved.id);
    const payment = num('accPayment');
    if (payment > 0 && val('accPayFrom')) {
      const startDefault = (() => { const d = parseYMD(acc.startDate); return ymd(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(31, parseInt(val('accPayDay')) || 1))); })();
      const rule = DB.saveRecurringRule({
        id: existing.paymentRuleId || undefined,
        accountId: val('accPayFrom'), toAccountId: saved.id, type: 'transfer',
        description: `Rate ${acc.name}`, amount: payment, frequency: 'monthly',
        dayOfMonth: parseInt(val('accPayDay')) || 1, startDate: val('accPayStart') || startDefault, active: true,
      });
      DB.saveAccount({ id: saved.id, paymentRuleId: rule.id });
    }
  }
  closeModal('accModal');
  toast('Gespeichert');
  if (accModalSaved) accModalSaved(saved);
}

function deleteAccFromModal() {
  const id = val('accId');
  if (!id || !confirm('Konto löschen? Umbuchungen bleiben bei den anderen Konten als Ein-/Ausgabe erhalten.')) return;
  DB.deleteAccount(id);
  closeModal('accModal');
  toast('Konto gelöscht');
  if (accModalSaved) accModalSaved(null);
}
