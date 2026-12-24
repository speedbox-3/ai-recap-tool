// Auto-save / auto-resume for every tool tab (Media→SRT, SRT ဘာသာပြန်, စာသား→အသံ, AI Recap, Episode).
// What you type / choose in each tab is saved in THIS browser (IndexedDB) a few seconds after you change it, and is put back
// automatically when the page is refreshed or opened again — including the tab you were on and (for AI Recap) the project and step.
// Never copied here: API keys, passwords and chosen files. (The AI Recap project itself — video, text, voice — is kept by History.)
(function () {
  'use strict';
  const DB_NAME = 'neoyangon_autosave_v1', STORE = 'kv', HIST_DB = 'neoyangon_history_v1';
  const VIEWS = ['ttsView', 'translatorView', 'transcribeView', 'recapView', 'episodeView'];
  const SKIP_ID = /key|token|secret|passw|seek|progress/i;        // API keys, passwords, playback positions
  const SKIP_BOX = '#edBox, #keyModal, #histModal';                // the Step 1 clip editor keeps its own state in the project
  const SEL = VIEWS.map(v => '#' + v + ' input, #' + v + ' textarea, #' + v + ' select').join(',');
  const SAVE_MS = 4000, WATCH_MS = 15000, MAX_TEXT = 3000000;

  // ---------------- tiny key-value store ----------------
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open(DB_NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function kv(mode, fn) { const db = await idb(); return new Promise((ok, no) => { const t = db.transaction(STORE, mode), rq = fn(t.objectStore(STORE)); t.oncomplete = () => { db.close(); ok(rq && rq.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }); }
  const kvGet = k => kv('readonly', s => s.get(k)), kvSet = (k, v) => kv('readwrite', s => s.put(v, k)), kvDel = k => kv('readwrite', s => s.delete(k));

  // ---------------- what counts as "a setting" ----------------
  const skipType = t => ['file', 'password', 'button', 'submit', 'reset', 'image'].includes(t);
  function keyOf(el) {
    if (skipType(el.type) || el.closest(SKIP_BOX)) return null;
    const view = el.closest('[id$="View"]'); if (!view || !VIEWS.includes(view.id)) return null;
    let id = el.id || el.dataset.k || null;
    if (!id) { const cd = el.closest('.rs-cd[data-k]'); if (cd) id = 'cd:' + cd.dataset.k; }
    if (!id || SKIP_ID.test(id)) return null;
    return view.id + '|' + id + '|' + el.tagName.toLowerCase() + (el.type ? ':' + el.type : '');
  }
  function scan() { // [{ kk, el }] — duplicated keys get #2, #3 ... so every control has its own slot
    const seen = {}, out = [];
    document.querySelectorAll(SEL).forEach(el => { const k = keyOf(el); if (!k) return; seen[k] = (seen[k] || 0) + 1; out.push({ kk: seen[k] > 1 ? k + '#' + seen[k] : k, el }); });
    return out;
  }
  const valOf = el => (el.type === 'checkbox' || el.type === 'radio') ? !!el.checked : String(el.value).slice(0, MAX_TEXT);
  const activeTab = () => { const b = document.querySelector('.tab-btn.tab-active'); return b ? b.dataset.view || '' : ''; };
  const rs = () => window.RecapStudio || null;

  let ready = false, restoring = false, last = '', loaded = null, pendingRecap = false;
  const applied = new Set(), touched = new WeakSet();

  function snapshot() {
    const fields = {}; scan().forEach(({ kk, el }) => { fields[kk] = valOf(el); });
    const tiles = {}; document.querySelectorAll('#recapView .rs-tiles[data-k]').forEach(b => { if (b.closest(SKIP_BOX)) return; const on = b.querySelector('.rs-tile.on'); if (on) tiles[b.dataset.k] = on.dataset.v; });
    let extra = null, step = 0; try { if (rs()) { extra = rs().extra ? rs().extra() : null; step = rs().page ? rs().page() : 0; } } catch (e) { /* recap not ready */ }
    // keep saved values of controls that have not been created yet (e.g. a tab that builds itself later) so they are not lost
    if (loaded && loaded.fields) Object.keys(loaded.fields).forEach(k => { if (!(k in fields) && !applied.has(k)) fields[k] = loaded.fields[k]; });
    return { v: 1, tab: activeTab(), step, fields, tiles, extra };
  }
  async function save(force) {
    if (!ready || restoring) return;
    let st; try { st = snapshot(); } catch (e) { return; }
    const sig = JSON.stringify([st.tab, st.step, st.fields, st.tiles, st.extra]);
    if (!force && sig === last) return; last = sig; st.ts = Date.now();
    try { await kvSet('ui', st); } catch (e) { last = ''; }
  }

  // ---------------- put it back ----------------
  const fire = (el, n) => el.dispatchEvent(new Event(n, { bubbles: true }));
  function setVal(el, val) {
    if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked !== !!val) { el.checked = !!val; fire(el, 'input'); fire(el, 'change'); } return; }
    if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === val)) return; // that choice does not exist (any more)
    if (el.value === val) return;
    el.value = val; fire(el, 'input'); fire(el, 'change');
  }
  function restoreFields(st) {
    if (!st || !st.fields) return 0; let n = 0; restoring = true;
    try {
      scan().forEach(({ kk, el }) => { if (applied.has(kk) || touched.has(el) || !(kk in st.fields)) return; applied.add(kk); try { setVal(el, st.fields[kk]); n++; } catch (e) { /* one bad control must not stop the rest */ } });
      Object.keys(st.tiles || {}).forEach(k => {
        const key = 'tile|' + k; if (applied.has(key)) return;
        const box = document.querySelector('#recapView .rs-tiles[data-k="' + k + '"]'); if (!box || touched.has(box)) return;
        const t = [...box.querySelectorAll('.rs-tile')].find(x => x.dataset.v === st.tiles[k]); applied.add(key);
        if (t && !t.classList.contains('on')) { t.click(); n++; }
      });
    } finally { restoring = false; }
    return n;
  }

  // AI Recap project: latest record of History (read-only here; History itself writes it)
  function latestRecap() {
    return new Promise(ok => {
      let r; try { r = indexedDB.open(HIST_DB); } catch (e) { return ok(null); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { /* ignore */ } }; // never create History's database from here
      r.onerror = () => ok(null);
      r.onsuccess = () => {
        const db = r.result; if (!db.objectStoreNames.contains('items')) { db.close(); return ok(null); }
        const q = db.transaction('items', 'readonly').objectStore('items').getAll();
        q.onsuccess = () => { db.close(); ok((q.result || []).filter(x => x.tool === 'recap').sort((a, b) => b.ts - a.ts)[0] || null); };
        q.onerror = () => { db.close(); ok(null); };
      };
    });
  }
  let resuming = false, resumed = false;
  async function resumeRecap(st) {
    if (resumed || resuming || !rs() || !rs().restore || (rs().isEmpty && !rs().isEmpty())) return false;
    resuming = true;
    try {
      const rec = await latestRecap(); if (!rec) return false;
      await rs().restore(rec); resumed = true;
      if (st && st.extra && rs().applyExtra) await rs().applyExtra(st.extra);
      restoreFields(st);
      toast('✓ ပြီးခဲ့တဲ့ AI Recap project ကို ပြန်ဖွင့်ပြီး');
      return true;
    } catch (e) { console.warn('Auto-resume failed', e); return false; }
    finally { resuming = false; }
  }

  // ---------------- small notice with a way out ----------------
  function toast(msg) {
    try {
      let t = document.getElementById('asToast'); if (t) t.remove();
      t = document.createElement('div'); t.id = 'asToast'; t.setAttribute('role', 'status');
      t.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:60;max-width:520px;margin:0 auto;padding:10px 14px;border-radius:14px;background:#1d1715;color:#fff;font-size:13px;display:flex;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 8px 24px rgba(0,0,0,.4)';
      const s = document.createElement('span'); s.textContent = msg; const b = document.createElement('b'); b.textContent = 'အသစ်စမယ်'; b.setAttribute('role', 'button'); b.tabIndex = 0; b.style.cssText = 'color:#ffb38a;cursor:pointer;white-space:nowrap';
      const fresh = async () => { try { await kvDel('ui'); } catch (e) { /* nothing saved */ } location.reload(); };
      b.addEventListener('click', fresh); b.addEventListener('keydown', e => { if (e.key === 'Enter') fresh(); });
      t.append(s, b); document.body.appendChild(t); setTimeout(() => t.remove(), 7000);
    } catch (e) { /* cosmetic only */ }
  }

  // ---------------- wiring ----------------
  // mark what the PERSON touched, so a late restore never overwrites something they have just changed
  ['input', 'change', 'click'].forEach(n => document.addEventListener(n, e => {
    if (!e.isTrusted) return; const t = e.target; if (!t || !t.closest) return;
    touched.add(t); const box = t.closest('.rs-tiles[data-k]'); if (box) touched.add(box);
    clearTimeout(wire.t); wire.t = setTimeout(() => save(false), 700);
  }, true));
  const wire = { t: 0 };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { save(true); flushRecap(); } });
  window.addEventListener('pagehide', () => { save(true); });
  setInterval(() => { if (document.visibilityState === 'visible') save(false); }, SAVE_MS);

  // History saves the heavy AI Recap project ~2.5 s after a step / edit; also save it right away when the page is hidden
  function hookHistory() {
    const H = window.History2; if (!H || H.__as || typeof H.recapDirty !== 'function') return;
    const od = H.recapDirty; H.recapDirty = function () { pendingRecap = true; return od.apply(this, arguments); }; H.__as = true;
  }
  function flushRecap() {
    if (!pendingRecap || !rs() || !window.History2 || !History2.add) return; pendingRecap = false;
    try { rs().snapshot().then(r => { if (r) History2.add(r); }).catch(() => { pendingRecap = true; }); } catch (e) { pendingRecap = true; }
  }

  async function boot() {
    hookHistory();
    let st = null; try { st = await kvGet('ui'); } catch (e) { /* no storage */ }
    loaded = st;
    if (st) {
      let n = restoreFields(st);
      if (st.tab && st.tab !== activeTab()) { const b = document.querySelector('.tab-btn[data-view="' + st.tab + '"]'); if (b) { b.click(); n++; } }
      if (st.tab === 'recap') { await resumeRecap(st, false); if (st.step && rs() && rs().go) rs().go(st.step); } // back to the project AND the step page you were on
      else { // only load the (large) project when the Recap tab is opened
        const b = document.getElementById('tabRecapBtn');
        if (b) b.addEventListener('click', () => { resumeRecap(st, false); }, { once: true });
      }
      if (st.extra && rs() && rs().applyExtra && !resumed) { try { await rs().applyExtra(st.extra); } catch (e) { /* ignore */ } }
      if (n && !resumed) toast('✓ ပြီးခဲ့တဲ့ အလုပ်ကို ပြန်ဖွင့်ပြီး');
    }
    ready = true;
    // tabs that build their screen later (Episode …): keep applying the saved values to new controls for a while
    if (st) {
      const mo = new MutationObserver(() => { clearTimeout(boot.m); boot.m = setTimeout(() => restoreFields(st), 250); });
      mo.observe(document.body, { childList: true, subtree: true }); setTimeout(() => mo.disconnect(), WATCH_MS);
      const ev = document.getElementById('episodeView'); // builds itself when first opened: watch it for as long as the page lives
      if (ev) new MutationObserver(() => { clearTimeout(boot.e); boot.e = setTimeout(() => restoreFields(st), 250); }).observe(ev, { childList: true, subtree: true });
    }
    save(true);
  }
  const start = () => setTimeout(boot, 400);
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);

  window.AutoSave = { save: () => save(true), clear: async () => { await kvDel('ui'); last = ''; }, state: () => snapshot() };
})();
