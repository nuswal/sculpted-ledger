/**
 * Sculpted Ledger – Kurse über Alpha Vantage (kostenloser API-Key, ~25 Abfragen/Tag).
 * XETRA-Kurse haben das Suffix .DEX (z. B. EUNL.DEX für iShares Core MSCI World).
 */
const QUOTES = (() => {
  const BASE = 'https://www.alphavantage.co/query';
  const MAX_AGE_MS = 6 * 3600 * 1000;

  const key = () => (DB.getSettings().avKey || '').trim();
  const hasKey = () => !!key();

  async function call(params) {
    if (!hasKey()) throw new Error('Kein API-Schlüssel hinterlegt (Einstellungen → Kurse).');
    const url = BASE + '?' + new URLSearchParams({ ...params, apikey: key() });
    let res;
    try { res = await fetch(url); }
    catch { throw new Error('Kursdienst nicht erreichbar – bist du online?'); }
    const json = await res.json();
    if (json['Error Message']) throw new Error('Symbol nicht gefunden.');
    if (json.Note || json.Information) throw new Error('Tageslimit des Kursdienstes erreicht – morgen geht es weiter.');
    return json;
  }

  async function search(keywords) {
    const json = await call({ function: 'SYMBOL_SEARCH', keywords });
    return (json.bestMatches || []).map(m => ({
      symbol: m['1. symbol'], name: m['2. name'], type: m['3. type'],
      region: m['4. region'], currency: m['8. currency'],
    }));
  }

  async function fxToEur(currency) {
    if (!currency || currency === 'EUR') return 1;
    const json = await call({ function: 'CURRENCY_EXCHANGE_RATE', from_currency: currency, to_currency: 'EUR' });
    const rate = parseFloat((json['Realtime Currency Exchange Rate'] || {})['5. Exchange Rate']);
    if (!rate) throw new Error(`Wechselkurs ${currency}→EUR nicht verfügbar.`);
    return rate;
  }

  async function quote(symbol, currency) {
    const json = await call({ function: 'GLOBAL_QUOTE', symbol });
    const q = json['Global Quote'] || {};
    const price = parseFloat(q['05. price']);
    if (!price) throw new Error(`Kein Kurs für ${symbol}.`);
    return { price: price * await fxToEur(currency), priceDate: q['07. latest trading day'] };
  }

  // Refreshes all positions with a symbol whose price is older than MAX_AGE_MS
  async function refreshAll(force = false) {
    if (!hasKey()) return { updated: 0, errors: [] };
    const updates = [], errors = [];
    outer: for (const acc of DB.getAccounts()) {
      for (const pos of acc.positions || []) {
        if (!pos.symbol) continue;
        if (!force && pos.priceAt && Date.now() - pos.priceAt < MAX_AGE_MS) continue;
        try { updates.push({ positionId: pos.id, ...await quote(pos.symbol, pos.currency) }); }
        catch (e) { errors.push(`${pos.name}: ${e.message}`); if (/Tageslimit|online/.test(e.message)) break outer; }
      }
    }
    if (updates.length) DB.applyPrices(updates);
    return { updated: updates.length, errors };
  }

  return { hasKey, search, quote, refreshAll };
})();
