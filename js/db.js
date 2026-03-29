/**
 * Sculpted Ledger - Data Layer
 * All data stored in localStorage as JSON
 */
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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
      saveData(data);
    }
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
    if (idx >= 0) data.recurringRules[idx] = rule;
    else data.recurringRules.push(rule);
    saveData(data);
    return rule;
  }

  function deleteRecurringRule(id) {
    const data = getData();
    data.recurringRules = data.recurringRules.filter(r => r.id !== id);
    saveData(data);
  }

  // ─── Projected Transactions from Rules ───────────────────────────────────
  function generateProjected(rule, fromDate, toDate) {
    const results = [];
    const from = new Date(fromDate);
    const to   = new Date(toDate);
    const end  = rule.endDate ? new Date(rule.endDate) : to;
    const cutoff = end < to ? end : to;

    let cur = new Date(rule.startDate);
    // Align to correct day of month
    if (rule.frequency === 'monthly' || rule.frequency === 'yearly') {
      cur.setDate(rule.dayOfMonth || 1);
      // If that day is before startDate move to next period
      if (cur < new Date(rule.startDate)) {
        cur.setMonth(cur.getMonth() + 1);
      }
    }

    let safety = 0;
    while (cur <= cutoff && safety++ < 1200) {
      if (cur >= from) {
        results.push({
          id: `proj_${rule.id}_${cur.toISOString().split('T')[0]}`,
          accountId: rule.accountId,
          date: cur.toISOString().split('T')[0],
          amount: rule.amount,
          type: rule.type,
          categoryId: rule.categoryId,
          description: rule.description,
          isPlanned: true,
          recurringRuleId: rule.id
        });
      }
      // Advance
      const next = new Date(cur);
      if (rule.frequency === 'monthly')       next.setMonth(next.getMonth() + 1);
      else if (rule.frequency === 'weekly')   next.setDate(next.getDate() + 7);
      else if (rule.frequency === 'biweekly') next.setDate(next.getDate() + 14);
      else if (rule.frequency === 'yearly')   next.setFullYear(next.getFullYear() + 1);
      else break; // once
      cur = next;
    }
    return results;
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
      ? new Date(new Date(fromDate).getTime() - 86400000).toISOString().split('T')[0]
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
    saveData(parsed);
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
    exportData, importData
  };
})();
