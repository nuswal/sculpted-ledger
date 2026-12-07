/**
 * Sculpted Ledger – OneDrive Sync via Microsoft Graph (MSAL v2)
 * Requires: https://alcdn.msauth.net/browser/2.38.3/js/msal-browser.min.js
 */
const SYNC = (() => {
  const CFG_KEY     = 'sl_sync_cfg';
  const DRIVE_PATH  = 'SculptedLedger/data.json';
  const GRAPH_BASE  = 'https://graph.microsoft.com/v1.0';

  let _app = null;

  // ── Config ────────────────────────────────────────────────────────────
  function getCfg() {
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); }
    catch { return {}; }
  }
  function saveCfg(c) { localStorage.setItem(CFG_KEY, JSON.stringify(c)); }

  function getClientId()   { return getCfg().clientId   || ''; }
  function getRedirectUri(){ return getCfg().redirectUri || (location.origin + location.pathname.replace(/\/[^/]*$/, '/') ); }

  // ── MSAL Instance ──────────────────────────────────────────────────────
  async function getApp() {
    const clientId = getClientId();
    if (!clientId) throw new Error('Kein Azure Client-ID konfiguriert. Bitte unter Einstellungen → OneDrive eingeben.');
    if (_app) return _app;
    _app = new msal.PublicClientApplication({
      auth: {
        clientId,
        authority: 'https://login.microsoftonline.com/common',
        redirectUri: getRedirectUri(),
      },
      cache: { cacheLocation: 'localStorage', storeAuthStateInCookie: false }
    });
    await _app.initialize();
    return _app;
  }

  // ── Auth ───────────────────────────────────────────────────────────────
  async function login() {
    const app = await getApp();
    const result = await app.loginPopup({
      scopes: ['User.Read', 'Files.ReadWrite']
    });
    const cfg = getCfg();
    cfg.accountHomeId = result.account.homeAccountId;
    cfg.accountName   = result.account.name || result.account.username;
    cfg.loggedIn      = true;
    saveCfg(cfg);
    return result.account;
  }

  async function logout() {
    try {
      const app = await getApp();
      const acc = getAccount(app);
      if (acc) await app.logoutPopup({ account: acc });
    } catch {}
    const cfg = getCfg();
    delete cfg.accountHomeId;
    delete cfg.accountName;
    delete cfg.loggedIn;
    delete cfg.lastSync;
    saveCfg(cfg);
    _app = null;
  }

  function getAccount(app) {
    const cfg = getCfg();
    if (!cfg.accountHomeId) return null;
    const accounts = app.getAllAccounts();
    return accounts.find(a => a.homeAccountId === cfg.accountHomeId) || accounts[0] || null;
  }

  async function getToken() {
    const app = await getApp();
    const account = getAccount(app);
    if (!account) throw new Error('Nicht angemeldet. Bitte erst anmelden.');
    try {
      const r = await app.acquireTokenSilent({ scopes: ['Files.ReadWrite'], account });
      return r.accessToken;
    } catch {
      // Silent failed – try popup
      const r = await app.acquireTokenPopup({ scopes: ['Files.ReadWrite'], account });
      return r.accessToken;
    }
  }

  // ── Status ─────────────────────────────────────────────────────────────
  function isConfigured() { return !!getClientId(); }

  function isLoggedIn() { return !!(getCfg().loggedIn && getCfg().accountHomeId); }

  function getAccountName() { return getCfg().accountName || ''; }

  function getLastSync() {
    const t = getCfg().lastSync;
    if (!t) return null;
    return new Date(t).toLocaleString('de-DE');
  }

  // ── Upload ─────────────────────────────────────────────────────────────
  async function syncUp() {
    const raw = localStorage.getItem('sculpted_ledger_v1');
    if (!raw) throw new Error('Keine Daten vorhanden.');
    const data = JSON.parse(raw);
    data._syncedAt    = new Date().toISOString();
    data._syncDevice  = navigator.userAgent;

    const token = await getToken();
    const res = await fetch(
      `${GRAPH_BASE}/me/drive/root:/${DRIVE_PATH}:/content`,
      {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(data, null, 2)
      }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Upload fehlgeschlagen (${res.status}): ${err}`);
    }
    const cfg = getCfg();
    cfg.lastSync = new Date().toISOString();
    cfg.lastSyncDir = 'up';
    saveCfg(cfg);
    return res.json();
  }

  // ── Download ───────────────────────────────────────────────────────────
  async function syncDown() {
    const token = await getToken();
    const res = await fetch(
      `${GRAPH_BASE}/me/drive/root:/${DRIVE_PATH}:/content`,
      { headers: { 'Authorization': `Bearer ${token}` } }
    );
    if (res.status === 404) throw new Error('Noch keine Daten in OneDrive. Erst hochladen (↑).');
    if (!res.ok) throw new Error(`Download fehlgeschlagen (${res.status})`);
    const data = await res.json();
    localStorage.setItem('sculpted_ledger_v1', JSON.stringify(data));
    const cfg = getCfg();
    cfg.lastSync = new Date().toISOString();
    cfg.lastSyncDir = 'down';
    saveCfg(cfg);
    return data;
  }

  // ── Receipt Upload to OneDrive ─────────────────────────────────────────
  async function uploadReceiptImage(blob, filename) {
    const token = await getToken();
    const res = await fetch(
      `${GRAPH_BASE}/me/drive/root:/SculptedLedger/receipts/${filename}:/content`,
      {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': blob.type },
        body: blob
      }
    );
    if (!res.ok) throw new Error(`Beleg-Upload fehlgeschlagen (${res.status})`);
    const item = await res.json();
    return item.id; // OneDrive item ID as reference
  }

  return {
    getCfg, saveCfg, getClientId, getRedirectUri,
    login, logout, isConfigured, isLoggedIn,
    getAccountName, getLastSync,
    syncUp, syncDown,
    uploadReceiptImage,
  };
})();
