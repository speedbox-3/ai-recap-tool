// Text → Speech tab: voice picker sheet, same look and wording as Step 4 · Voice Over ("အသံ ရွေးပါ").
// Additive file: script.js and recap-studio.js are NOT changed. It drives the SAME controls Step 4 uses
// (voiceSelect + speedSlider), so a voice chosen here shows in Step 4 and the other way round.
// All class names start with "tvp-" so they cannot clash with Step 4's "vp-" styles.
// If anything here fails, the original dropdown is shown again.
(function () {
  'use strict';

  const LS_PITCH = 'neoyangon_tts_pitch';
  const SAMPLE = 'မင်္ဂလာပါ။ ဒီအသံလေးကို နားထောင်ကြည့်ပါ။';
  const EDGE_MM = { thiha: ['သီဟ (Thiha)', 'm'], nilar: ['နီလာ (Nilar)', 'f'] };
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: just not remembered */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fire = el => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const gName = g => (g === 'm' ? 'ယောက်ျား' : g === 'f' ? 'မိန်းမ' : '');
  const fmtPitch = p => (p >= 0 ? '+' : '') + p + 'Hz';

  const CSS = `
.tvp-card{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-radius:18px;cursor:pointer;text-align:left;color:#fff;font:inherit;background:var(--grad,linear-gradient(100deg,#e5322d,#ff7a2f));box-shadow:0 8px 22px rgba(229,50,45,.25)}
.tvp-card:focus-visible{outline:3px solid #22d3ee;outline-offset:2px}
.tvp-ic{flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.2)}
.tvp-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.tvp-tx b{font-size:16px;line-height:1.35}.tvp-tx small{font-size:12px;line-height:1.45;opacity:.92}
.tvp-sheet{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}.tvp-sheet[hidden]{display:none}
.tvp-box{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:var(--card,#fff);color:var(--ink,#222);border-radius:22px 22px 0 0;padding:16px 14px 14px;box-sizing:border-box;box-shadow:0 -10px 40px rgba(0,0,0,.35)}
html[data-theme="dark"] .tvp-box{background:var(--card,#14151c);color:var(--ink,#f2f2f5)}
.tvp-h{display:flex;align-items:baseline;justify-content:space-between;margin:0 2px 10px}.tvp-h b{font-size:17px}.tvp-h small{color:var(--mute,#888);font-size:12px}
.tvp-fb{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.tvp-chip{padding:7px 14px;border-radius:999px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:inherit;font-size:13px;font-weight:700;cursor:pointer}
.tvp-chip.on{background:var(--grad,linear-gradient(135deg,#e5322d,#ff7a2f));color:#fff;border-color:transparent}
.tvp-srch{margin-left:auto;width:38px;height:34px;display:grid;place-items:center;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:inherit;cursor:pointer}
.tvp-q{width:100%;box-sizing:border-box;margin:0 0 8px;padding:10px 12px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:inherit;font:inherit}.tvp-q[hidden]{display:none}
.tvp-list{max-height:34vh;overflow:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:12px;-webkit-overflow-scrolling:touch}
.tvp-row{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;border:1px solid var(--line,#e5ddd6);background:var(--tint,#faf6f2);cursor:pointer}.tvp-row.on{border-color:#e5322d;background:rgba(229,50,45,.12)}
.tvp-rad{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--mute,#999);display:grid;place-items:center;box-sizing:border-box}.tvp-row.on .tvp-rad{border-color:#e5322d;background:#e5322d;color:#fff;font-size:10px}
.tvp-in{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.tvp-in b{font-size:15px;line-height:1.35}.tvp-in small{color:var(--mute,#888);font-size:12px;line-height:1.35}
.tvp-t{display:inline-block;margin-right:6px;padding:1px 7px;border-radius:999px;background:rgba(127,127,127,.18);font-size:11px;font-weight:700}.tvp-t.n{background:rgba(89,212,106,.2);color:#2a9d4b}
.tvp-pl{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--line,#ddd);background:var(--card,#fff);color:inherit;cursor:pointer}.tvp-pl:disabled{opacity:.5}
.tvp-ctl{display:flex;align-items:center;gap:8px;margin:8px 0}.tvp-ctl.off{opacity:.4;pointer-events:none}.tvp-ctl>span{flex:none;width:50px;font-size:13px;color:var(--mute,#888)}.tvp-ctl input[type=range]{flex:1;min-width:0;accent-color:#ff7a2f}.tvp-ctl b{flex:none;min-width:58px;text-align:right;font-size:13px;color:#e5322d}
.tvp-st{flex:none;width:30px;height:30px;border-radius:50%;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:inherit;font-size:16px;line-height:1;cursor:pointer}
.tvp-hint{margin:2px 2px 8px;color:var(--mute,#888);font-size:12px;line-height:1.5}
.tvp-msg{min-height:16px;margin:4px 2px;color:var(--mute,#888);font-size:12px;line-height:1.5}
.tvp-btns{display:flex;gap:10px;margin-top:8px}.tvp-btns button{flex:1;padding:13px;border-radius:14px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:inherit;font:inherit;font-weight:800;cursor:pointer}.tvp-btns .pri{background:var(--grad,linear-gradient(135deg,#e5322d,#ff7a2f));color:#fff;border-color:transparent}`;

  let inited = false;
  function init() {
    if (inited) return;
    const sel = document.getElementById('voiceSelect'), host = document.getElementById('voicePickerHost'), speedEl = document.getElementById('speedSlider');
    if (!sel || !host || !sel.options.length) return;
    inited = true;

    const style = el('style'); style.textContent = CSS; document.head.appendChild(style);

    let pitch = parseInt(lsGet(LS_PITCH), 10); if (!isFinite(pitch)) pitch = 0; pitch = clamp(pitch, -50, 50);
    const st = { speed: 1, pitch: 0 };
    let cur = '', filter = 'all', pvBusy = false, pvAudio = null, pvUrl = null;

    // everything in the Voice dropdown, read the same way Step 4 reads it (♂/♀ names, Burmese Thiha/Nilar, Native tag)
    function voices() {
      return [...sel.options].map(o => {
        const id = o.value, txt = o.textContent.trim(); let g = '', name = txt, style2 = '', tag = 'Gemini', native = false;
        if (/^edge:/.test(id)) {
          const k = /thiha/i.test(id) ? 'thiha' : /nilar/i.test(id) ? 'nilar' : ''; tag = 'Edge'; native = true;
          if (k) { name = id.indexOf('@') < 0 ? EDGE_MM[k][0] : txt.replace(/\s*·\s*Edge TTS\s*$/i, ''); g = EDGE_MM[k][1]; } else name = txt.replace(/\s*·\s*Edge TTS\s*$/i, '');
        } else {
          const m = txt.match(/^([♂♀])\s*/);
          if (m) { g = m[1] === '♂' ? 'm' : 'f'; const p = txt.slice(m[0].length).split(' · '); name = p[0]; style2 = p.slice(1).join(' · '); }
          else { const p = txt.split(' · '); name = p[0]; style2 = p.slice(1).join(' · '); }
        }
        return { id, name, style: style2, g, tag, native };
      });
    }
    const speedNow = () => { const v = speedEl ? parseFloat(speedEl.value) : 1; return isFinite(v) && v > 0 ? v : 1; };
    const applyPitch = () => { if (typeof setEdgeProsody === 'function') setEdgeProsody(0, pitch); }; // only Edge voices read it

    // ---- the card ----
    const card = el('button', 'tvp-card'); card.type = 'button'; card.setAttribute('aria-haspopup', 'dialog');
    card.innerHTML = '<span class="tvp-ic"><i class="fa-solid fa-microphone"></i></span><span class="tvp-tx"><b></b><small></small></span><i class="fa-solid fa-chevron-down"></i>';
    host.appendChild(card);
    const cName = card.querySelector('b'), cSub = card.querySelector('small');
    function paintCard() {
      const c = voices().find(v => v.id === sel.value), isE = c && /^edge:/.test(c.id);
      cName.textContent = c ? c.name : 'အသံ ရွေးပါ';
      cSub.textContent = [c && gName(c.g), c && c.tag, 'Speed ' + speedNow().toFixed(1) + 'x', isE ? 'Pitch ' + fmtPitch(pitch) : ''].filter(Boolean).join(' · ');
    }

    // ---- the sheet ----
    const sheet = el('div', 'tvp-sheet'); sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'အသံ ရွေးပါ');
    sheet.innerHTML = `<div class="tvp-box">
      <div class="tvp-h"><b>အသံ ရွေးပါ</b><small data-r="cnt"></small></div>
      <div class="tvp-fb"><span class="tvp-chip on" data-f="all" role="button" tabindex="0">အားလုံး</span><span class="tvp-chip" data-f="m" role="button" tabindex="0">ယောက်ျား</span><span class="tvp-chip" data-f="f" role="button" tabindex="0">မိန်းမ</span><span class="tvp-srch" data-r="srch" role="button" tabindex="0" aria-label="ရှာမယ်"><i class="fa-solid fa-magnifying-glass"></i></span></div>
      <input class="tvp-q" data-r="q" type="text" placeholder="အသံနာမည် ရှာပါ..." hidden>
      <div class="tvp-list" data-r="list"></div>
      <div class="tvp-ctl"><span>Speed</span><button type="button" class="tvp-st" data-d="-1" data-k="sp" aria-label="Speed လျှော့">−</button><input data-r="sp" type="range"><button type="button" class="tvp-st" data-d="1" data-k="sp" aria-label="Speed တိုး">+</button><b data-r="spv"></b></div>
      <div class="tvp-ctl" data-r="pirow"><span>Pitch</span><button type="button" class="tvp-st" data-d="-1" data-k="pi" aria-label="Pitch လျှော့">−</button><input data-r="pi" type="range" min="-50" max="50" step="5"><button type="button" class="tvp-st" data-d="1" data-k="pi" aria-label="Pitch တိုး">+</button><b data-r="piv"></b></div>
      <p class="tvp-hint">Pitch က Thiha / Nilar (Edge) အသံမှာပဲ သက်ရောက်ပါတယ်။ Gemini အသံတွေမှာ Speed ပဲ ညှိလို့ရပါတယ်။</p>
      <p class="tvp-msg" data-r="msg"></p>
      <div class="tvp-btns"><button type="button" data-r="close">ပိတ်မယ်</button><button type="button" data-r="go" class="pri">ရွေးမယ်</button></div></div>`;
    document.body.appendChild(sheet);
    const q = s => sheet.querySelector('[data-r="' + s + '"]'), msg = t => { q('msg').textContent = t || ''; };

    function paintCtl() {
      q('spv').textContent = st.speed.toFixed(1) + 'x'; q('piv').textContent = fmtPitch(st.pitch);
      q('sp').value = st.speed; q('pi').value = st.pitch;
      q('pirow').classList.toggle('off', !/^edge:/.test(cur));
    }
    function paintList() {
      const text = q('q').value.trim().toLowerCase(), list = voices().filter(v => (filter === 'all' || v.g === filter) && (!text || (v.name + ' ' + v.style).toLowerCase().includes(text)));
      q('cnt').textContent = list.length + ' အသံ'; const box = q('list'); box.textContent = '';
      list.forEach(v => {
        const row = el('div', 'tvp-row' + (v.id === cur ? ' on' : '')); row.dataset.v = v.id; row.tabIndex = 0;
        row.innerHTML = '<span class="tvp-rad">' + (v.id === cur ? '<i class="fa-solid fa-check"></i>' : '') + '</span><div class="tvp-in"><b></b><small></small></div><button type="button" class="tvp-pl" aria-label="နမူနာ နားထောင်မယ်"><i class="fa-solid fa-play"></i></button>';
        row.querySelector('b').textContent = v.name;
        const sm = row.querySelector('small'); if (gName(v.g)) sm.appendChild(el('span', 'tvp-t', gName(v.g)));
        sm.appendChild(el('span', 'tvp-t' + (v.native ? ' n' : ''), v.native ? 'Native · ' + v.tag : v.tag));
        if (v.style) sm.appendChild(document.createTextNode(v.style));
        box.appendChild(row);
      });
      if (!list.length) box.appendChild(el('p', 'tvp-hint', 'ရှာလို့မတွေ့ပါ'));
    }
    function openSheet() {
      cur = sel.value; filter = 'all'; q('q').value = ''; q('q').hidden = true; msg('');
      sheet.querySelectorAll('.tvp-chip').forEach(c => c.classList.toggle('on', c.dataset.f === 'all'));
      const sp = q('sp'); sp.min = (speedEl && speedEl.min) || 0.5; sp.max = (speedEl && speedEl.max) || 2; sp.step = (speedEl && speedEl.step) || 0.1;
      st.speed = speedNow(); st.pitch = pitch; paintCtl(); paintList(); sheet.hidden = false;
      const on = sheet.querySelector('.tvp-row.on'); if (on) on.scrollIntoView({ block: 'center' });
    }
    function stopPv() {
      if (pvAudio) { try { pvAudio.pause(); } catch (e) { /* already stopped */ } pvAudio = null; }
      if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = null; }
    }
    function closeSheet() { stopPv(); sheet.hidden = true; }
    async function preview(id, btn) {
      if (pvBusy) return;
      if (typeof isGenerating !== 'undefined' && isGenerating) return msg('အသံထုတ်နေတုန်း နမူနာ မနားထောင်နိုင်ပါ — ပြီးမှ ပြန်နှိပ်ပါ');
      if (typeof synthesizeChunk !== 'function' || typeof createWavBlob !== 'function') return msg('✗ synthesizeChunk မတွေ့ပါ');
      pvBusy = true; stopPv(); msg('နမူနာ ထုတ်နေသည်...'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
      const edge = /^edge:/.test(id);
      try {
        try { if (typeof readTtsSettings === 'function') readTtsSettings(); } catch (e) { /* settings read is optional */ }
        if (typeof setEdgeProsody === 'function') setEdgeProsody(edge && typeof edgeRateFromSpeed === 'function' ? edgeRateFromSpeed(st.speed) : 0, edge ? st.pitch : 0); // Edge: speed goes into Microsoft's rate, like Generate does
        try { if (typeof ttsAborted !== 'undefined') ttsAborted = false; } catch (e) { /* not available */ }
        let r; try { r = await synthesizeChunk(SAMPLE, id); } finally { applyPitch(); }
        pvUrl = URL.createObjectURL(createWavBlob(r.pcmBuffer, r.sampleRate));
        pvAudio = new Audio(pvUrl); pvAudio.playbackRate = edge ? 1 : st.speed; pvAudio.addEventListener('ended', () => msg(''));
        await pvAudio.play(); msg('▶ နမူနာ ဖွင့်နေသည်');
      } catch (e) { msg('✗ ' + ((e && e.message) || e) + (edge ? ' (Edge Worker URL ထည့်ထားလား စစ်ပါ)' : ' (Gemini key ထည့်ထားလား စစ်ပါ)')); }
      finally { pvBusy = false; btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-play"></i>'; }
    }
    function apply() {
      if (cur && cur !== sel.value) { sel.value = cur; fire(sel); }       // script.js + Step 4 both listen to this
      if (speedEl) { speedEl.value = String(st.speed); fire(speedEl); }    // existing handler updates the 1.0x label + playback speed
      pitch = st.pitch; lsSet(LS_PITCH, String(pitch)); applyPitch(); paintCard();
    }

    card.addEventListener('click', openSheet);
    sheet.addEventListener('click', e => {
      if (e.target === sheet) return closeSheet();
      const chip = e.target.closest('.tvp-chip'); if (chip) { filter = chip.dataset.f; sheet.querySelectorAll('.tvp-chip').forEach(c => c.classList.toggle('on', c === chip)); return paintList(); }
      if (e.target.closest('[data-r="srch"]')) { const i = q('q'); i.hidden = !i.hidden; if (!i.hidden) i.focus(); return; }
      const stp = e.target.closest('.tvp-st');
      if (stp) {
        const d = +stp.dataset.d;
        if (stp.dataset.k === 'sp') { const sp = q('sp'); st.speed = clamp(Math.round((st.speed + d * (+sp.step || 0.1)) * 100) / 100, +sp.min, +sp.max); }
        else st.pitch = clamp(st.pitch + d * 5, -50, 50);
        return paintCtl();
      }
      const row = e.target.closest('.tvp-row'); if (!row) return;
      const pl = e.target.closest('.tvp-pl'); cur = row.dataset.v; paintList(); paintCtl();
      if (pl) { const nb = sheet.querySelector('.tvp-row.on .tvp-pl'); preview(row.dataset.v, nb || pl); }
    });
    q('sp').addEventListener('input', e => { st.speed = +e.target.value; paintCtl(); });
    q('pi').addEventListener('input', e => { st.pitch = +e.target.value; paintCtl(); });
    q('q').addEventListener('input', paintList);
    q('close').addEventListener('click', closeSheet);
    q('go').addEventListener('click', () => { apply(); closeSheet(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

    // keep the card right when Step 4 (or anything else) changes the voice / speed, and when Step 4 renames the Gemini voices on load
    ['input', 'change'].forEach(ev => { sel.addEventListener(ev, paintCard); if (speedEl) speedEl.addEventListener(ev, paintCard); });
    window.addEventListener('load', paintCard);
    // Pitch must be set right before every Generate (Step 4 resets it to 0 after its own runs)
    const gen = document.getElementById('generateBtn');
    if (gen) { gen.addEventListener('pointerdown', applyPitch, true); gen.addEventListener('click', applyPitch, true); }

    const old = sel.closest('.mb-4'); if (old) old.style.display = 'none'; // original dropdown is only hidden, not removed
    applyPitch(); paintCard();
  }

  function start() {
    try { init(); }
    catch (e) {
      console.error('tts-voice-picker:', e);
      const s = document.getElementById('voiceSelect'), b = s && s.closest('.mb-4'); if (b) b.style.display = '';
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('load', start); // second chance if the voice list was not filled yet
})();
