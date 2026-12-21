/* ==========================================================================
   Stock lookup — import the stock report once, then fill the product name by
   typing / handheld scanner / phone camera.
   * Only product code + name are kept (cost, quantity etc. are dropped) and they
     stay in this browser (IndexedDB). Nothing is uploaded anywhere.
   ========================================================================== */
const StockUI = (() => {
  const DB = 'rikiki-sign-stock', STORE = 'kv';
  let items = [], byCode = new Map(), lower = [], meta = null;
  const subs = new Set();

  /* ---------- storage ---------- */
  function openDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function dbGet(k) { const db = await openDb(); return new Promise((res, rej) => { const q = db.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
  async function dbSet(k, v) { const db = await openDb(); return new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }

  const strip = (s) => String(s ?? '').replace(/\s/g, '').replace(/^0+/, '');
  function setItems(list, m) {
    items = list; meta = m; byCode = new Map(); lower = new Array(list.length);
    list.forEach((it, i) => { byCode.set(strip(it.c), it); lower[i] = it.n.toLowerCase(); });
    subs.forEach((f) => f());
  }
  async function init() {
    try { const rec = await dbGet('stock'); if (rec && rec.items) setItems(rec.items, rec.meta); } catch (e) { console.warn('stock db', e); }
  }

  /* ---------- import ---------- */
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[data-src="${src}"]`)) { res(); return; }
      const s = document.createElement('script'); s.src = src; s.dataset.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src));
      document.head.appendChild(s);
    });
  }
  async function importFile(file) {
    await loadScript('vendor/xlsx.mini.min.js');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
    let hi = -1, ci = -1, ni = -1;
    for (let i = 0; i < Math.min(15, rows.length) && hi < 0; i++) {
      const cols = rows[i].map((x) => String(x).trim());
      const c = cols.findIndex((x) => /^(product\s*code|barcode|รหัสสินค้า|บาร์โค้ด|รหัส)$/i.test(x));
      const n = cols.findIndex((x) => /^(product\s*name|ชื่อสินค้า|ชื่อ)$/i.test(x));
      if (c >= 0 && n >= 0) { hi = i; ci = c; ni = n; }
    }
    if (hi < 0) throw new Error('ไม่พบคอลัมน์ "Product Code" และ "Product Name" ในแถวหัวตาราง');
    const seen = new Set(), list = [];
    for (let i = hi + 1; i < rows.length; i++) {
      const c = String(rows[i][ci] ?? '').trim(), n = String(rows[i][ni] ?? '').trim();
      if (!c || !n || seen.has(c)) continue;
      seen.add(c); list.push({ c, n });
    }
    if (!list.length) throw new Error('ไม่พบข้อมูลสินค้าในไฟล์');
    const m = { count: list.length, importedAt: Date.now(), fileName: file.name };
    await dbSet('stock', { items: list, meta: m });
    setItems(list, m);
    return list.length;
  }
  async function clearAll() { await dbSet('stock', null); setItems([], null); }

  /* ---------- search ---------- */
  function search(q, limit = 8) {
    q = String(q || '').trim(); if (!q) return [];
    const out = [];
    if (/^\d+$/.test(q)) {                                  // digits -> product code
      const exact = byCode.get(strip(q)); if (exact) out.push(exact);
      if (q.length >= 3) for (const it of items) { if (out.length >= limit) break; if (it !== exact && it.c.includes(q)) out.push(it); }
      return out;
    }
    const toks = q.toLowerCase().split(/\s+/).filter(Boolean);
    const starts = [], rest = [];
    for (let i = 0; i < items.length; i++) {
      const L = lower[i]; if (!toks.every((t) => L.includes(t))) continue;
      (L.startsWith(toks[0]) ? starts : rest).push(items[i]);
      if (starts.length + rest.length >= 400) break;
    }
    return starts.concat(rest).slice(0, limit);
  }
  function lookupScan(text) {                               // barcode / QR text -> item
    const t = String(text || '').trim();
    const direct = byCode.get(strip(t)); if (direct) return direct;
    for (const m of t.match(/\d{8,14}/g) || []) { const it = byCode.get(strip(m)); if (it) return it; }
    return null;
  }

  /* ---------- camera scanner ---------- */
  let modal = null;
  function stopScan() {
    if (!modal) return;
    clearInterval(modal.timer); modal.stream && modal.stream.getTracks().forEach((t) => t.stop());
    modal.el.remove(); modal = null;
  }
  async function startScan(onPick, onCode) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { alert('เบราว์เซอร์นี้เปิดกล้องไม่ได้ (ต้องเปิดผ่าน https)'); return; }
    const el = document.createElement('div'); el.className = 'scan-modal';
    el.innerHTML = '<div class="scan-top"><b>สแกนบาร์โค้ด / QR</b><button type="button" class="btn btn-ghost btn-sm scan-close">ปิด</button></div>' +
      '<div class="scan-view"><video playsinline muted></video><div class="scan-frame"></div></div><div class="scan-msg">เล็งบาร์โค้ดให้อยู่ในกรอบ</div>';
    document.body.appendChild(el);
    const video = el.querySelector('video'), msg = el.querySelector('.scan-msg');
    modal = { el, timer: null, stream: null };
    el.querySelector('.scan-close').onclick = stopScan;
    try {
      modal.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      video.srcObject = modal.stream; await video.play();
    } catch (e) { stopScan(); alert('เปิดกล้องไม่ได้ — กรุณาอนุญาตการใช้กล้องให้เว็บนี้ แล้วลองใหม่ (หรือพิมพ์รหัสในช่องค้นหา)'); return; }

    let last = '', lastAt = 0;
    const handle = (text) => {
      if (!text || !modal) return;
      const now = Date.now(); if (text === last && now - lastAt < 2500) return; last = text; lastAt = now;
      const it = lookupScan(text);
      if (it) { if (navigator.vibrate) navigator.vibrate(60); stopScan(); onPick(it); }
      else { msg.textContent = 'สแกนได้ ' + text + ' แต่ไม่พบในไฟล์ stock'; msg.classList.add('bad'); onCode && onCode(text); }
    };
    let useZx = !('BarcodeDetector' in window);
    let detector = null;
    if (!useZx) {
      try { detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'] }); }
      catch (e) { useZx = true; }
    }
    let zxReader = null, canvas = null, ctx = null;
    async function prepZx() {
      await loadScript('vendor/zxing.min.js');
      const hints = new Map();
      hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A,
        ZXing.BarcodeFormat.UPC_E, ZXing.BarcodeFormat.CODE_128, ZXing.BarcodeFormat.CODE_39, ZXing.BarcodeFormat.ITF, ZXing.BarcodeFormat.QR_CODE]);
      hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
      zxReader = new ZXing.MultiFormatReader(); zxReader.setHints(hints);
      canvas = document.createElement('canvas'); ctx = canvas.getContext('2d', { willReadFrequently: true });
    }
    function zxDecode() {
      const w = video.videoWidth, h = video.videoHeight; if (!w) return null;
      canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
      try {
        const src = new ZXing.HTMLCanvasElementLuminanceSource(canvas);
        return zxReader.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(src))).getText();
      } catch (e) { return null; }
    }
    let busy = false;
    modal.timer = setInterval(async () => {
      if (busy || !modal) return; busy = true;
      try {
        if (!useZx) {
          try { const r = await detector.detect(video); if (r.length) handle(r[0].rawValue); }
          catch (e) { useZx = true; }
        }
        if (useZx) { if (!zxReader) await prepZx(); handle(zxDecode()); }
      } catch (e) { console.warn(e); }
      busy = false;
    }, 220);
  }

  /* ---------- UI card (placed at the top of the form) ---------- */
  const fmtDate = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear() + 543).slice(-2)}`; };

  function card(onPick, toast) {
    const wrap = document.createElement('div'); wrap.className = 'stock-card';
    wrap.innerHTML =
      '<div class="stock-head"><b>ค้นหาสินค้าจากไฟล์ stock</b><span class="stock-status"></span></div>' +
      '<div class="stock-row"><input type="text" class="stock-q" placeholder="พิมพ์ชื่อ / รหัส หรือยิงเครื่องสแกนบาร์โค้ด" autocomplete="off" inputmode="search">' +
      '<button type="button" class="btn btn-outline stock-scan" title="สแกนด้วยกล้อง">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"></path><path d="M7 8v8M11 8v8M15 8v8M18 8v8"></path></svg> สแกน</button></div>' +
      '<div class="stock-suggest" hidden></div>' +
      '<div class="stock-foot"><label class="btn btn-ghost btn-sm stock-import">นำเข้า / อัปเดตไฟล์ stock<input type="file" accept=".xlsx,.xls,.csv" hidden></label>' +
      '<button type="button" class="btn btn-ghost btn-sm stock-clear btn-danger-text" hidden>ลบข้อมูล</button></div>' +
      '<div class="stock-note">ไฟล์เก็บไว้ในเครื่องนี้เท่านั้น ไม่อัปโหลดขึ้นเว็บ และเก็บเฉพาะรหัส+ชื่อ (ไม่เก็บต้นทุน/จำนวน)</div>';
    const q = wrap.querySelector('.stock-q'), sug = wrap.querySelector('.stock-suggest'), st = wrap.querySelector('.stock-status');
    const scanBtn = wrap.querySelector('.stock-scan'), clr = wrap.querySelector('.stock-clear'), file = wrap.querySelector('input[type=file]');

    const refresh = () => {
      if (wrap._mounted && !wrap.isConnected) { subs.delete(refresh); return; }
      const has = items.length > 0;
      st.textContent = has ? `${items.length.toLocaleString('en-US')} รายการ · อัปเดต ${fmtDate(meta.importedAt)}` : 'ยังไม่ได้นำเข้าไฟล์';
      st.classList.toggle('empty', !has); q.disabled = !has; scanBtn.disabled = !has; clr.hidden = !has;
      q.placeholder = has ? 'พิมพ์ชื่อ / รหัส หรือยิงเครื่องสแกนบาร์โค้ด' : 'นำเข้าไฟล์ stock (.xlsx) ก่อน แล้วจึงค้นหา/สแกนได้';
    };
    subs.add(refresh); refresh(); wrap._mounted = true;

    const pick = (it) => { q.value = ''; sug.hidden = true; sug.innerHTML = ''; onPick(it); };
    const showSuggest = () => {
      const res = search(q.value);
      sug.innerHTML = ''; sug.hidden = !q.value.trim();
      if (!res.length && q.value.trim()) { const d = document.createElement('div'); d.className = 'stock-none'; d.textContent = 'ไม่พบสินค้า'; sug.appendChild(d); return; }
      res.forEach((it) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'stock-item';
        const n = document.createElement('span'); n.textContent = it.n; const c = document.createElement('small'); c.textContent = it.c;
        b.append(n, c); b.onclick = () => pick(it); sug.appendChild(b);
      });
    };
    q.oninput = showSuggest;
    q.onkeydown = (e) => {                                    // handheld scanners type the code then press Enter
      if (e.key !== 'Enter') return; e.preventDefault();
      const v = q.value.trim(); if (!v) return;
      const it = lookupScan(v) || search(v, 1)[0];
      if (it) pick(it); else toast && toast('ไม่พบ "' + v + '" ในไฟล์ stock');
    };
    scanBtn.onclick = () => startScan(pick, null);
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      try { toast && toast('กำลังนำเข้า…', 60000); const n = await importFile(f); toast && toast('นำเข้าแล้ว ' + n.toLocaleString('en-US') + ' รายการ'); }
      catch (e) { console.error(e); toast && toast('นำเข้าไม่สำเร็จ'); alert(e.message || 'นำเข้าไม่สำเร็จ'); }
      file.value = '';
    };
    clr.onclick = async () => { if (confirm('ลบข้อมูล stock ที่เก็บไว้ในเครื่องนี้?')) await clearAll(); };
    return wrap;
  }

  return { init, card, search, lookupScan, importFile, get count() { return items.length; } };
})();
document.addEventListener('DOMContentLoaded', () => StockUI.init());
