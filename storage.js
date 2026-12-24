// Storage — shows what this app keeps in THIS browser (History projects, other History items, cache files) and lets you clean it.
// Opens from the STORAGE button in the header. Nothing is deleted until you tick items and press the Clean button.
// Read-only scan: History's database is only read (never created) from here; deleting uses the same database History writes to.
(function () {
  'use strict';
  const HIST_DB = 'neoyangon_history_v1', HIST_STORE = 'items';
  const VOICE_RE = /nara|voice|model|onnx|tts|piper|vits|wasm/i; // cache names that look like downloaded voices / models (kept un-ticked)
  const TOOL_NAME = { transcribe: 'Media→SRT', translate: 'SRT ဘာသာပြန်', tts: 'စာသား→အသံ', recap: 'AI Recap' };
  const S = { scanning: false, busy: false, groups: [], open: {}, est: null, msg: '', seq: 0 };

  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function parts(b) {
    b = Math.max(0, +b || 0);
    if (b < 1024) return [String(Math.round(b)), 'B'];
    const u = ['KB', 'MB', 'GB', 'TB']; let i = -1; do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
    return [b >= 100 || i === 0 ? String(Math.round(b)) : b.toFixed(b >= 10 ? 1 : 2).replace(/\.?0+$/, ''), u[i]];
  }
  const fmt = b => parts(b).join(' ');

  // ---------------- measuring ----------------
  function sizeOf(v, d) {
    d = d || 0; if (v == null) return 0;
    if (typeof Blob !== 'undefined' && v instanceof Blob) return v.size;
    if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) return v.byteLength;
    const t = typeof v; if (t === 'string') return v.length; if (t === 'number' || t === 'boolean') return 8;
    if (t === 'object') {
      if (d > 3) { try { return JSON.stringify(v).length; } catch (e) { return 0; } }
      let n = 0; for (const k in v) n += sizeOf(v[k], d + 1); return n;
    }
    return 0;
  }
  function histAll() { // read every History record WITHOUT creating the database
    return new Promise(ok => {
      let r; try { r = indexedDB.open(HIST_DB); } catch (e) { return ok([]); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { /* ignore */ } };
      r.onerror = () => ok([]);
      r.onsuccess = () => {
        const db = r.result; if (!db.objectStoreNames.contains(HIST_STORE)) { db.close(); return ok([]); }
        let q; try { q = db.transaction(HIST_STORE, 'readonly').objectStore(HIST_STORE).getAll(); } catch (e) { db.close(); return ok([]); }
        q.onsuccess = () => { db.close(); ok(q.result || []); }; q.onerror = () => { db.close(); ok([]); };
      };
    });
  }
  function histDelete(ids) {
    return new Promise((ok, no) => {
      let r; try { r = indexedDB.open(HIST_DB); } catch (e) { return no(e); }
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { /* ignore */ } };
      r.onerror = () => no(r.error || new Error('History database ဖွင့်မရပါ'));
      r.onsuccess = () => {
        const db = r.result; if (!db.objectStoreNames.contains(HIST_STORE)) { db.close(); return ok(); }
        const t = db.transaction(HIST_STORE, 'readwrite'), s = t.objectStore(HIST_STORE); ids.forEach(id => s.delete(id));
        t.oncomplete = () => { db.close(); ok(); }; t.onerror = t.onabort = () => { db.close(); no(t.error || new Error('ဖျက်မရပါ')); };
      };
    });
  }
  async function cacheList(tick) {
    if (!('caches' in window)) return [];
    let names = []; try { names = await caches.keys(); } catch (e) { return []; }
    const out = [];
    for (const name of names) {
      let size = 0, count = 0;
      try {
        const c = await caches.open(name), reqs = await c.keys(); count = reqs.length;
        for (const rq of reqs) {
          try {
            const res = await c.match(rq); if (!res) continue;
            const cl = +res.headers.get('content-length'); // read the size from the header first, so big voice files are not loaded into memory
            if (cl > 0) size += cl; else size += (await res.blob()).size;
          } catch (e) { /* one unreadable entry must not stop the scan */ }
        }
      } catch (e) { /* cache gone meanwhile */ }
      out.push({ name, size, count }); if (tick) tick(out);
    }
    return out;
  }

  // ---------------- scan ----------------
  async function scan() {
    const my = ++S.seq; S.scanning = true; S.groups = []; S.msg = ''; render();
    const recap = [], other = [];
    try {
      const rows = await histAll();
      rows.forEach(r => {
        const it = { id: 'h:' + r.id, kind: 'hist', rid: r.id, label: r.title || 'Untitled Project', sub: (TOOL_NAME[r.tool] || r.tool || '') + (r.meta ? ' · ' + r.meta : ''), size: sizeOf(r), on: false };
        (r.tool === 'recap' ? recap : other).push(it);
      });
    } catch (e) { S.msg = 'History ဖတ်မရပါ: ' + ((e && e.message) || e); }
    if (my !== S.seq) return;
    const bySize = (a, b) => b.size - a.size; recap.sort(bySize); other.sort(bySize);
    if (recap.length) S.groups.push({ id: 'recap', title: 'AI Recap projects', note: 'ဗီဒီယို · အသံ · Output ပါတယ် — ဖျက်ရင် ပြန်မရပါ', items: recap });
    if (other.length) S.groups.push({ id: 'other', title: 'History (တခြား tool များ)', note: 'Media→SRT · SRT ဘာသာပြန် · စာသား→အသံ', items: other });
    render();
    const cs = await cacheList(list => { if (my !== S.seq) return; S.partial = list.reduce((a, c) => a + c.size, 0); render(); });
    if (my !== S.seq) return; S.partial = 0;
    const app = [], voice = [];
    cs.forEach(c => { const it = { id: 'c:' + c.name, kind: 'cache', name: c.name, label: c.name, sub: c.count + ' files', size: c.size, on: !VOICE_RE.test(c.name) }; (VOICE_RE.test(c.name) ? voice : app).push(it); });
    app.sort(bySize); voice.sort(bySize);
    if (app.length) S.groups.push({ id: 'cache', title: 'Caches', note: 'App ရဲ့ cache ဖိုင်များ — ဖျက်လည်း လိုတဲ့အခါ ပြန်ဒေါင်းပေးပါတယ်', items: app });
    if (voice.length) S.groups.push({ id: 'voice', title: 'ဒေါင်းထားတဲ့ အသံ / model', note: 'ဖျက်ရင် ပြန်ဒေါင်းရမယ် (ဖိုင်ကြီးနိုင်ပါတယ်)', items: voice });
    try { if (navigator.storage && navigator.storage.estimate) S.est = await navigator.storage.estimate(); } catch (e) { S.est = null; }
    if (my !== S.seq) return; S.scanning = false; render();
  }

  // ---------------- selection ----------------
  const allItems = () => S.groups.reduce((a, g) => a.concat(g.items), []);
  const selected = () => allItems().filter(i => i.on);
  const sum = l => l.reduce((a, i) => a + i.size, 0);

  // ---------------- clean ----------------
  async function clean() {
    const sel = selected(); if (!sel.length || S.busy || S.scanning) return;
    const risky = sel.filter(i => i.kind === 'hist').length;
    if (risky && !confirm('ရွေးထားတဲ့ History / project ' + risky + ' ခုကို ဖျက်မလား? ဖျက်ပြီးရင် ပြန်မရနိုင်ပါ။')) return;
    S.busy = true; S.msg = ''; render(); let freed = 0, fail = 0;
    try { const ids = sel.filter(i => i.kind === 'hist').map(i => i.rid); if (ids.length) { await histDelete(ids); freed += sum(sel.filter(i => i.kind === 'hist')); } } catch (e) { fail++; S.msg = '✗ ' + ((e && e.message) || e); }
    for (const it of sel.filter(i => i.kind === 'cache')) { try { if (await caches.delete(it.name)) freed += it.size; else fail++; } catch (e) { fail++; } }
    S.busy = false; await scan(); S.msg = (S.msg ? S.msg + ' · ' : '') + '✓ ' + fmt(freed) + ' ရှင်းပြီး' + (fail ? ' (' + fail + ' ခု မရပါ)' : ''); render();
  }

  // ---------------- screen ----------------
  const css = document.createElement('style');
  css.textContent = '#stModal{position:fixed;inset:0;z-index:110;display:none;background:var(--bg);overflow:auto;color:var(--ink);-webkit-overflow-scrolling:touch}#stModal.open{display:block}#stModal [hidden]{display:none!important}' +
    '.st-sheet{max-width:640px;margin:0 auto;padding:14px 14px calc(110px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:14px}' +
    '.st-head{display:flex;align-items:center;gap:12px}.st-head h2{font-size:20px;font-weight:700}' +
    '.st-back{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:var(--card);border:1px solid var(--line);color:var(--ink);cursor:pointer;flex:none}' +
    '.st-ring{position:relative;width:min(64vw,260px);aspect-ratio:1;margin:8px auto 4px}.st-ring svg{width:100%;height:100%;transform:rotate(-90deg)}' +
    '.st-ring .tr{fill:none;stroke:var(--line);stroke-width:10}.st-ring .pg{fill:none;stroke:url(#stGrad);stroke-width:10;stroke-linecap:round;transition:stroke-dashoffset .4s}' +
    '.st-ring.scan svg{animation:stSpin 1.4s linear infinite}@keyframes stSpin{to{transform:rotate(270deg)}}' +
    '.st-num{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.st-num b{font-size:46px;line-height:1;font-weight:800}.st-num b small{font-size:18px;font-weight:600;margin-left:4px;color:var(--mute)}.st-num em{font-style:normal;margin-top:8px;font-size:11px;letter-spacing:.18em;color:var(--mute);font-weight:700}' +
    '.st-bar{display:flex;justify-content:space-between;align-items:center;font-size:12px;letter-spacing:.14em;font-weight:700;color:var(--mute);margin-top:6px}.st-bar button{background:none;border:0;color:var(--b1);font-weight:700;letter-spacing:0;font-size:13px;padding:4px 2px;cursor:pointer}' +
    '.st-g{background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}' +
    '.st-row{display:flex;align-items:center;gap:12px;padding:14px;cursor:pointer}.st-row b{font-weight:600;font-size:14.5px;word-break:break-word}.st-row small{display:block;font-size:11.5px;color:var(--mute);margin-top:2px;word-break:break-word}.st-row .in{flex:1;min-width:0}.st-row .sz{font-size:13.5px;font-weight:600;white-space:nowrap}' +
    '.st-ck{flex:none;width:24px;height:24px;border-radius:7px;border:2px solid var(--tline);display:grid;place-items:center;color:#fff;font-size:12px;background:transparent}.st-ck.on{background:var(--grad);border-color:transparent}.st-ck.mix{background:var(--grad);border-color:transparent;opacity:.6}' +
    '.st-it{display:flex;align-items:center;gap:12px;padding:10px 14px 10px 22px;border-top:1px solid var(--line);cursor:pointer}.st-it .in{flex:1;min-width:0}.st-it b{font-weight:500;font-size:13.5px;word-break:break-word}.st-it small{display:block;font-size:11px;color:var(--mute)}.st-it .sz{font-size:12.5px;white-space:nowrap}' +
    '.st-chev{flex:none;color:var(--mute);font-size:12px;padding:6px}.st-note{font-size:11.5px;color:var(--mute);padding:0 14px 12px}' +
    '.st-empty{text-align:center;color:var(--mute);font-size:13.5px;padding:26px 8px}.st-est{font-size:11.5px;color:var(--mute);text-align:center}.st-msg{font-size:13px;text-align:center;font-weight:600}' +
    '.st-foot{position:fixed;left:0;right:0;bottom:0;padding:12px 14px calc(14px + env(safe-area-inset-bottom));background:linear-gradient(to top,var(--bg) 70%,rgba(0,0,0,0))}' +
    '.st-clean{display:block;width:100%;max-width:612px;margin:0 auto;padding:16px;border-radius:16px;background:var(--grad);color:#fff;font-weight:700;font-size:16px;box-shadow:0 8px 20px rgba(229,50,45,.28);cursor:pointer}.st-clean:disabled{background:var(--tint2);color:var(--mute);box-shadow:none;cursor:not-allowed}';
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'stModal'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Storage'); document.body.appendChild(root);

  const CIRC = 2 * Math.PI * 86;
  function groupHtml(g) {
    const on = g.items.filter(i => i.on).length, st = on === g.items.length ? 'on' : on ? 'mix' : '', open = !!S.open[g.id];
    return '<div class="st-g"><div class="st-row" data-g="' + esc(g.id) + '" data-a="gsel"><span class="st-ck ' + st + '">' + (st ? '<i class="fa-solid ' + (st === 'on' ? 'fa-check' : 'fa-minus') + '"></i>' : '') + '</span>' +
      '<div class="in"><b>' + esc(g.title) + '</b></div><span class="sz">' + esc(fmt(sum(g.items))) + '</span><span class="st-chev" data-g="' + esc(g.id) + '" data-a="gopen" role="button" tabindex="0" aria-label="ဖွင့်/ပိတ်"><i class="fa-solid fa-chevron-' + (open ? 'up' : 'down') + '"></i></span></div>' +
      (open ? '<div class="st-note">' + esc(g.note) + '</div>' + g.items.map(i => '<div class="st-it" data-i="' + esc(i.id) + '" data-a="isel"><span class="st-ck ' + (i.on ? 'on' : '') + '">' + (i.on ? '<i class="fa-solid fa-check"></i>' : '') + '</span><div class="in"><b>' + esc(i.label) + '</b><small>' + esc(i.sub) + '</small></div><span class="sz">' + esc(fmt(i.size)) + '</span></div>').join('') : '') + '</div>';
  }
  function render() {
    const sel = selected(), total = S.scanning ? (S.partial || 0) + sum(allItems().filter(i => i.kind === 'hist')) : sum(sel), p = parts(total), allOn = allItems().length && allItems().every(i => i.on);
    const frac = S.scanning ? 0.28 : (sel.length ? 1 : 0); // full ring when something is ready to clean
    root.innerHTML = '<div class="st-sheet"><div class="st-head"><button class="st-back" id="stBack" aria-label="Back"><i class="fa-solid fa-arrow-left"></i></button><h2>Storage</h2></div>' +
      '<div class="st-ring' + (S.scanning || S.busy ? ' scan' : '') + '"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="stGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5322d"/><stop offset="1" stop-color="#ff7a2f"/></linearGradient></defs><circle class="tr" cx="100" cy="100" r="86"/><circle class="pg" cx="100" cy="100" r="86" stroke-dasharray="' + CIRC.toFixed(2) + '" stroke-dashoffset="' + (CIRC * (1 - frac)).toFixed(2) + '"/></svg>' +
      '<div class="st-num"><b>' + esc(p[0]) + '<small>' + p[1] + '</small></b><em>' + (S.busy ? 'CLEANING' : S.scanning ? 'SCANNING' : sel.length ? 'READY TO CLEAN' : 'NOTHING SELECTED') + '</em></div></div>' +
      (S.msg ? '<div class="st-msg">' + esc(S.msg) + '</div>' : '') +
      '<div class="st-bar"><span>WHAT TO CLEAN</span>' + (S.groups.length && !S.scanning ? '<button id="stAll" type="button">' + (allOn ? 'Unselect all' : 'Select all') + '</button>' : '') + '</div>' +
      (S.groups.length ? S.groups.map(groupHtml).join('') : '<div class="st-empty">' + (S.scanning ? 'စစ်နေသည်...' : 'ရှင်းစရာ မရှိပါ') + '</div>') +
      (S.est && S.est.usage != null ? '<div class="st-est">Browser ကသုံးထားတာ ' + esc(fmt(S.est.usage)) + (S.est.quota ? ' / ' + esc(fmt(S.est.quota)) : '') + ' (ဒီ app ရဲ့ အခြား data အားလုံးပါ)</div>' : '') +
      '</div><div class="st-foot"><button class="st-clean" id="stClean" type="button"' + (!sel.length || S.scanning || S.busy ? ' disabled' : '') + '>' + (S.busy ? 'ရှင်းနေသည်...' : 'Clean ' + esc(fmt(sum(sel)))) + '</button></div>';
  }
  root.addEventListener('click', e => {
    if (e.target.closest('#stBack')) return close();
    if (e.target.closest('#stClean')) return clean();
    if (e.target.closest('#stAll')) { const on = !allItems().every(i => i.on); allItems().forEach(i => { i.on = on; }); return render(); }
    const o = e.target.closest('[data-a="gopen"]'); if (o) { S.open[o.dataset.g] = !S.open[o.dataset.g]; return render(); }
    const g = e.target.closest('[data-a="gsel"]'); if (g) { const gr = S.groups.find(x => x.id === g.dataset.g); if (gr) { const on = !gr.items.every(i => i.on); gr.items.forEach(i => { i.on = on; }); render(); } return; }
    const it = e.target.closest('[data-a="isel"]'); if (it) { const i = allItems().find(x => x.id === it.dataset.i); if (i) { i.on = !i.on; render(); } }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-a="gopen"]')) { S.open[e.target.dataset.g] = !S.open[e.target.dataset.g]; render(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) close(); });

  function open() { root.classList.add('open'); S.open = {}; scan(); }
  function close() { S.seq++; root.classList.remove('open'); }
  const btn = document.getElementById('openStorageBtn'); if (btn) btn.addEventListener('click', open);
  window.StorageManager = { open, close, scan };
})();
