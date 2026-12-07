/**
 * Sculpted Ledger – OneDrive-Sync ohne Azure.
 * PC (Edge/Chrome): Datendatei liegt im lokalen OneDrive-Ordner, die OneDrive-App lädt sie hoch.
 * iPhone: Teilen → "In Dateien sichern" (OneDrive) bzw. Datei aus OneDrive öffnen.
 */
const SYNC = (() => {
  const KEY = 'sculpted_ledger_v1';
  const META_KEY = 'sl_file_sync';
  const FILE_NAME = 'sculpted-ledger.json';
  const FILE_TYPES = [{ description: 'Sculpted Ledger Daten', accept: { 'application/json': ['.json'] } }];
  const hasFileAccess = 'showSaveFilePicker' in window && 'indexedDB' in window;

  let handle = null;
  let state = 'none'; // none | needs-permission | connected | error
  let lastError = '';
  let saveTimer = null;

  // ── Dateihandle in IndexedDB merken ──────────────────────────────────
  function idb(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('sculpted_ledger_fs', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('h');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('h', mode);
        const req = fn(tx.objectStore('h'));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
      };
    });
  }
  const loadHandle  = () => idb('readonly',  s => s.get('file'));
  const storeHandle = h  => idb('readwrite', s => s.put(h, 'file'));
  const clearHandle = () => idb('readwrite', s => s.delete('file'));

  function meta() {
    try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch { return {}; }
  }
  function setMeta(patch) {
    localStorage.setItem(META_KEY, JSON.stringify({ ...meta(), ...patch }));
  }

  function emit() {
    const slot = document.getElementById('syncSlot');
    if (slot) slot.innerHTML = slotHTML();
    window.dispatchEvent(new Event('sync-state'));
  }

  // ── Datei lesen / schreiben ──────────────────────────────────────────
  async function readFile() {
    const text = await (await handle.getFile()).text();
    return text.trim() ? JSON.parse(text) : null;
  }

  async function writeFile() {
    const w = await handle.createWritable();
    await w.write(localStorage.getItem(KEY));
    await w.close();
    setMeta({ lastSync: Date.now() });
  }

  // Neuerer Stand gewinnt. Ergebnis: 'pulled' | 'pushed' | 'same'
  async function reconcile() {
    const remote = await readFile();
    const remoteAt = remote ? (remote._savedAt || 1) : 0;
    const localAt = DB.getSavedAt();
    if (remote && remoteAt > localAt) {
      DB.importData(JSON.stringify(remote));
      setMeta({ lastSync: Date.now() });
      return 'pulled';
    }
    if (localAt > remoteAt || !remote) {
      await writeFile();
      return 'pushed';
    }
    setMeta({ lastSync: Date.now() });
    return 'same';
  }

  async function syncNow() {
    try {
      const result = await reconcile();
      state = 'connected';
      emit();
      if (result === 'pulled') location.reload();
      return result;
    } catch (e) {
      state = 'error';
      lastError = e.message;
      emit();
      throw e;
    }
  }

  async function init() {
    if (!hasFileAccess) { emit(); return; }
    handle = await loadHandle().catch(() => null);
    if (!handle) { state = 'none'; emit(); return; }
    const perm = await handle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') { state = 'needs-permission'; emit(); return; }
    await syncNow().catch(() => {});
  }

  // ── PC: Datei verbinden ──────────────────────────────────────────────
  async function connectNew() {
    const h = await window.showSaveFilePicker({ suggestedName: FILE_NAME, types: FILE_TYPES });
    handle = h;
    await storeHandle(h);
    await writeFile();
    state = 'connected';
    emit();
  }

  async function connectExisting() {
    const [h] = await window.showOpenFilePicker({ types: FILE_TYPES });
    if (await h.requestPermission({ mode: 'readwrite' }) !== 'granted') throw new Error('Kein Schreibzugriff erlaubt');
    handle = h;
    const remote = await readFile();
    if (remote && DB.getSavedAt() > 0 &&
        !confirm('Daten aus der Datei laden? Die Daten auf diesem Gerät werden ersetzt.')) {
      await writeFile();
    } else if (remote) {
      DB.importData(JSON.stringify(remote));
    } else {
      await writeFile();
    }
    await storeHandle(h);
    state = 'connected';
    setMeta({ lastSync: Date.now() });
    location.reload();
  }

  async function reconnect() {
    if (!handle) return;
    if (await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
    await syncNow();
  }

  async function disconnect() {
    await clearHandle();
    handle = null;
    state = 'none';
    emit();
  }

  // Jede Änderung automatisch in die Datei schreiben
  window.addEventListener('ledger-saved', () => {
    if (state !== 'connected') return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      writeFile().then(emit).catch(e => { state = 'error'; lastError = e.message; emit(); });
    }, 600);
  });

  // Änderungen von anderen Geräten übernehmen, sobald das Fenster wieder aktiv ist
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state === 'connected') syncNow().catch(() => {});
  });

  // ── iPhone / manuell: Datei teilen & öffnen ──────────────────────────
  async function shareToFiles() {
    const file = new File([localStorage.getItem(KEY)], FILE_NAME, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
    } else {
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = FILE_NAME;
      a.click();
      URL.revokeObjectURL(url);
    }
    setMeta({ lastExport: Date.now() });
  }

  async function importFromFile(file) {
    const text = await file.text();
    const remote = JSON.parse(text);
    if ((remote._savedAt || 0) < DB.getSavedAt() &&
        !confirm('Diese Datei ist älter als die Daten auf diesem Gerät. Trotzdem laden?')) return false;
    DB.importData(text);
    setMeta({ lastImport: Date.now() });
    return true;
  }

  // ── Status-Anzeige ───────────────────────────────────────────────────
  function timeAgo(ts) {
    if (!ts) return '';
    const min = Math.round((Date.now() - ts) / 60000);
    if (min < 1) return 'gerade eben';
    if (min < 60) return `vor ${min} Min.`;
    const h = Math.round(min / 60);
    if (h < 24) return `vor ${h} Std.`;
    return new Date(ts).toLocaleDateString('de-DE');
  }

  function slotHTML() {
    const base = 'flex items-center gap-3 p-3 rounded-xl text-sm transition-all w-full text-left';
    const dot = c => `<span class="w-2 h-2 rounded-full shrink-0" style="background:${c}"></span>`;
    if (!hasFileAccess) {
      const m = meta();
      return `<a href="settings.html#onedrive" class="${base} text-on-surface-variant hover:text-primary hover:bg-surface-container-low">
        ${dot('#72777e')}<span class="font-medium">OneDrive${m.lastExport ? ' · gesichert ' + timeAgo(m.lastExport) : ''}</span></a>`;
    }
    if (state === 'connected') {
      return `<a href="settings.html#onedrive" class="${base} text-on-surface-variant hover:text-primary hover:bg-surface-container-low">
        ${dot('#2e7d32')}<span class="font-medium">OneDrive · ${timeAgo(meta().lastSync)}</span></a>`;
    }
    if (state === 'needs-permission') {
      return `<button onclick="SYNC.reconnect()" class="${base} text-primary bg-surface-container-low sculpted-shadow font-semibold">
        ${dot('#f57f17')}OneDrive freigeben</button>`;
    }
    if (state === 'error') {
      return `<a href="settings.html#onedrive" class="${base} text-error hover:bg-surface-container-low" title="${lastError.replace(/"/g, '&quot;')}">
        ${dot('#b31b25')}<span class="font-medium">OneDrive-Fehler</span></a>`;
    }
    return `<a href="settings.html#onedrive" class="${base} text-on-surface-variant hover:text-primary hover:bg-surface-container-low">
      ${dot('#ccd5df')}<span class="font-medium">OneDrive einrichten</span></a>`;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return {
    hasFileAccess, FILE_NAME,
    getState: () => state, getLastError: () => lastError, getMeta: meta, timeAgo,
    connectNew, connectExisting, reconnect, disconnect, syncNow,
    shareToFiles, importFromFile, slotHTML,
  };
})();
