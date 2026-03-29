/**
 * Sculpted Ledger - Shared UI helpers
 */

// ─── Sidebar HTML ──────────────────────────────────────────────────────────
function renderSidebar(activePage) {
  const pages = [
    { id: 'dashboard',    href: 'index.html',        icon: 'dashboard',              label: 'Dashboard' },
    { id: 'transactions', href: 'transactions.html',  icon: 'receipt_long',           label: 'Transaktionen' },
    { id: 'planning',     href: 'planning.html',      icon: 'event_repeat',           label: 'Planung' },
    { id: 'reports',      href: 'reports.html',       icon: 'bar_chart',              label: 'Berichte' },
    { id: 'settings',     href: 'settings.html',      icon: 'settings',               label: 'Einstellungen' },
  ];
  const items = pages.map(p => {
    const active = p.id === activePage;
    return active
      ? `<a class="flex items-center gap-3 bg-surface-container-low text-primary rounded-xl p-3 sculpted-recessed" href="${p.href}">
           <span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1">${p.icon}</span>
           <span class="font-semibold text-sm">${p.label}</span>
         </a>`
      : `<a class="flex items-center gap-3 text-on-surface-variant p-3 rounded-xl hover:text-primary hover:bg-surface-container-low transition-all" href="${p.href}">
           <span class="material-symbols-outlined">${p.icon}</span>
           <span class="font-medium text-sm">${p.label}</span>
         </a>`;
  }).join('');

  // Account switcher
  DB.init();
  const accounts = DB.getAccounts();
  const activeId  = DB.getActiveAccountId();
  const accOptions = accounts.map(a =>
    `<option value="${a.id}" ${a.id === activeId ? 'selected' : ''}>${a.name}</option>`
  ).join('');

  return `
<aside class="h-screen w-64 fixed left-0 top-0 p-6 bg-background flex flex-col z-50 border-r border-surface-container">
  <div class="text-xl font-black text-primary mb-6 font-headline tracking-tight flex items-center gap-2">
    <span class="material-symbols-outlined text-3xl" style="font-variation-settings:'FILL' 1">account_balance_wallet</span>
    Sculpted Ledger
  </div>

  <!-- Account Switcher -->
  <div class="mb-6 p-3 bg-surface-container-low rounded-xl sculpted-recessed">
    <label class="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant block mb-1">Konto</label>
    <select id="accountSwitcher" onchange="switchAccount(this.value)"
      class="w-full bg-transparent text-on-surface font-semibold text-sm border-none outline-none cursor-pointer">
      ${accOptions}
    </select>
  </div>

  <nav class="flex flex-col gap-1 flex-grow">${items}</nav>

  <div class="mt-4 pt-4 border-t border-surface-container flex flex-col gap-1">
    <a class="flex items-center gap-3 text-on-surface-variant p-3 rounded-xl hover:text-primary hover:bg-surface-container-low transition-all" href="settings.html#export">
      <span class="material-symbols-outlined text-sm">download</span>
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
  return new Date().toISOString().split('T')[0];
}

function monthStart(offset = 0) {
  const d = new Date();
  d.setMonth(d.getMonth() + offset, 1);
  return d.toISOString().split('T')[0];
}

function monthEnd(offset = 0) {
  const d = new Date();
  d.setMonth(d.getMonth() + 1 + offset, 0);
  return d.toISOString().split('T')[0];
}

// ─── Category badge ───────────────────────────────────────────────────────
function categoryBadge(categoryId) {
  const cats = DB.getCategories();
  const cat  = cats.find(c => c.id === categoryId);
  if (!cat) return '<span class="text-xs text-outline">-</span>';
  return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium" style="background:${cat.color}22;color:${cat.color}">
    <span class="material-symbols-outlined text-xs" style="font-size:12px">${cat.icon}</span>
    ${cat.name}
  </span>`;
}

// ─── Toast ────────────────────────────────────────────────────────────────
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `fixed bottom-6 right-6 z-[200] px-5 py-3 rounded-xl text-sm font-semibold shadow-xl transition-all
    ${type === 'success' ? 'bg-primary text-on-primary' : 'bg-error text-on-error'}`;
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
