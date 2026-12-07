/**
 * Sculpted Ledger – Lokale Belegscan-Engine (Tesseract.js, offline OCR)
 */
const OCR = (() => {

  // ── Kategorie-Erkennung via Schlüsselwörter ───────────────────────────
  const KEYWORDS = {
    cat_lebensmittel: ['lidl','rewe','edeka','aldi','netto','penny','kaufland','dm ','rossmann','müller','spar','tegut','norma','tengelmann','marktkauf','supermarkt','lebensmittel','bäckerei','metzgerei','konditorei','getränkemarkt','frischemarkt'],
    cat_transport:   ['shell','aral','bp ','esso','jet ','hem ','tankstelle','tanken','bahn','db ','.bahn','uber','taxi','flixbus','fernbus','bvg','hvv','mvv','rnv','kvb','öpnv','parkhaus','parken','parkticket','mietwagen','sixt','hertz','eurocar'],
    cat_unterhalt:   ['kino','cinema','theater','concert','konzert','amazon','netflix','spotify','disney','sky ','maxdome','ticket','eintrittskarte','museum','freizeitpark','bowling','minigolf'],
    cat_gesundheit:  ['apotheke','arzt','praxis','klinik','krankenhaus','physio','optiker','zahnarzt','sanitätshaus','gesundheit','medikament','rezept'],
    cat_kleidung:    ['h&m','zara','primark','c&a','kik','about you','mode','schuhe','kleidung','textil','jeans','sportswear','deichmann','snipes','foot locker'],
    cat_sport:       ['fitnessstudio','fitness first','mcfit','clever fit','sport','gym','intersport','decathlon','sportcheck','hallenbad','schwimmbad'],
    cat_wohnen:      ['obi ','hornbach','bauhaus','hagebau','ikea','möbel','saturn','media markt','expert ','strom','gas ','wasser','miete','nebenkos'],
    cat_bildung:     ['bücher','thalia','hugendubel','buch','lehrmittel','schule','uni ','kurs','seminar','weiterbildung'],
    cat_versicherung:['versicherung','huk','allianz','aok','tkk','barmer','dak ','krankenkasse'],
  };

  function guessCategory(text) {
    const low = text.toLowerCase();
    for (const [id, kws] of Object.entries(KEYWORDS)) {
      if (kws.some(k => low.includes(k))) return id;
    }
    return 'cat_sonstiges_e';
  }

  // ── Betrag-Parsing (deutsches Format) ────────────────────────────────
  function parseAmount(text) {
    const lines = text.split('\n');
    const totalKW = ['summe','gesamt','total','zu zahlen','endbetrag','gesamtbetrag','rechnungsbetrag','zahlbetrag','betrag'];

    const found = [];
    for (const line of lines) {
      const low = line.toLowerCase();
      const isTotal = totalKW.some(k => low.includes(k));
      // Match: 1.234,56 / 12,50 / 12.50
      const ms = line.match(/\b(\d{1,3}(?:[.,]\d{3})*[.,]\d{2})\b/g) || [];
      for (const m of ms) {
        // Normalize: remove thousand-sep, replace decimal comma with dot
        const norm = m.replace(/\.(?=\d{3})/g,'').replace(',','.');
        const val = parseFloat(norm);
        if (val > 0.01 && val < 100000) found.push({ val, isTotal });
      }
    }
    const totals = found.filter(f => f.isTotal);
    if (totals.length) return Math.max(...totals.map(f => f.val));
    if (found.length)  return Math.max(...found.map(f => f.val));
    return null;
  }

  // ── Datum-Parsing ─────────────────────────────────────────────────────
  function parseDate(text) {
    const pats = [
      { re: /(\d{2})\.(\d{2})\.(\d{4})/, fmt: (m) => `${m[3]}-${m[2]}-${m[1]}` },
      { re: /(\d{2})\.(\d{2})\.(\d{2})/,  fmt: (m) => `20${m[3]}-${m[2]}-${m[1]}` },
      { re: /(\d{4})-(\d{2})-(\d{2})/,    fmt: (m) => `${m[1]}-${m[2]}-${m[3]}` },
      { re: /(\d{2})\/(\d{2})\/(\d{4})/,  fmt: (m) => `${m[3]}-${m[2]}-${m[1]}` },
    ];
    for (const { re, fmt } of pats) {
      const m = text.match(re);
      if (m) {
        const result = fmt(m);
        const y = parseInt(result.split('-')[0]);
        if (y >= 2000 && y <= 2099) return result;
      }
    }
    return ymd(new Date());
  }

  // ── Beschreibung (erste sinnvolle Zeile = Händlername) ────────────────
  function parseDescription(text) {
    const skip = /^(datum|uhrzeit|kassenbon|rechnung|beleg|mwst|ust|steuer|\d+[\s€])/i;
    const lines = text.split('\n')
      .map(l => l.replace(/[|\\[\]{}]/g,'').trim())
      .filter(l => l.length >= 3 && !skip.test(l) && !/^\d+$/.test(l));
    // Pick the most likely store name: first line that looks like a name
    return lines[0] ? lines[0].substring(0, 60) : '';
  }

  // ── Haupt-Parse-Funktion ──────────────────────────────────────────────
  function parse(text) {
    return {
      amount:      parseAmount(text),
      date:        parseDate(text),
      description: parseDescription(text),
      categoryId:  guessCategory(text),
      rawText:     text,
    };
  }

  // ── Bild verkleinern (Performance + localStorage) ─────────────────────
  function resizeToBlob(file, maxPx = 1800) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, maxPx / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => resolve(b), 'image/jpeg', 0.88);
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(file);
    });
  }

  // ── OCR via Tesseract.js ──────────────────────────────────────────────
  async function recognize(file, onProgress) {
    if (typeof Tesseract === 'undefined') {
      throw new Error('Tesseract.js nicht geladen. Internetverbindung für Ersteinrichtung benötigt.');
    }
    const blob = await resizeToBlob(file);
    const { data: { text } } = await Tesseract.recognize(blob, 'deu', {
      logger: m => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      }
    });
    return text;
  }

  // ── Beleg-Bilder in IndexedDB (localStorage ist auf ~5 MB begrenzt) ──
  function receiptStore(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('sculpted_ledger_receipts', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('r');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('r', mode);
        const req = fn(tx.objectStore('r'));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
      };
    });
  }

  async function saveImage(txId, file) {
    try {
      const blob = await resizeToBlob(file, 1200);
      await receiptStore('readwrite', s => s.put(blob, txId));
    } catch {}
  }

  const getImage    = txId => receiptStore('readonly',  s => s.get(txId)).catch(() => null);
  const deleteImage = txId => receiptStore('readwrite', s => s.delete(txId)).catch(() => {});

  return { recognize, parse, saveImage, getImage, deleteImage };
})();
