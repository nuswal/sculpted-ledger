/**
 * Sculpted Ledger - Data Layer
 * All data stored in localStorage as JSON
 */

// Dates are 'YYYY-MM-DD' strings in local time (toISOString would shift them to UTC)
function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function parseYMD(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(s, n) {
  const d = parseYMD(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

const DB = (() => {
  const STORAGE_KEY = 'sculpted_ledger_v1';

  const DEFAULT_CATEGORIES = [
    { id: 'cat_wohnen',      type: 'expense', name: 'Wohnen',        icon: 'home',             color: '#9c3e00' },
    { id: 'cat_lebensmittel',type: 'expense', name: 'Lebensmittel',  icon: 'shopping_cart',    color: '#b41b00' },
    { id: 'cat_transport',   type: 'expense', name: 'Transport',     icon: 'commute',          color: '#565d5f' },
    { id: 'cat_unterhalt',   type: 'expense', name: 'Unterhaltung',  icon: 'movie_filter',     color: '#893600' },
    { id: 'cat_gesundheit',  type: 'expense', name: 'Gesundheit',    icon: 'health_and_safety',color: '#9f0519' },
    { id: 'cat_versicherung',type: 'expense', name: 'Versicherung',  icon: 'shield',           color: '#1565c0' },
    { id: 'cat_kleidung',    type: 'expense', name: 'Kleidung',      icon: 'checkroom',        color: '#6a1b9a' },
    { id: 'cat_sport',       type: 'expense', name: 'Sport & Fitness',icon: 'fitness_center',  color: '#00695c' },
    { id: 'cat_bildung',     type: 'expense', name: 'Bildung',       icon: 'school',           color: '#e65100' },
    { id: 'cat_sonstiges_e', type: 'expense', name: 'Sonstiges',     icon: 'more_horiz',       color: '#72777e' },
    { id: 'cat_gehalt',      type: 'income',  name: 'Gehalt',        icon: 'payments',         color: '#2e7d32' },
    { id: 'cat_freelance',   type: 'income',  name: 'Freelance',     icon: 'work',             color: '#1565c0' },
    { id: 'cat_zinsen',      type: 'income',  name: 'Zinsen',        icon: 'account_balance',  color: '#f57f17' },
    { id: 'cat_miete_e',     type: 'income',  name: 'Mieteinnahmen', icon: 'house',            color: '#4a148c' },
    { id: 'cat_sonstiges_i', type: 'income',  name: 'Sonstiges',     icon: 'more_horiz',       color: '#72777e' },
  ];

  function getData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveData(data) {
    data._savedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event('ledger-saved'));
  }

  function uid() {
    return '_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  // ─── Init ──────────────────────────────────────────────────────────────────
  function init() {
    let data = getData();
    if (!data) {
      const accId = 'acc' + uid();
      data = {
        activeAccountId: accId,
        accounts: [{
          id: accId, name: 'Girokonto', type: 'checking',
          initialBalance: 0, currency: 'EUR', createdAt: new Date().toISOString()
        }],
        transactions: [],
        recurringRules: [],
        categories: DEFAULT_CATEGORIES
      };
      // _savedAt 0: fresh defaults must never win against a synced file
      data._savedAt = 0;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
    // Booking keeps _savedAt: IDs are deterministic, so every device books identically
    if (bookDueRecurring(data)) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return data;
  }

  // ─── Accounts ──────────────────────────────────────────────────────────────
  function getAccounts() { return getData().accounts || []; }

  function getActiveAccountId() {
    const data = getData();
    return data.activeAccountId || (data.accounts[0] && data.accounts[0].id);
  }

  function setActiveAccount(id) {
    const data = getData();
    data.activeAccountId = id;
    saveData(data);
  }

  function saveAccount(acc) {
    const data = getData();
    if (!acc.id) acc.id = 'acc' + uid();
    const idx = data.accounts.findIndex(a => a.id === acc.id);
    if (idx >= 0) data.accounts[idx] = acc;
    else data.accounts.push(acc);
    saveData(data);
    return acc;
  }

  function deleteAccount(id) {
    const data = getData();
    data.accounts = data.accounts.filter(a => a.id !== id);
    data.transactions = data.transactions.filter(t => t.accountId !== id);
    data.recurringRules = data.recurringRules.filter(r => r.accountId !== id);
    if (data.activeAccountId === id) {
      data.activeAccountId = data.accounts[0] ? data.accounts[0].id : null;
    }
    saveData(data);
  }

  // ─── Categories ───────────────────────────────────────────────────────────
  function getCategories() { return getData().categories || []; }

  function saveCategory(cat) {
    const data = getData();
    if (!cat.id) cat.id = 'cat' + uid();
    const idx = data.categories.findIndex(c => c.id === cat.id);
    if (idx >= 0) data.categories[idx] = cat;
    else data.categories.push(cat);
    saveData(data);
    return cat;
  }

  function deleteCategory(id) {
    const data = getData();
    data.categories = data.categories.filter(c => c.id !== id);
    saveData(data);
  }

  // ─── Transactions ─────────────────────────────────────────────────────────
  function getTransactions(accountId) {
    const data = getData();
    let txs = data.transactions || [];
    if (accountId) txs = txs.filter(t => t.accountId === accountId);
    return txs.sort((a, b) => a.date.localeCompare(b.date));
  }

  function saveTransaction(tx) {
    const data = getData();
    if (!tx.id) tx.id = 'tx' + uid();
    if (!tx.createdAt) tx.createdAt = new Date().toISOString();
    const idx = data.transactions.findIndex(t => t.id === tx.id);
    if (idx >= 0) data.transactions[idx] = tx;
    else data.transactions.push(tx);
    saveData(data);
    return tx;
  }

  function deleteTransaction(id) {
    const data = getData();
    data.transactions = data.transactions.filter(t => t.id !== id);
    saveData(data);
  }

  // ─── Recurring Rules ──────────────────────────────────────────────────────
  function getRecurringRules(accountId) {
    const data = getData();
    let rules = data.recurringRules || [];
    if (accountId) rules = rules.filter(r => r.accountId === accountId);
    return rules;
  }

  function saveRecurringRule(rule) {
    const data = getData();
    if (!rule.id) rule.id = 'rule' + uid();
    const idx = data.recurringRules.findIndex(r => r.id === rule.id);
    if (idx >= 0) {
      if (rule.bookedUntil === undefined) rule.bookedUntil = data.recurringRules[idx].bookedUntil;
      data.recurringRules[idx] = rule;
    } else data.recurringRules.push(rule);
    bookDueRecurring(data);
    saveData(data);
    return rule;
  }

  function deleteRecurringRule(id) {
    const data = getData();
    data.recurringRules = data.recurringRules.filter(r => r.id !== id);
    saveData(data);
  }

  // ─── Projected Transactions from Rules ───────────────────────────────────
  function ruleOccurrences(rule, fromDate, toDate) {
    const out = [];
    const start = rule.startDate;
    if (!start) return out;
    const cutoff = rule.endDate && rule.endDate < toDate ? rule.endDate : toDate;
    const lo = fromDate > start ? fromDate : start;
    const s = parseYMD(start);

    if (rule.frequency === 'monthly' || rule.frequency === 'yearly') {
      const step = rule.frequency === 'monthly' ? 1 : 12;
      const day = parseInt(rule.dayOfMonth) || s.getDate();
      for (let k = 0; k < 1500; k++) {
        const m = s.getMonth() + k * step;
        const lastDay = new Date(s.getFullYear(), m + 1, 0).getDate();
        // Clamp each period separately so a rule on the 31st stays on month end
        const d = ymd(new Date(s.getFullYear(), m, Math.min(day, lastDay)));
        if (d > cutoff) break;
        if (d >= lo) out.push(d);
      }
    } else if (rule.frequency === 'weekly' || rule.frequency === 'biweekly') {
      const step = rule.frequency === 'weekly' ? 7 : 14;
      for (let d = start, k = 0; d <= cutoff && k < 6000; d = addDays(d, step), k++) {
        if (d >= lo) out.push(d);
      }
    } else if (start >= lo && start <= cutoff) {
      out.push(start);
    }
    return out;
  }

  // Future (not yet booked) occurrences of a rule
  function generateProjected(rule, fromDate, toDate) {
    const after = rule.bookedUntil ? addDays(rule.bookedUntil, 1) : fromDate;
    return ruleOccurrences(rule, fromDate > after ? fromDate : after, toDate).map(date => ({
      id: `proj_${rule.id}_${date}`,
      accountId: rule.accountId,
      date,
      amount: rule.amount,
      type: rule.type,
      categoryId: rule.categoryId,
      description: rule.description,
      isPlanned: true,
      recurringRuleId: rule.id
    }));
  }

  // Turns due rule occurrences into real transactions. Returns true if data changed.
  function bookDueRecurring(data) {
    const t = ymd(new Date());
    let changed = false;
    for (const rule of data.recurringRules || []) {
      if (rule.bookedUntil && rule.bookedUntil >= t) continue;
      // Paused rules skip their dates instead of back-filling them on reactivation
      if (rule.active !== false) {
        const from = rule.bookedUntil ? addDays(rule.bookedUntil, 1) : rule.startDate;
        for (const date of ruleOccurrences(rule, from, t)) {
          const id = `rb_${rule.id}_${date}`;
          if (data.transactions.some(x => x.id === id)) continue;
          data.transactions.push({
            id, accountId: rule.accountId, date,
            amount: rule.amount, type: rule.type,
            categoryId: rule.categoryId, description: rule.description,
            recurringRuleId: rule.id, createdAt: new Date().toISOString()
          });
        }
      }
      rule.bookedUntil = t;
      changed = true;
    }
    return changed;
  }

  // ─── Balance Calculation ─────────────────────────────────────────────────
  function getBalance(accountId, upToDate) {
    const accounts = getAccounts();
    const acc = accounts.find(a => a.id === accountId);
    if (!acc) return 0;
    let bal = acc.initialBalance || 0;
    const txs = getTransactions(accountId).filter(t =>
      !upToDate || t.date <= upToDate
    );
    for (const tx of txs) {
      bal += tx.type === 'income' ? tx.amount : -tx.amount;
    }
    return bal;
  }

  // Returns combined actual + projected entries sorted by date with running balance
  function getRunningBalance(accountId, fromDate, toDate) {
    const acc = getAccounts().find(a => a.id === accountId);
    if (!acc) return [];

    // Balance before fromDate
    const startBal = getBalance(accountId, fromDate
      ? addDays(fromDate, -1)
      : null);

    // Actual transactions in range
    const actuals = getTransactions(accountId).filter(t =>
      (!fromDate || t.date >= fromDate) && (!toDate || t.date <= toDate)
    );
    const actualKeys = new Set(
      actuals.filter(t => t.recurringRuleId).map(t =>
        `${t.recurringRuleId}_${t.date}`
      )
    );

    // Projected from rules
    const rules = getRecurringRules(accountId).filter(r => r.active !== false);
    let projected = [];
    for (const rule of rules) {
      const p = generateProjected(rule, fromDate || '2000-01-01', toDate || '2099-12-31');
      for (const tx of p) {
        const key = `${rule.id}_${tx.date}`;
        if (!actualKeys.has(key)) projected.push(tx);
      }
    }

    const all = [...actuals, ...projected].sort((a, b) =>
      a.date.localeCompare(b.date) || (a.isPlanned ? 1 : -1)
    );

    let running = startBal;
    return all.map(tx => {
      running += tx.type === 'income' ? tx.amount : -tx.amount;
      return { ...tx, runningBalance: running };
    });
  }

  // ─── Stats ────────────────────────────────────────────────────────────────
  function getMonthStats(accountId, year, month) {
    const from = `${year}-${String(month).padStart(2,'0')}-01`;
    const last = new Date(year, month, 0).getDate();
    const to   = `${year}-${String(month).padStart(2,'0')}-${String(last).padStart(2,'0')}`;
    const txs  = getTransactions(accountId).filter(t => t.date >= from && t.date <= to);
    let income = 0, expense = 0;
    txs.forEach(t => {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    });
    return { income, expense, net: income - expense };
  }

  function getCategoryStats(accountId, fromDate, toDate) {
    const cats = getCategories();
    const txs  = getTransactions(accountId).filter(t =>
      (!fromDate || t.date >= fromDate) && (!toDate || t.date <= toDate)
    );
    const map = {};
    txs.forEach(t => {
      if (!map[t.categoryId]) map[t.categoryId] = { income: 0, expense: 0 };
      if (t.type === 'income') map[t.categoryId].income += t.amount;
      else map[t.categoryId].expense += t.amount;
    });
    return cats.map(c => ({ ...c, ...( map[c.id] || { income: 0, expense: 0 }) }));
  }

  // ─── Export / Import ──────────────────────────────────────────────────────
  function exportData() {
    return JSON.stringify(getData(), null, 2);
  }

  function importData(json) {
    const parsed = JSON.parse(json);
    if (!parsed || !Array.isArray(parsed.accounts)) throw new Error('Ungültige Datei');
    if (!parsed._savedAt) parsed._savedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  }

  function getSavedAt() {
    return (getData() || {})._savedAt || 0;
  }

  return {
    init, uid,
    getAccounts, getActiveAccountId, setActiveAccount, saveAccount, deleteAccount,
    getCategories, saveCategory, deleteCategory,
    getTransactions, saveTransaction, deleteTransaction,
    getRecurringRules, saveRecurringRule, deleteRecurringRule,
    generateProjected,
    getBalance, getRunningBalance,
    getMonthStats, getCategoryStats,
    exportData, importData, getSavedAt
  };
})();
