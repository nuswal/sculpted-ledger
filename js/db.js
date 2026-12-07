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
function daysBetween(a, b) {
  return Math.round((parseYMD(b) - parseYMD(a)) / 86400000);
}

const ACCOUNT_TYPES = {
  checking:   { label: 'Girokonto',          icon: 'account_balance' },
  savings:    { label: 'Tagesgeld / Sparen', icon: 'savings' },
  cash:       { label: 'Bargeld',            icon: 'payments' },
  credit:     { label: 'Kreditkarte',        icon: 'credit_card' },
  investment: { label: 'Depot',              icon: 'candlestick_chart' },
  p2p:        { label: 'Zinsanlage (z. B. Bondora Go & Grow)', icon: 'percent' },
  loan:       { label: 'Kredit / Darlehen',  icon: 'real_estate_agent' },
  property:   { label: 'Immobilie / Sachwert', icon: 'home_work' },
};

const DB = (() => {
  const STORAGE_KEY = 'sculpted_ledger_v1';

  const DEFAULT_CATEGORIES = [
    { id: 'cat_wohnen',      type: 'expense', name: 'Wohnen',        icon: 'home',             color: '#8a2d3b' },
    { id: 'cat_lebensmittel',type: 'expense', name: 'Lebensmittel',  icon: 'shopping_cart',    color: '#c2410c' },
    { id: 'cat_transport',   type: 'expense', name: 'Transport',     icon: 'commute',          color: '#64748b' },
    { id: 'cat_unterhalt',   type: 'expense', name: 'Unterhaltung',  icon: 'movie_filter',     color: '#a21caf' },
    { id: 'cat_gesundheit',  type: 'expense', name: 'Gesundheit',    icon: 'health_and_safety',color: '#be123c' },
    { id: 'cat_versicherung',type: 'expense', name: 'Versicherung',  icon: 'shield',           color: '#1d4ed8' },
    { id: 'cat_kleidung',    type: 'expense', name: 'Kleidung',      icon: 'checkroom',        color: '#7c3aed' },
    { id: 'cat_sport',       type: 'expense', name: 'Sport & Fitness',icon: 'fitness_center',  color: '#0f766e' },
    { id: 'cat_bildung',     type: 'expense', name: 'Bildung',       icon: 'school',           color: '#d97706' },
    { id: 'cat_sonstiges_e', type: 'expense', name: 'Sonstiges',     icon: 'more_horiz',       color: '#78716c' },
    { id: 'cat_gehalt',      type: 'income',  name: 'Gehalt',        icon: 'payments',         color: '#15803d' },
    { id: 'cat_freelance',   type: 'income',  name: 'Freelance',     icon: 'work',             color: '#0369a1' },
    { id: 'cat_zinsen',      type: 'income',  name: 'Zinsen',        icon: 'account_balance',  color: '#ca8a04' },
    { id: 'cat_miete_e',     type: 'income',  name: 'Mieteinnahmen', icon: 'house',            color: '#6d28d9' },
    { id: 'cat_sonstiges_i', type: 'income',  name: 'Sonstiges',     icon: 'more_horiz',       color: '#78716c' },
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
        categories: DEFAULT_CATEGORIES,
        settings: {}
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

  // ─── Settings ─────────────────────────────────────────────────────────────
  function getSettings() { return getData().settings || {}; }
  function saveSettings(patch) {
    const data = getData();
    data.settings = { ...(data.settings || {}), ...patch };
    saveData(data);
  }

  // ─── Accounts ──────────────────────────────────────────────────────────────
  function getAccounts() { return getData().accounts || []; }
  function getAccount(id) { return getAccounts().find(a => a.id === id) || null; }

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
    if (idx >= 0) data.accounts[idx] = { ...data.accounts[idx], ...acc };
    else data.accounts.push(acc);
    saveData(data);
    return acc;
  }

  function deleteAccount(id) {
    const data = getData();
    data.accounts = data.accounts.filter(a => a.id !== id);
    data.transactions = data.transactions.filter(t => t.accountId !== id || t.toAccountId);
    // Money that moved to/from a deleted account stays in the other account's history
    for (const t of data.transactions) {
      if (t.type !== 'transfer') continue;
      if (t.toAccountId === id) { t.type = 'expense'; t.categoryId = 'cat_sonstiges_e'; delete t.toAccountId; delete t.positionId; }
      else if (t.accountId === id) { t.type = 'income'; t.accountId = t.toAccountId; t.categoryId = 'cat_sonstiges_i'; delete t.toAccountId; delete t.positionId; }
    }
    data.recurringRules = data.recurringRules.filter(r => r.accountId !== id && r.toAccountId !== id);
    if (data.activeAccountId === id) {
      data.activeAccountId = data.accounts[0] ? data.accounts[0].id : null;
    }
    saveData(data);
  }

  function addSnapshot(accountId, date, value) {
    const data = getData();
    const acc = data.accounts.find(a => a.id === accountId);
    if (!acc) return;
    acc.snapshots = (acc.snapshots || []).filter(s => s.date !== date);
    acc.snapshots.push({ date, value });
    acc.snapshots.sort((a, b) => a.date.localeCompare(b.date));
    saveData(data);
  }

  // ─── Depot positions ──────────────────────────────────────────────────────
  function savePosition(accountId, pos) {
    const data = getData();
    const acc = data.accounts.find(a => a.id === accountId);
    if (!acc) return null;
    acc.positions = acc.positions || [];
    if (!pos.id) pos.id = 'pos' + uid();
    const idx = acc.positions.findIndex(p => p.id === pos.id);
    if (idx >= 0) acc.positions[idx] = { ...acc.positions[idx], ...pos };
    else acc.positions.push(pos);
    saveData(data);
    return pos;
  }

  function deletePosition(accountId, posId) {
    const data = getData();
    const acc = data.accounts.find(a => a.id === accountId);
    if (!acc) return;
    acc.positions = (acc.positions || []).filter(p => p.id !== posId);
    data.recurringRules = data.recurringRules.filter(r => r.positionId !== posId);
    for (const t of data.transactions) if (t.positionId === posId) delete t.positionId;
    saveData(data);
  }

  // Applies fetched quotes; buys booked before a price was known get that price
  function applyPrices(updates) {
    const data = getData();
    for (const u of updates) {
      for (const acc of data.accounts) {
        const pos = (acc.positions || []).find(p => p.id === u.positionId);
        if (!pos) continue;
        Object.assign(pos, { price: u.price, priceDate: u.priceDate, priceAt: Date.now() });
        for (const t of data.transactions) {
          if (t.positionId === pos.id && !t.price && t.shares == null) t.price = u.price;
        }
      }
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
  // Signed effect of a transaction on one account (transfers count on both sides)
  function signed(tx, accountId) {
    if (tx.type === 'income') return tx.amount;
    if (tx.type === 'expense') return -tx.amount;
    return tx.toAccountId === accountId ? tx.amount : -tx.amount;
  }

  function touches(t, accountId) {
    return t.accountId === accountId || t.toAccountId === accountId;
  }

  function getTransactions(accountId) {
    const data = getData();
    let txs = data.transactions || [];
    if (accountId) txs = txs.filter(t => touches(t, accountId));
    return txs.sort((a, b) => a.date.localeCompare(b.date));
  }

  function saveTransaction(tx) {
    const data = getData();
    if (!tx.id) tx.id = 'tx' + uid();
    if (!tx.createdAt) tx.createdAt = new Date().toISOString();
    if (tx.type === 'transfer' && tx.positionId && !tx.price && tx.shares == null) {
      const pos = findPosition(data, tx.positionId);
      if (pos && pos.price) tx.price = pos.price;
    }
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

  function findPosition(data, posId) {
    for (const acc of data.accounts) {
      const p = (acc.positions || []).find(x => x.id === posId);
      if (p) return p;
    }
    return null;
  }

  // ─── Recurring Rules ──────────────────────────────────────────────────────
  function getRecurringRules(accountId) {
    const data = getData();
    let rules = data.recurringRules || [];
    if (accountId) rules = rules.filter(r => touches(r, accountId));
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

    if (rule.frequency === 'monthly' || rule.frequency === 'quarterly' || rule.frequency === 'yearly') {
      const step = { monthly: 1, quarterly: 3, yearly: 12 }[rule.frequency];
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

  function ruleTx(rule, date) {
    const tx = {
      accountId: rule.accountId, date,
      amount: rule.amount, type: rule.type,
      categoryId: rule.categoryId, description: rule.description,
      recurringRuleId: rule.id,
    };
    if (rule.type === 'transfer') {
      tx.toAccountId = rule.toAccountId;
      if (rule.positionId) tx.positionId = rule.positionId;
    }
    return tx;
  }

  // Future (not yet booked) occurrences of a rule
  function generateProjected(rule, fromDate, toDate) {
    const after = rule.bookedUntil ? addDays(rule.bookedUntil, 1) : fromDate;
    return ruleOccurrences(rule, fromDate > after ? fromDate : after, toDate).map(date => ({
      ...ruleTx(rule, date), id: `proj_${rule.id}_${date}`, isPlanned: true,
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
          const tx = { ...ruleTx(rule, date), id, createdAt: new Date().toISOString() };
          if (tx.positionId) {
            const pos = findPosition(data, tx.positionId);
            if (pos && pos.price) tx.price = pos.price;
          }
          data.transactions.push(tx);
        }
      }
      rule.bookedUntil = t;
      changed = true;
    }
    return changed;
  }

  // ─── Balance Calculation ─────────────────────────────────────────────────
  function getBalance(accountId, upToDate) {
    const acc = getAccount(accountId);
    if (!acc) return 0;
    let bal = acc.initialBalance || 0;
    for (const tx of getTransactions(accountId)) {
      if (upToDate && tx.date > upToDate) break;
      bal += signed(tx, accountId);
    }
    return bal;
  }

  // Returns combined actual + projected entries sorted by date with running balance
  function getRunningBalance(accountId, fromDate, toDate) {
    const acc = getAccount(accountId);
    if (!acc) return [];

    const startBal = getBalance(accountId, fromDate ? addDays(fromDate, -1) : null);

    const actuals = getTransactions(accountId).filter(t =>
      (!fromDate || t.date >= fromDate) && (!toDate || t.date <= toDate)
    );
    const actualKeys = new Set(
      actuals.filter(t => t.recurringRuleId).map(t => `${t.recurringRuleId}_${t.date}`)
    );

    const projected = [];
    for (const rule of getRecurringRules(accountId).filter(r => r.active !== false)) {
      for (const tx of generateProjected(rule, fromDate || '2000-01-01', toDate || '2099-12-31')) {
        if (!actualKeys.has(`${rule.id}_${tx.date}`)) projected.push(tx);
      }
    }

    const all = [...actuals, ...projected].sort((a, b) =>
      a.date.localeCompare(b.date) || (a.isPlanned ? 1 : -1)
    );

    let running = startBal;
    return all.map(tx => {
      const delta = signed(tx, accountId);
      running += delta;
      return { ...tx, delta, runningBalance: running };
    });
  }

  // ─── Valuation (Depot, Zinsanlage, Kredit) ────────────────────────────────
  function latestSnapshot(acc, date) {
    let snap = null;
    for (const s of acc.snapshots || []) if (s.date <= date) snap = s;
    return snap;
  }

  function startDateOf(acc) {
    return acc.startDate || (acc.createdAt ? ymd(new Date(acc.createdAt)) : ymd(new Date()));
  }

  // Grows a balance between cash flows; `factor(days)` is the growth per period
  function accrue(acc, date, startValue, factor, flowSign) {
    const snap = latestSnapshot(acc, date);
    let value = snap ? snap.value : startValue;
    let cur = snap ? snap.date : startDateOf(acc);
    for (const t of getTransactions(acc.id)) {
      if (t.date > date) break;
      if (snap ? t.date <= snap.date : false) continue;
      if (t.date > cur) { value *= factor(daysBetween(cur, t.date)); cur = t.date; }
      value += flowSign * signed(t, acc.id);
    }
    if (date > cur) value *= factor(daysBetween(cur, date));
    return value;
  }

  function p2pValue(acc, date) {
    const r = (parseFloat(acc.interestRate) || 0) / 100;
    return accrue(acc, date, acc.initialBalance || 0, d => Math.pow(1 + r, d / 365), 1);
  }

  // Remaining debt as a positive number (nominal rate, monthly compounding)
  function loanRest(acc, date) {
    const r = (parseFloat(acc.interestRate) || 0) / 100;
    const rest = accrue(acc, date, parseFloat(acc.principal) || 0, d => Math.pow(1 + r / 12, d * 12 / 365), -1);
    return Math.max(0, rest);
  }

  function txShares(tx, pos, accountId) {
    const price = tx.price || pos.price;
    const shares = tx.shares != null ? tx.shares : (price ? tx.amount / price : 0);
    return tx.toAccountId === accountId ? shares : -shares;
  }

  function depotSummary(acc, date = ymd(new Date())) {
    const txs = getTransactions(acc.id).filter(t => t.date <= date);
    let cash = getBalance(acc.id, date);
    const positions = (acc.positions || []).map(pos => {
      let shares = parseFloat(pos.initialShares) || 0;
      let invested = parseFloat(pos.initialCost) || 0;
      for (const t of txs) {
        if (t.positionId !== pos.id) continue;
        shares += txShares(t, pos, acc.id);
        const buy = t.toAccountId === acc.id;
        invested += buy ? t.amount : -t.amount;
        cash -= buy ? t.amount : -t.amount;
      }
      const value = shares * (pos.price || 0);
      return { ...pos, shares, invested, value, gain: value - invested };
    });
    const posValue = positions.reduce((s, p) => s + p.value, 0);
    const invested = positions.reduce((s, p) => s + p.invested, 0);
    return { positions, cash, invested, value: posValue + cash, gain: posValue - invested };
  }

  function accountValue(acc, date = ymd(new Date())) {
    if (acc.type === 'investment') return depotSummary(acc, date).value;
    if (acc.type === 'p2p') return p2pValue(acc, date);
    if (acc.type === 'loan') return -loanRest(acc, date);
    if (acc.type === 'property') { const s = latestSnapshot(acc, date); return s ? s.value : (acc.initialBalance || 0); }
    return getBalance(acc.id, date);
  }

  function netWorth(date = ymd(new Date())) {
    let assets = 0, debts = 0;
    for (const acc of getAccounts()) {
      const v = accountValue(acc, date);
      if (v >= 0) assets += v; else debts -= v;
    }
    return { assets, debts, net: assets - debts };
  }

  // Net worth at the end of each of the last `months` months (current prices for depots)
  function netWorthHistory(months = 12) {
    const now = new Date(), out = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = i === 0 ? ymd(now) : ymd(new Date(now.getFullYear(), now.getMonth() - i + 1, 0));
      out.push({ date: d, ...netWorth(d) });
    }
    return out;
  }

  // Future repayment plan of a loan from its planned payments
  function loanSchedule(acc, maxYears = 50) {
    const r = (parseFloat(acc.interestRate) || 0) / 100;
    const today = ymd(new Date());
    let rest = loanRest(acc, today);
    const until = addDays(today, maxYears * 365);
    const payments = [];
    for (const rule of getRecurringRules(acc.id)) {
      if (rule.active === false || rule.toAccountId !== acc.id) continue;
      payments.push(...generateProjected(rule, addDays(today, 1), until));
    }
    payments.sort((a, b) => a.date.localeCompare(b.date));
    const rows = [];
    let cur = today, totalInterest = 0;
    for (const p of payments) {
      if (rest <= 0.005) break;
      const interest = rest * (Math.pow(1 + r / 12, daysBetween(cur, p.date) * 12 / 365) - 1);
      const pay = Math.min(p.amount, rest + interest);
      rest = rest + interest - pay;
      totalInterest += interest;
      rows.push({ date: p.date, payment: pay, interest, principal: pay - interest, rest });
      cur = p.date;
    }
    return { rows, payoffDate: rest <= 0.005 && rows.length ? rows[rows.length - 1].date : null, totalInterest, restNow: loanRest(acc, today) };
  }

  // Month-end net worth for the next `years`, using expected returns and planned flows
  function forecast(years = 10) {
    const today = ymd(new Date());
    const end = addDays(today, years * 366);
    const accs = getAccounts();
    const flows = {};
    for (const rule of getRecurringRules().filter(r => r.active !== false)) {
      for (const tx of generateProjected(rule, addDays(today, 1), end)) {
        const key = tx.date.slice(0, 7);
        for (const acc of accs) {
          if (!touches(tx, acc.id)) continue;
          flows[acc.id] = flows[acc.id] || {};
          flows[acc.id][key] = (flows[acc.id][key] || 0) + signed(tx, acc.id);
        }
      }
    }
    const state = accs.map(acc => ({ acc, value: accountValue(acc, today) }));
    const points = [];
    const now = new Date();
    for (let m = 1; m <= years * 12; m++) {
      const d = new Date(now.getFullYear(), now.getMonth() + m, 0);
      const key = ymd(d).slice(0, 7);
      let assets = 0, debts = 0;
      for (const s of state) {
        const f = (flows[s.acc.id] || {})[key] || 0;
        const t = s.acc.type;
        if (t === 'loan') {
          const r = (parseFloat(s.acc.interestRate) || 0) / 100;
          s.value = Math.min(0, s.value * (1 + r / 12) + f);
        } else {
          const rate = t === 'investment' ? (s.acc.expectedReturn ?? 6) : t === 'p2p' ? (s.acc.interestRate || 0) : 0;
          s.value = s.value * Math.pow(1 + (parseFloat(rate) || 0) / 100, 1 / 12) + f;
        }
        if (s.value >= 0) assets += s.value; else debts -= s.value;
      }
      points.push({ date: ymd(d), assets, debts, net: assets - debts });
    }
    return points;
  }

  // ─── Stats (transfers are neither income nor expense) ─────────────────────
  function getMonthStats(accountId, year, month) {
    const from = `${year}-${String(month).padStart(2,'0')}-01`;
    const last = new Date(year, month, 0).getDate();
    const to   = `${year}-${String(month).padStart(2,'0')}-${String(last).padStart(2,'0')}`;
    let income = 0, expense = 0;
    for (const t of getTransactions(accountId)) {
      if (t.date < from || t.date > to) continue;
      if (t.type === 'income') income += t.amount;
      else if (t.type === 'expense') expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }

  function getCategoryStats(accountId, fromDate, toDate) {
    const map = {};
    for (const t of getTransactions(accountId)) {
      if (t.type === 'transfer') continue;
      if ((fromDate && t.date < fromDate) || (toDate && t.date > toDate)) continue;
      if (!map[t.categoryId]) map[t.categoryId] = { income: 0, expense: 0 };
      map[t.categoryId][t.type] += t.amount;
    }
    return getCategories().map(c => ({ ...c, ...(map[c.id] || { income: 0, expense: 0 }) }));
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
    getSettings, saveSettings,
    getAccounts, getAccount, getActiveAccountId, setActiveAccount, saveAccount, deleteAccount, addSnapshot,
    savePosition, deletePosition, applyPrices,
    getCategories, saveCategory, deleteCategory,
    signed, getTransactions, saveTransaction, deleteTransaction,
    getRecurringRules, saveRecurringRule, deleteRecurringRule,
    generateProjected,
    getBalance, getRunningBalance,
    depotSummary, accountValue, netWorth, netWorthHistory, loanSchedule, forecast,
    getMonthStats, getCategoryStats,
    exportData, importData, getSavedAt
  };
})();
