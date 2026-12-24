// Movie Recap Studio v2 — steps like the app. Every setting is LINKED to the matching tab:
// Transcribe = Media→SRT tab, Translate = SRT Translator tab (same prompt/engine), Voice Over = Text→Speech tab (Gemini + Edge Thiha/Nilar).
(function () {
  const root = document.getElementById('recapView');
  if (!root || typeof synthesizeChunk !== 'function') return;
  const old = root.querySelector('main'); if (old) old.style.display = 'none';
  const el = document.createElement('main'); el.className = 'rs'; root.appendChild(el);
  // ---- Icons: the page loads Font Awesome from cdnjs. With a VPN that address can fail (the red "LOAD FAIL" bar) and every icon is missing.
  // If the icons did not arrive after a few seconds, the same files are loaded from other addresses (jsdelivr, unpkg, then cdnjs again). ----
  (() => {
    const FA = ['https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.1/css/all.min.css', 'https://unpkg.com/@fortawesome/fontawesome-free@6.5.1/css/all.min.css', 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css'];
    const have = () => { // is there a style for the icon class?
      try {
        const t = document.createElement('i'); t.className = 'fa-solid fa-rocket'; t.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden'; el.appendChild(t);
        const ff = getComputedStyle(t).fontFamily || '', ct = getComputedStyle(t, '::before').content || ''; t.remove();
        return /Font Awesome/i.test(ff) && ct !== '' && ct !== 'none' && ct !== 'normal';
      } catch (e) { return true; }
    };
    let k = 0, tries = 0;
    const add = () => {
      if (k >= FA.length) return;
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FA[k++]; l.dataset.rsFa = '1';
      const next = () => { l.remove(); add(); };
      l.onerror = next;
      l.onload = () => { try { document.fonts.load('900 1em "Font Awesome 6 Free"').then(f => { if (!f || !f.length) next(); }, next); } catch (e) { /* no font API: keep this one */ } };
      document.head.appendChild(l);
    };
    const watch = () => { if (have()) return; if (++tries < 4) { setTimeout(watch, 1500); return; } add(); };
    setTimeout(watch, 1500);
  })();
  let fsBox = null; // the full-screen preview overlay (the player is moved there, so $ must look inside it too)
  const $ = s => el.querySelector(s) || (fsBox && fsBox.querySelector(s)), $$ = s => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const opt = (v, t) => `<option value="${v}">${t}</option>`;
  const fmtT = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const STEPS = ['Video Import', 'Transcription', 'Translation', 'Voice Over', 'Render'];
  // ---- Subtitles mode (Menu › Subtitles): video in → video out with Burmese subtitles burned in. Step 4 (Voice Over) is skipped and the original sound stays. ----
  const MODE_KEY = 'neoyangon_recap_mode';
  let MODE = safeLsGet(MODE_KEY) === 'subs' ? 'subs' : 'recap';
  const SUBS = () => MODE === 'subs';
  const stepAfter = n => SUBS() && n === 3 ? 5 : n + 1; // Subtitles mode: Step 3 → Step 5
  const SUBS_NOTE = 'Subtitles mode — ဗီဒီယိုက မူရင်းအသံအတိုင်း ထွက်ပြီး မြန်မာစာတန်းကို ဗီဒီယိုထဲ ထည့်ပေးပါမယ် (Voice Over မပါပါ)။ SUBTITLE tab မှာ font / အရောင် / အနေအထား ညှိပြီး Start render နှိပ်ပါ။ Render ပြီးတဲ့အထိ ဒီစာမျက်နှာကို ဖွင့်ထားပါ။';
  const ST = { file: null, url: '', dur: 0, w: 0, h: 0, subs: [], mixed: null, cues: [], plan: [], done: {}, srcDur: 0, clips: [], subSig: null, keep: false, keepInfo: null, stash: null, subCuesSig: null };
  const S = { ratio: '16:9', rot: '0', rotf: 0, size: '720', quality: (v => (['small', 'balanced', 'high'].includes(v) || (/^c:\d+(\.\d)?$/.test(v || '') && +v.slice(2) >= 0.3 && +v.slice(2) <= 30)) ? v : 'balanced')(safeLsGet('neoyangon_recap_quality')), mx: 0, my: 0, zoom: 100, fill: 'blur', fillOp: 100, fillBlur: 50, fillBg: '#000000', fillImg: null, mirror: 'off', fb: '0', fbColor: '#ffd34d', fbW: 0.7, fbGap: 1.6, fbV: 'none', fastBoost: (v => (/^\d+(\.\d)?$/.test(v || '') && +v >= 1 && +v <= 16) ? v : '3')(safeLsGet('neoyangon_recap_fastboost')), fastFps: (v => (v === 'auto' || (/^\d+$/.test(v || '') && +v >= 5 && +v <= 120)) ? v : 'auto')(safeLsGet('neoyangon_recap_fastfps')), fastSr: (['44100', '32000', '22050'].includes(safeLsGet('neoyangon_recap_fastsr')) ? safeLsGet('neoyangon_recap_fastsr') : '32000'), fbVOp: 100, fu: '0', fuMir: '1', fuZoom: '1', fuSmart: '0', fuN: 3, fuInt: 4, fuDur: 2, fuPow: 1.15, fuSub: '0', fuSubStyle: 'yt', fuSubAt: 7.5, fuSubStay: 4.5, fuSubEvery: 0, fuSubSize: 100, fuSubX: 8.7, fuSubY: 92, fz: '0', fzEvery: 10, fzDur: 1, fzPow: 1.15, fzGr: 'out', fzBf: '0', fzBfLen: 1, fzBfPow: 1, grain: 0, hue: 0, look: 'none', sub: '1', subSize: 100, subY: 92, subX: 50, subFont: 'def', subColor: '#ffffff', subStroke: '#000000', subStrokeW: 4, subBg: 'none', subBgColor: '#000000', subBgOp: 70, subKaraoke: '0', subHi: '#ffd34d',
              keepLen: '0', kMode: 'mute', kBg: 100, kPad: 0.15, kMax: '1.5', orig: 0, musicVol: 0.15, autoSrt: '1', subBlurStr: 100, subBlurOp: 100, subBlurCor: 25, subBlurFea: 0, subBlurDef: 2, items: [], sel: -1, color: '#ffffff', txtFont: 'def', imgShape: 'circle', wm: '0', wmText: '', wmOp: 55, wmSpeed: 100, wmSize: 100, wmLogo: '0', wmLogoImg: null, la: '0', laFile: null, laAt: 3, laEvery: 0, laFrom: 0, laLen: 5, laSize: 100, laX: 50, laY: 25, laKey: 50, cover: null, coverDur: '0.5', coverFit: 'crop', coverTexts: [], cvSel: -1,
              cvStyle: { font: 'def', color: '#ffd34d', stroke: '#000000', strokeW: 5, size: 100, bg: 'none' } };
  Object.assign(S, { smart: '0', smSpd: 2, smMin: 1 }); // Step 4 · Smart Speed Recap (off by default)
  // ---- shared by the Step 5 SRT editor (5b) and drawPrev ----
  const X = { on: false, t: 0, pi: 0, sel: -1, undo: [], zoom: 40, playing: false };
  let xPage = () => {};
  let keepUI = () => {}; // Step 4 "keep the original length" status (set up further below)
  // SRT Edit / Render WITHOUT a voice-over: the (edited) video is the timeline, cue times = edited-video times, plan = one 1:1 piece.
  const noVo = () => !ST.mixed;
  function vplan() {
    if (!noVo() || !ST.file) return false;
    const d = edDur() || ST.dur || 0; if (!(d > 0)) return false;
    if (!ST.plan.length || (ST.vplanAuto && (ST.plan.length !== 1 || Math.abs(ST.plan[0].len - d) > 0.01))) { ST.plan = [{ o: 0, len: d, va: 0, vb: d }]; ST.vplanAuto = true; }
    return ST.plan.length > 0;
  }
  const xText = () => { const c = ST.cues.find(q => X.t >= q.a && X.t < q.b); return c ? c.text : ''; };
  const x_srtT = t => { const ms = Math.round(Math.max(0, t) * 1000), p = (n, l = 2) => String(n).padStart(l, '0'); return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + ',' + p(ms % 1000, 3); };
  const x_toSrt = cs => cs.map((c, i) => (i + 1) + '\n' + x_srtT(c.a) + ' --> ' + x_srtT(c.b) + '\n' + c.text + '\n').join('\n');
  // Blur sliders (Strength / Opacity / Corner / Feather): [key, label, default]
  const BLUR_ROWS = [['Str', 'Strength', 100], ['Op', 'Opacity', 100], ['Cor', 'Corner', 25], ['Fea', 'Feather', 0]];
  const blurRow = (attr, label, val, out) => `<div class="rs-sr"><span>${label}</span><input type="range" ${attr} min="0" max="100" step="1" value="${val}" aria-label="${label}"><b class="rs-pill" ${out}>${val}%</b></div>`;
  const tiles = (k, vals) => `<div class="rs-tiles" data-k="${k}">${vals.map(([v, t]) => `<div class="rs-tile" data-v="${v}" tabindex="0">${t}</div>`).join('')}</div>`;
  const rng = (k, label, min, max, step, val, u) => `<label>${label} <b data-o="${k}"></b><input type="range" data-k="${k}" data-u="${u || ''}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const cdots = k => `<div class="rs-cd" data-k="${k}">${['#ffffff', '#ffd34d', '#ff9f1c', '#ff5b5b', '#59d46a', '#22d3ee', '#4da3ff', '#e879f9', '#000000'].map(c => `<span data-c="${c}" style="background:${c}" tabindex="0"></span>`).join('')}<input type="color" aria-label="Custom colour"></div>`;
  const tkdots = `<div class="tk-cd" id="rsTkBg"><span data-c="none" title="မထည့်" tabindex="0"></span>${['#000000', '#1f2937', '#b91c1c', '#c2410c', '#ca8a04', '#15803d', '#0e7490', '#1d4ed8', '#6d28d9', '#be185d', '#ffffff'].map(c => `<span data-c="${c}" style="background:${c}" tabindex="0"></span>`).join('')}<input type="color" value="#000000" aria-label="Custom colour"></div>`;
  // ---- render quality presets: video bits per pixel per frame at 30 fps (the old fixed 720p value was ~4 Mbps = 182 MB for 6:14) ----
  const QUAL = { small: { bpp: 0.04, ab: 96e3 }, balanced: { bpp: 0.065, ab: 96e3 }, high: { bpp: 0.11, ab: 128e3 } };
  const qOf = () => (/^c:/.test(S.quality) ? { mbps: +S.quality.slice(2), ab: 128e3 } : (QUAL[S.quality] || QUAL.balanced)); // custom = "c:<Mbps>" typed in the box
  const vBits = (W, H) => { const q = qOf(); return Math.round(q.mbps ? clamp(q.mbps * 1e6, 0.3e6, 30e6) : clamp(W * H * 30 * q.bpp, 0.5e6, 14e6)); };
  function showQEst() {
    const n = $('#rsQEst'); if (!n) return;
    const [W, H] = dims({ 480: 854, 720: 1280, 1080: 1920, 1440: 2560, 2160: 3840 }[S.size] || 1280), bits = vBits(W, H) + qOf().ab, sec = ST.mixed ? ST.mixed.duration : (ST.file ? edDur() : 0);
    n.textContent = 'ခန့်မှန်း bitrate ≈ ' + (bits / 1e6).toFixed(1) + ' Mbps' + (sec ? ' · ဖိုင်ဆိုဒ် ≈ ' + Math.round(bits * sec / 8 / 1e6) + ' MB (' + fmtT(sec) + ')' : ' · Voice Over ပြီးရင် ဖိုင်ဆိုဒ် ခန့်မှန်းပြမယ်');
  }
  const sel = (k, label, vals) => `<label>${label}<select class="rs-in" data-k="${k}">${vals.map(([v, t]) => opt(v, t)).join('')}</select></label>`;

  // LOOK > Filter presets (CSS filter strings: same result in preview, thumbnails and final render)
  const FILTERS = [
    ['none', 'None', ''], ['warm', 'Warm', 'sepia(.3) saturate(1.25)'], ['cool', 'Cool', 'sepia(.25) hue-rotate(165deg) saturate(.9) brightness(1.03)'], ['vivid', 'Vivid', 'saturate(1.6) contrast(1.12)'],
    ['film', 'Film', 'sepia(.18) contrast(.94) saturate(.85) brightness(1.04)'], ['soft', 'Soft', 'contrast(.86) brightness(1.09) saturate(.92)'], ['moody', 'Moody', 'contrast(1.28) brightness(.82) saturate(.82)'], ['bw', 'B&W', 'grayscale(1) contrast(1.05)'],
    ['rich', 'Rich Color', 'saturate(1.38) contrast(1.18) brightness(.97)'], ['moonshine', 'Moonshine', 'sepia(.35) hue-rotate(140deg) saturate(.75) brightness(1.08)'], ['clear', 'Clear', 'contrast(1.1) brightness(1.07) saturate(1.1)']
  ];

  el.innerHTML = `
  <div id="rsList">
    <video id="rsInV" controls playsinline hidden></video>
    <div class="rs-mt rs-modebar" id="rsModeBar"><span role="button" tabindex="0" data-md="recap">AI Recap</span><span role="button" tabindex="0" data-md="subs">Subtitles</span></div>
    <p class="rs-note" id="rsModeNote" style="display:none"></p>
    <div class="rs-steps2">${STEPS.map((n, i) => `<div class="rs-step" data-s="${i + 1}" tabindex="0"><span class="rs-ck">${i + 1}</span><div class="rs-st"><b>${n}</b><small></small></div><span class="rs-tp" hidden><i class="fa-solid fa-clock"></i><em></em></span><span class="rs-badge">Pending</span></div>`).join('')}</div>
  </div>
  <div id="rsPage" hidden>
    <div class="rs-ph"><div id="rsBack" class="rs-back" tabindex="0"><i class="fa-solid fa-arrow-left"></i></div><b id="rsPT"></b></div>
    <section class="rs-card holo-glass" data-p="1"><input id="rsFile" class="rs-in" type="file" accept="video/*,audio/*"><div id="rsChips" class="rs-chips"><span>ဗီဒီယို ရွေးပါ (MP4 / MOV / MKV)</span></div>
    <div id="edBox" class="ed" hidden>
      <div class="ed-stage"><video id="edV" playsinline preload="auto"></video></div>
      <div class="ed-bar"><b id="edT" class="ed-time">0:00.0 / 0:00</b><button type="button" id="edPP" class="ed-ic" aria-label="Play / Pause"><i class="fa-solid fa-play"></i></button><button type="button" id="edUn" class="ed-ic" aria-label="Undo"><i class="fa-solid fa-rotate-left"></i></button><button type="button" id="edRe" class="ed-ic" aria-label="Redo"><i class="fa-solid fa-rotate-right"></i></button></div>
      <div id="edTl" class="ed-tl"><div id="edTrack" class="ed-track"><div id="edTiles" class="ed-tiles"></div><div id="edClips" class="ed-clips"></div><div id="edRule" class="ed-rule"></div></div><div class="ed-ph"></div></div>
      <small id="edTh" class="ed-note"></small>
      <div class="ed-tools">
        <button type="button" class="ed-tb" data-e="split"><i class="fa-solid fa-scissors"></i><span>Split</span></button>
        <button type="button" class="ed-tb" data-e="del"><i class="fa-regular fa-trash-can"></i><span>Delete</span></button>
        <button type="button" class="ed-tb" data-e="vol"><i class="fa-solid fa-volume-high"></i><span>Volume</span></button>
        <button type="button" class="ed-tb" data-e="zo"><i class="fa-solid fa-magnifying-glass-minus"></i><span>Zoom −</span></button>
        <button type="button" class="ed-tb" data-e="zi"><i class="fa-solid fa-magnifying-glass-plus"></i><span>Zoom +</span></button>
      </div>
      <div id="edVol" class="ed-vol" hidden>
        <label>ရွေးထားတဲ့ clip ရဲ့ အသံ <b id="edVv">100%</b><input id="edVr" type="range" min="0" max="200" step="5" value="100"></label>
        <div class="ed-row"><button type="button" id="edMute" class="ed-sb">Mute</button><button type="button" id="edAll" class="ed-sb">Clip အားလုံးကို ထည့်မယ်</button></div>
        <label>မူရင်းအသံ Master <b id="edMv">0.00x</b><input id="edMr" type="range" min="0" max="1" step="0.05" value="0"></label>
      </div>
    </div>
    </section>
    <section class="rs-card holo-glass" data-p="2"><div class="rs-grid" id="rsTrSet"></div>
      <div class="rs-wt"><div><b>ဂဏန်းတွေ ပြင်ဆင်မယ်</b></div><label class="rs-sw"><input type="checkbox" id="rsTrAdvOn" aria-label="ဂဏန်းတွေ ပြင်ဆင်မယ်" autocomplete="off"><i></i></label></div>
      <div id="rsTrAdv" style="display:flex;flex-direction:column;gap:10px" hidden>
      <div class="rs-grid" id="rsTrNum"></div>
      <label>Cue အရှည် (စာလုံးရေ — ကိုယ်လိုသလို ရိုက်ထည့်ပါ)<input id="rsTrLen" class="rs-in" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="36" autocomplete="off"></label>
      <div class="rs-cuepre" id="rsTrPre">${[['14', 'တို'], ['24', 'အလယ်'], ['36', 'ရှည်'], ['50', 'အရှည်ဆုံး']].map(([v, t]) => `<div class="rs-tile" data-v="${v}" tabindex="0">${t} (${v})</div>`).join('')}</div>
      <p class="rs-note" id="rsTrCueNote">5 – 200 ကြား ဂဏန်း ရိုက်နိုင်ပါတယ်။ ဂဏန်းသေးရင် cue တိုတိုလေးတွေ၊ ကြီးရင် ရှည်ရှည်တွေ ထွက်ပါမယ်။</p>
      <label>စာတန်း နောက်ရွှေ့ချိန် (ms — စာတန်း စောနေရင် ဂဏန်းတိုးပါ၊ နောက်ကျနေရင် လျှော့ပါ)<input id="rsTrDelay" class="rs-in" type="text" inputmode="numeric" maxlength="5" placeholder="250" autocomplete="off"></label>
      </div>
      <label>Noise လျှော့မည် (စာမထုတ်ခင် အသံကို သန့်စင်ပေးတယ် — လေသံ / ဆူညံသံ များရင် စာမှား၊ အမှိုက်စာ လျော့စေတယ်)</label>
      <div class="rs-cuepre" id="rsTrNr"><div class="rs-tile" data-v="0" tabindex="0">ပိတ်</div><div class="rs-tile" data-v="1" tabindex="0">အနည်း</div><div class="rs-tile" data-v="2" tabindex="0">အလယ်</div><div class="rs-tile" data-v="3" tabindex="0">ပြင်း</div></div>
      <p class="rs-note" id="rsTrNrNote"></p>
      <button id="rsTr" class="rs-btn">စာထုတ်မည်</button>
      <div class="rs-tools"><button id="rsTrStop" class="rs-btn rs-stop" type="button" disabled>■ STOP</button><button id="rsTrResume" class="rs-btn" type="button" hidden>▶ RESUME (ဆက်လုပ်မည်)</button></div>
      <div class="rs-tools"><button id="rsTrTs" class="rs-btn">TIMESTAMP CHECK</button><button id="rsTrChk" class="rs-btn">CHECK COMPLETE</button><button id="rsTrRetry" class="rs-btn">RETRY MISSING</button><button id="rsTrNv" class="rs-btn">အသံမပါတဲ့ စာကြောင်း CHECK</button><button id="rsTrDl" class="rs-btn">Download</button><button id="rsTrCp" class="rs-btn">Copy</button></div>
      <div id="rsTrRep" class="rs-rep"></div>
      <div id="rsNvBox2" class="rs-nvbox" hidden><p class="rs-note nv-title"></p><div class="rs-tools"><button class="rs-btn rs-delbtn nv-all" type="button">အားလုံး ဖျက်မည်</button><button class="rs-btn nv-undo" type="button">↶ Undo</button></div><div class="rs-segs nv-list"></div></div>
      <div id="rsTrGaps" class="rs-gaps"><div class="rsg-head"><b>အသံရှိပြီး စာမပါတဲ့ အပိုင်းများ</b><button type="button" id="rsGapScan" class="rs-btn">အသံနဲ့ စစ်မည်</button></div><div id="rsGapList"></div></div>
      <div id="rsSegs2" class="rs-segs"></div></section>
    <section class="rs-card holo-glass" data-p="3"><div class="rs-grid" id="rsTlSet"></div>
      <div class="rs-mt" id="rsMode"><span role="button" tabindex="0" data-m="auto">Auto</span><span role="button" tabindex="0" data-m="manual">Manual</span></div>
      <div id="rsTlAuto"><button id="rsTl" class="rs-btn">ဘာသာပြန်မည်</button></div>
      <div id="rsTlManual" class="rs-few" hidden><h4 class="rs-h4">Manual import</h4>
        <div class="rs-wt" id="rsTlMoreRow"><div><b>Prompt အားလုံး ပြမယ်</b></div><label class="rs-sw"><input type="checkbox" id="rsTlMore" aria-label="Prompt အားလုံး ပြမယ်" autocomplete="off"><i></i></label></div>
        <label id="rsPartBox" hidden>Part<select id="rsPart" class="rs-in"></select></label>
        <div class="rs-links"><button id="rsCpTr" class="rs-btn">Translate prompt</button><button id="rsCpRt" class="rs-btn">Retell prompt</button><button id="rsCpSh" class="rs-btn">Short recap prompt</button><button id="rsCpDl" class="rs-btn">Dialogue prompt</button><button id="rsCpCa" class="rs-btn">Casual prompt</button><button id="rsCpCu" class="rs-btn">Custom prompt</button></div>
        <div class="rs-links"><button id="rsCpDe" class="rs-btn">Detailed prompt</button><button id="rsCpFa" class="rs-btn">Fast-paced prompt</button><button id="rsCpCi" class="rs-btn">Cinematic prompt</button><button id="rsCpEm" class="rs-btn">Emotional prompt</button><button id="rsCpDr" class="rs-btn">Dramatic prompt</button><button id="rsCpCo" class="rs-btn">Comedy prompt</button><button id="rsCpLi" class="rs-btn">Literal prompt</button><button id="rsCpEx" class="rs-btn">Explainer prompt</button><button id="rsCpHy" class="rs-btn">Hybrid prompt</button></div>
        <textarea id="rsCpTx" class="rs-in" rows="3" placeholder="Custom prompt အတွက် ကိုယ့်ညွှန်ကြားချက် ရေးပါ (ဥပမာ - ပိုပြင်းထန်တဲ့ အသံနဲ့ ပြောပါ / ဟာသပါအောင် ပြောပါ)"></textarea>
        <textarea id="rsPrompt" class="rs-in" rows="5" readonly hidden></textarea>
        <textarea id="rsPaste" class="rs-in" rows="6" placeholder="Paste JSON here"></textarea>
        <button id="rsImport" class="rs-btn" disabled>Import JSON</button></div>
      <div class="rs-tools"><button id="rsTlStop" class="rs-btn">STOP</button><button id="rsTlDl" class="rs-btn">Download</button><button id="rsTlCp" class="rs-btn">Copy</button></div>
      <h4 class="rs-h4">ဘာသာပြန်ပြီးမှ လုပ်မယ့်အချက်</h4>
      <div class="rs-tools"><button id="rsTlStrip" class="rs-btn">။ ၊ ! ? ဖယ်ရန် (STRIP)</button><button id="rsTlSpd" class="rs-btn">READING SPEED FIX</button><button id="rsTlTs" class="rs-btn">TIMESTAMP CHECK</button><button id="rsTlUn" class="rs-btn">ဘာသာမပြန်ရသေးတာ CHECK</button><button id="rsTlRetry" class="rs-btn">ကျန်တာပြန်ဘာသာပြန်ရန် (RETRY)</button><button id="rsTlNv" class="rs-btn">အသံမပါတဲ့ စာကြောင်း CHECK</button></div>
      <div id="rsNvBox" class="rs-nvbox" hidden><p class="rs-note nv-title"></p><div class="rs-tools"><button class="rs-btn rs-delbtn nv-all" type="button">အားလုံး ဖျက်မည်</button><button class="rs-btn nv-undo" type="button">↶ Undo</button></div><div class="rs-segs nv-list"></div></div>
      <div class="rs-wcard" id="rsRoleBar">
        <div class="rs-wt"><div><b>ယောက်ျား / မိန်းမ အသံ ခွဲရန်</b><small id="rsRoleCnt">Narrator 0 · ♂ ယောက်ျား 0 · ♀ မိန်းမ 0</small></div><label class="rs-sw"><input type="checkbox" id="rsRoleOpen" aria-label="ယောက်ျား / မိန်းမ အသံ ခွဲရန် ဖွင့်မယ်" autocomplete="off"><i></i></label></div>
        <div id="rsRoleBody" style="display:flex;flex-direction:column;gap:10px" hidden>
        <div class="rs-grid"><label>Chunk Size<input id="rsRoleChunk" type="number" min="1" step="1" inputmode="numeric" class="rs-in" placeholder="Auto"></label><label id="rsRolePartBox" hidden>Part<select id="rsRolePart" class="rs-in"></select></label></div>
        <div class="rs-links"><button id="rsRoleAi" class="rs-btn" type="button">AI နဲ့ ခွဲမယ်</button><button id="rsRoleCp" class="rs-btn" type="button">Prompt copy</button><button id="rsRoleClr" class="rs-btn" type="button">အားလုံး Narrator</button></div>
        <textarea class="rs-in" data-rolepaste rows="3" placeholder='Manual: ပြင်ပ AI ကပေးတဲ့ ["N","M","F", ...] ကို ဒီမှာ paste လုပ်ပါ'></textarea>
        <button id="rsRoleImp" class="rs-btn" type="button">Import roles</button>
        </div>
      </div>
      <div class="rs-wcard" id="rsCastBar">
        <div class="rs-wt"><div><b>ဇာတ်ကောင် ၈ မျိုး ခွဲရန် (ဇာတ်ကြောင်း / လူကြီး / ကလေး / ဇာတ်ကောင်)</b><small id="rsCastCnt">ဇာတ်ကြောင်း ♂ 0 · ဇာတ်ကြောင်း ♀ 0 · လူကြီး ♂ 0 · လူကြီး ♀ 0 · ၇ နှစ်ကလေး ♂ 0 · ၇ နှစ်ကလေး ♀ 0 · ဇာတ်ကောင် ♂ 0 · ဇာတ်ကောင် ♀ 0</small></div><label class="rs-sw"><input type="checkbox" id="rsCastOpen" aria-label="ဇာတ်ကောင် ၈ မျိုး ခွဲရန် ဖွင့်မယ်" autocomplete="off"><i></i></label></div>
        <div id="rsCastBody" style="display:flex;flex-direction:column;gap:14px" hidden>
        <div class="rs-grid"><label>Chunk Size<input id="rsCastChunk" type="number" min="1" step="1" inputmode="numeric" class="rs-in" placeholder="Auto"></label><label id="rsCastPartBox" hidden>Part<select id="rsCastPart" class="rs-in"></select></label></div>
        <div class="rs-links"><button id="rsCastAi" class="rs-btn" type="button">AI နဲ့ ၈ မျိုး ခွဲမယ်</button><button id="rsCastCp" class="rs-btn" type="button">Prompt copy</button><button id="rsCastClr" class="rs-btn" type="button">ဇာတ်ကောင် ခွဲထားတာ ရှင်းမယ်</button></div>
        <textarea class="rs-in" data-castpaste rows="3" placeholder='Manual: ပြင်ပ AI ကပေးတဲ့ [{"id":1,"code":"NM"},{"id":2,"code":"AF"}, ...] (သို့) ["NM","AF", ...] ကို ဒီမှာ paste လုပ်ပါ'></textarea>
        <button id="rsCastImp" class="rs-btn" type="button">Import ဇာတ်ကောင်</button>
        </div>
      </div>
      <div id="rsTlRep" class="rs-rep"></div><div id="rsSegs3" class="rs-segs"></div></section>
    <section class="rs-card holo-glass" data-p="4">
      <div class="rs-wcard rs-keep" id="rsKeep">
        <div class="rs-wt"><div><b>မူရင်း video အရှည်အတိုင်း ထုတ်မယ်</b><small>10 မိနစ် video → 10 မိနစ် ပြန်ထွက်မယ်</small></div><label class="rs-sw"><input type="checkbox" id="rsKeepOn" aria-label="မူရင်း video အရှည်အတိုင်း ထုတ်မယ်"><i></i></label></div>
        <div id="rsKeepBox" hidden>
          <p class="rs-note">• စကားပြောချိန် — မူရင်းအသံကို ဖယ်မယ်<br>• စကားမပြောချိန် — မူရင်း နောက်ခံအသံ / Effect ကို ဆက်ထားမယ်<br>• မြန်မာ Recap အသံကို မူရင်းစကားပြောတဲ့ အချိန်နေရာမှာ ထည့်မယ်</p>
          <h4 class="rs-h4">စကားပြောချိန် မူရင်းအသံ</h4>${tiles('kMode', [['mute', 'အသံပိတ် (သေချာ)'], ['cut', 'BGM ချန်ကြည့် (Stereo)']])}
          <p class="rs-note" id="rsKeepModeNote"></p>
          ${rng('kBg', 'နောက်ခံအသံ ပမာဏ', 0, 150, 5, 100, '%')}
          ${rng('kPad', 'စကားသံ အစ/အဆုံးမှာ အပိုဖယ်ချိန်', 0, 0.5, 0.05, 0.15, 's')}
          ${sel('kMax', 'မြန်မာအသံ ရှည်နေရင် အများဆုံး ဘယ်လောက် အမြန်ညှိမလဲ', [['1.3', '1.3x (သဘာဝ အကျဆုံး)'], ['1.5', '1.5x (အကြံပြု)'], ['1.75', '1.75x'], ['2', '2x']])}
          <div class="rs-wt"><div><b>SMART SPEED RECAP</b><small>စကားမပြောတဲ့ အပိုင်းကို အမြန်ကြည့်မယ်</small></div><label class="rs-sw"><input type="checkbox" id="rsSmartOn" aria-label="Smart Speed Recap"><i></i></label></div>
          <div id="rsSmartBox" hidden>
            <p class="rs-note">• 🔇 မူရင်းစကားသံ မပါတဲ့အပိုင်း — အောက်က x နဲ့ အမြန်ကြည့်မယ်<br>• 🔊 မူရင်းစကားသံ ပါတဲ့အပိုင်း — 1x ပုံမှန်<br>• 🎙️ မြန်မာ Narration — စကားပြောတဲ့နေရာမှာ ကိုက်အောင် ထည့်မယ် (video အရှည် မူရင်းထက် တိုသွားမယ်)</p>
            ${rng('smSpd', 'စကားမပြောတဲ့အပိုင်း အမြန်နှုန်း', 1.1, 3, 0.1, 2, 'x')}
            ${rng('smMin', 'ဒီအရှည်ထက် ကြာတဲ့ စကားမပြောအပိုင်းမှာပဲ မြန်မယ်', 0, 10, 0.5, 1, 's')}
          </div>
        </div>
        <p class="rs-note" id="rsKeepSt"></p>
      </div>
      <div class="rs-grid" id="rsVoSet"></div>
      <div class="rs-nara"><select id="rsNara" hidden>${opt('', '')}${opt('shoon', 'Shoon')}${opt('thazin', 'Thazin')}${opt('ko-banyar', 'Ko Banyar')}${opt('htet-myat', 'Htet Myat')}</select>
        <div class="nv-seg" id="nvSeg"><span data-m="off" role="button" tabindex="0">Voice Over</span><span data-m="nara" role="button" tabindex="0">Nara <small>အခမဲ့</small></span></div>
        <div id="nvBox" hidden>
          <button id="nvCard" class="nv-card" type="button"><span class="nv-ic"><i class="fa-solid fa-microphone"></i></span><span class="nv-tx"><b id="nvName">Nara voice ရွေးပါ</b><small id="nvSub"></small></span><i class="fa-solid fa-chevron-down"></i></button>
          <p class="nv-warn"><i class="fa-solid fa-triangle-exclamation"></i> Nara က ဖုန်းထဲမှာ run တာမို့ ဖုန်း နွေးလာနိုင်ပါတယ်</p>
          <p class="rs-note" id="rsNaraSt"></p>
          <div class="rs-links"><button id="rsNaraEng" class="rs-btn" type="button">Engine စစ်မည်</button></div>
          <p class="rs-note">Voice တစ်ခုကို ~181 MB တစ်ခါပဲ ဒေါင်းရပြီး ဖုန်းထဲ သိမ်းထားမယ်။ အင်္ဂလိပ်စာလုံးတွေ အသံမထွက်ပါ။ ဖုန်းအလိုက် အသံထုတ်ရတာ နှေးနိုင်တယ်။ Voice by Nara Mini v1 © Nara Audio (Apache-2.0) · browser port: SagaPyaw</p></div></div>
      <div class="rs-wt"><div><b>အသံ Setting ပြင်ဆင်မယ်</b></div><label class="rs-sw"><input type="checkbox" id="rsVoAdvOn" aria-label="အသံ Setting ပြင်ဆင်မယ်" autocomplete="off"><i></i></label></div>
      <div id="rsVoAdv" style="display:flex;flex-direction:column;gap:10px" hidden>
      <div class="rs-grid" id="rsVoNum"></div>
      ${sel('pause', 'စာကြောင်းကြား နားချိန်', [['0.18', 'ပုံမှန် (0.18s)'], ['0.30', 'ရှည် (0.3s)'], ['0.08', 'တို (0.08s)'], ['0.02', 'မထည့်']])}
      ${sel('natural', 'ဆက်ဖတ်ပေး (စာကြောင်းတိုတွေကို ပေါင်းဖတ် → လူပြောသလို)', [['1', 'On (အကြံပြု)'], ['0', 'Off']])}
      ${sel('warm', 'အသံ နွေးအောင် (EQ + compressor)', [['1', 'On'], ['0', 'Off']])}
      ${rng('vpitch', 'Pitch (Thiha / Nilar)', -30, 30, 1, 10, 'Hz')}
      </div>
      <div class="rs-wcard" id="rsRoles">
        <div class="rs-wt"><div><b>ယောက်ျား / မိန်းမ အသံ ခွဲမယ်</b><small id="rsRoleSum">Step 3 မှာ စာကြောင်းတွေကို ကျား/မ ခွဲပါ</small></div><label class="rs-sw"><input type="checkbox" id="rsRolesOn" aria-label="ယောက်ျား မိန်းမ အသံ ခွဲမယ်"><i></i></label></div>
        <div id="rsRolesBox" hidden>
          <p class="rs-note" id="rsRolesNote"></p>
          <label>♂ ယောက်ျား အသံ<select id="rsVoM" class="rs-in"></select></label>
          <label>♀ မိန်းမ အသံ<select id="rsVoF" class="rs-in"></select></label>
        </div>
      </div>
      <div class="rs-wcard" id="rsCast">
        <div class="rs-wt"><div><b>ဇာတ်ကောင် ၈ မျိုး အသံခွဲမယ်</b><small id="rsCastSum">Step 3 မှာ ဇာတ်ကောင် ၈ မျိုး ခွဲပါ</small></div><label class="rs-sw"><input type="checkbox" id="rsCastOn" aria-label="ဇာတ်ကောင် ၈ မျိုး အသံခွဲမယ်"><i></i></label></div>
        <div id="rsCastBox" hidden>
          <p class="rs-note">ဇာတ်ကောင်တစ်မျိုးချင်းစီအတွက် အသံနဲ့ Pitch (semitone) ကို သတ်မှတ်ပါ။ Pitch မြင့်ရင် အသံသေးပြီး နည်းနည်းမြန်လာတယ် (ကလေးအသံအတွက်)၊ နိမ့်ရင် အသံကြီးပြီး နည်းနည်းနှေးလာတယ် (လူကြီးအသံအတွက်)။ ဒီခလုတ်ဖွင့်ထားရင် အပေါ်က ကျား/မ ခွဲတာထက် ဒါကို ဦးစားပေးပါမယ်။</p>
          <div id="rsCastRows"></div>
          <button id="rsCastReset" class="rs-btn" type="button">Default ပြန်ထား</button>
        </div>
      </div>
      <div id="rsGen" class="vo-gen" hidden><div class="vo-gh"><b>Progress</b><span id="rsGenSt" class="vo-badge">Generating</span></div><div class="rs-bar"><i id="rsGenBar"></i></div><div class="vo-gl"><span id="rsGenLine"></span><span id="rsGenCnt"></span></div></div>
      <button id="rsVo" class="rs-btn">အသံထုတ်မည်</button><button id="rsStop" class="rs-btn rs-stop" type="button" hidden>■ Stop</button><button id="rsVoRetry" class="rs-btn" type="button" hidden>RETRY</button>
      <div id="rsPlayer" class="vo-player" hidden><button id="rsPl" class="vo-pl" type="button" aria-label="Play"><i class="fa-solid fa-play"></i></button><div class="vo-pi"><b id="rsPlName"></b><small id="rsPlSub"></small></div>
        <input id="rsPlSeek" type="range" min="0" max="1000" value="0"><div class="vo-pt"><span id="rsPlCur">0:00</span><span id="rsPlDur">0:00</span></div></div>
      <p class="rs-note" id="rsVoDone"></p>
      <button id="rsFinal" class="rs-btn" type="button" hidden>Choose Final Voice</button><div id="rsFinalBox" class="vo-final" hidden></div>
      <audio id="rsAudio" hidden></audio><div id="rsVoLinks" class="rs-links"></div></section>
    <section class="rs-card holo-glass" data-p="5">
      <div class="rs-prev"><canvas id="rsPrev" width="640" height="360"></canvas>
        <div class="rs-pc"><button id="rsPP" class="rs-ic" aria-label="Play"><i class="fa-solid fa-play"></i></button><input id="rsSeek" type="range" min="0" max="1000" value="0"><span id="rsT">0:00</span><button id="rsFsRot" class="rs-ic rsfs-only" type="button" aria-label="Rotate screen"><i class="fa-solid fa-rotate"></i></button><button id="rsFS" class="rs-ic" aria-label="Fullscreen"><i class="fa-solid fa-expand"></i></button></div></div>
      <div class="rs-panels">
        <div class="rs-panel" data-t="ratio"><h4 class="rs-h4">OUTPUT RATIO</h4>${tiles('ratio', [['16:9', '16:9'], ['9:16', '9:16'], ['1:1', '1:1'], ['orig', 'Original'], ['3:4', '3:4'], ['4:3', '4:3'], ['4:5', '4:5']])}</div>
        <div class="rs-panel" data-t="thumb" hidden><h4 class="rs-h4">THUMBNAIL</h4>
          <label>ဖုန်းထဲက Thumbnail ပုံ ရွေးပါ<input id="rsCover" class="rs-in" type="file" accept="image/*"></label>
          <div id="rsCoverBox" hidden><h4 class="rs-h4">THUMBNAIL ပေါ်မှာ စာရေးရန်</h4>
            <textarea id="rsCvText" class="rs-in" rows="2" placeholder="ဒီမှာ စာရိုက်ပါ..." aria-label="Thumbnail စာ"></textarea>
            <button id="rsCvNew" class="rs-btn" type="button" hidden>+ နောက်ထပ် စာတစ်ခု</button>
            <p class="rs-note">စာရိုက်တာနဲ့ ပုံပေါ်မှာ ပေါ်ပါမယ်။ စာကို လက်နဲ့ ဖိဆွဲပြီး နေရာရွှေ့ပါ။ ပြင်ချင်ရင် အဲဒီစာကို နှိပ်ပါ။</p>
            <div id="rsCvEdit" hidden>
              <label>Font<select id="rsCvFont" class="rs-in"></select></label>
              <h4 class="rs-h4">စာအရောင်</h4>${cdots('color').replace('class="rs-cd"', 'class="rs-cd cv-cd"')}
              <h4 class="rs-h4">အနားကွပ် အရောင်</h4>${cdots('stroke').replace('class="rs-cd"', 'class="rs-cd cv-cd"')}
              <label><span>စာအရွယ် <b data-cvo="size"></b></span><input type="range" data-cv="size" min="40" max="300" step="5" value="100"></label>
              <label><span>အနားကွပ် အထူ <b data-cvo="strokeW"></b></span><input type="range" data-cv="strokeW" min="0" max="10" step="1" value="5"></label>
              <label>စာနောက်ခံ<select id="rsCvBg" class="rs-in">${opt('none', 'မထည့်')}${opt('dark', 'အမည်း')}${opt('red', 'အနီ')}${opt('white', 'အဖြူ')}</select></label>
              <button id="rsCvDel" class="rs-btn rs-stop" type="button">ဒီစာ ဖျက်မည်</button></div>
            <h4 class="rs-h4">ဗီဒီယိုအစမှာ ပြမယ့် ကြာချိန်</h4>${tiles('coverDur', [['0.1', '0.1s'], ['0.5', '0.5s'], ['1', '1s'], ['2', '2s'], ['3', '3s']])}
            <h4 class="rs-h4">ပုံထည့်ပုံ</h4>${tiles('coverFit', [['crop', 'အပြည့် (ဖြတ်)'], ['fit', 'ပုံလုံး (Fit)']])}
            <button id="rsCoverDl" class="rs-btn" type="button">Thumbnail ဒေါင်းလုဒ် (.jpg)</button><button id="rsCoverDel" class="rs-btn rs-stop" type="button">Thumbnail ဖျက်မည်</button></div>
          <p class="rs-note">ရွေးထားတဲ့ပုံကို ဗီဒီယိုရဲ့ အစမှာ ထည့်ပေးပါမယ်။ အသံနဲ့ စာတန်းက ပုံပြပြီးမှ စပါမယ်။ YouTube / TikTok / Facebook မှာ Thumbnail သီးသန့် တင်ချင်ရင် .jpg ကို ဒေါင်းပြီး သုံးပါ။</p></div>
        <div class="rs-panel" data-t="size" hidden><h4 class="rs-h4">SIZE</h4>${tiles('size', [['480', '480p'], ['720', '720p'], ['1080', '1080p Full HD'], ['1440', '1440p 2K'], ['2160', '2160p 4K']])}</div>
        <div class="rs-panel" data-t="quality" hidden><h4 class="rs-h4">QUALITY</h4>${tiles('quality', [['small', 'Small'], ['balanced', 'Balanced'], ['high', 'High']])}<div class="rs-grid" style="margin-top:8px"><label>ကိုယ်တိုင်ထည့်ရန် Video bitrate (Mbps · 0.3 – 30)<input id="rsQualCustom" type="number" min="0.3" max="30" step="0.1" inputmode="decimal" class="rs-in" placeholder="ဥပမာ 2.5 — အလွတ်ထားရင် Balanced"></label></div>
          <p class="rs-note">Small = ဖိုင်အသေးဆုံး · ဖုန်းပေါ်မှာ ပေါ့ · မြန် &nbsp;|&nbsp; Balanced = အကြံပြု (ဖိုင်ဆိုဒ် သိသိသာသာ ကျ) &nbsp;|&nbsp; High = ပုံအကြည်ဆုံး · ဖိုင်ကြီး</p><p class="rs-note" id="rsQEst"></p></div>
        <div class="rs-panel" data-t="rotate" hidden><h4 class="rs-h4">ROTATE</h4>${tiles('rot', [['0', '0°'], ['90', '90°'], ['180', '180°'], ['270', '270°']])}${rng('rotf', 'Fine rotate', -45, 45, 1, 0, '°')}<button class="rs-btn" type="button" id="rsRotReset">Reset</button><p class="rs-note">90° / 180° / 270° = ဗီဒီယိုကို လှည့်ပေးမယ် (ဖုန်းနဲ့ ဘေးတိုက်ရိုက်ထားတာ ပြင်ဖို့)။ Fine rotate = ထောင့်အနည်းငယ် ပြင်ဖို့ (ဘေးထောင့်တွေ ဖြတ်ကျန်ရင် ZOOM နဲ့ ချဲ့ပါ)။ Preview မှာ ချက်ချင်းမြင်ရပြီး Render မှာလည်း တူတူပါပါမယ်။</p></div>
        <div class="rs-panel" data-t="move" hidden><h4 class="rs-h4">MOVE</h4>${rng('mx', 'Left / right', -50, 50, 1, 0, '%')}${rng('my', 'Up / down', -50, 50, 1, 0, '%')}<button class="rs-btn" data-reset="mx,my">Reset</button></div>
        <div class="rs-panel" data-t="zoom" hidden><h4 class="rs-h4">ZOOM</h4>${rng('zoom', 'Zoom', 100, 200, 1, 100, '%')}<button class="rs-btn" data-reset="zoom">Reset</button></div>
        <div class="rs-panel" data-t="fill" hidden><h4 class="rs-h4">FILL</h4>${tiles('fill', [['blur', 'Blur'], ['black', 'Black'], ['crop', 'Crop'], ['image', 'My Photo']])}
          <div id="rsFillBlur">${rng('fillBlur', 'Blur Strength (မှုန်ဝါးအား)', 1, 100, 1, 50, '')}${rng('fillOp', 'Blur Opacity', 0, 100, 1, 100, '%')}<h4 class="rs-h4">BLUR နောက်ခံ အရောင်</h4>${cdots('fillBg')}<p class="rs-note">Blur Strength = နောက်ခံ ဘယ်လောက် မှုန်ဝါးမလဲ (များရင် ပိုချောပြီး ပိုမှုန်)။ 100% = Blur အပြည့် · ကျလာတာနဲ့အမျှ Blur နောက်ခံ ပိုမှိန်ပြီး အပေါ်က ရွေးထားတဲ့ အရောင် (အဝါ စသဖြင့်) နဲ့ ရောလာမယ်။ 0% = ရွေးထားတဲ့ အရောင်သီးသန့်။ Preview မှာ ချက်ချင်းမြင်ရပြီး Render မှာလည်း တူတူပါပါမယ်။</p></div>
          <div id="rsFillImg" hidden><label>နောက်ခံပုံ (ဖုန်းထဲက)<input id="rsFillFile" class="rs-in" type="file" accept="image/*"></label><p class="rs-note" id="rsFillHint">ဖုန်းထဲက ပုံတစ်ပုံ ရွေးပါ။ ရွေးထားတဲ့ပုံက ဗီဒီယိုနောက်ခံ အပြည့် ဖြစ်သွားမယ်။ ပုံ မရွေးရသေးရင် နောက်ခံ အနက်ရောင် ဖြစ်နေမယ်။</p></div></div>
        <div class="rs-panel" data-t="mirror" hidden><h4 class="rs-h4">MIRROR</h4>${tiles('mirror', [['off', 'Off'], ['full', 'Full'], ['random', 'Random']])}</div>
        <div class="rs-panel" data-t="frame" hidden><h4 class="rs-h4">FRAME BORDER OVERLAY</h4>${tiles('fb', [['0', 'Off'], ['1', 'On']])}
          <h4 class="rs-h4">COLOR</h4>${cdots('fbColor')}
          ${rng('fbW', 'Stroke Thickness', 0.2, 3, 0.1, 0.7, '%')}${rng('fbGap', 'Edge Separation Gap', 0, 6, 0.1, 1.6, '%')}
          <h4 class="rs-h4">ANIMATION FRAME (Neon / Glow)</h4>${tiles('fbV', [['none', 'Off'], ['neon', 'Neon Light'], ['glow', 'Glowing Frame'], ['rainbow', 'Rainbow Run'], ['gold', 'Gold Pulse'], ['flame', 'Red Flame'], ['cyber', 'Cyber Chase']])}
          ${rng('fbVOp', 'Animation Strength', 10, 100, 5, 100, '%')}
          <p class="rs-note">Animation Frame = Neon / Glowing ဘောင် ဗီဒီယိုနှစ်ခု (frame-neon-loop.mp4 · frame-glow-black.mp4) ကို ဗီဒီယိုပေါ်မှာ ပတ်ပြီး ပြေးနေစေပါတယ် (အနက်ရောင် နောက်ခံက အလိုအလျောက် ပျောက်ပါတယ်)။ အပေါ်က ဘောင်ကွပ် (On/Off) နဲ့ တွဲသုံးလို့ရပါတယ်။ Edge Separation Gap ကိုလည်း Animation ဘောင်မှာ သက်ရောက်ပါတယ် (ဘောင်ကြောင်းကို အစွန်းကနေ ဒီလောက်ခွာထားမယ် · 0 = အစွန်းမှာ ကပ်ပြီး အလင်းရောင်က အပြင်ကို ကျော်သွားမယ်)။ ဖိုင်နှစ်ခုက index.html နဲ့ folder တူတူထဲမှာ ရှိရပါမယ်။ ဒေါင်လိုက် ratio (9:16 စသည်) မှာ ဘောင်ကို ၉၀° လှည့်ပြီး တင်ပေးပါတယ်။ Preview မှာ ချက်ချင်းမြင်ရပြီး Render နဲ့ Fast render နှစ်ခုလုံးမှာ ပါပါမယ်။</p>
          <p class="rs-note">ဗီဒီယိုပေါ်မှာ ဘောင်ကွပ်တစ်ခု ထည့်ပေးပါမယ် (စာတန်းနဲ့ Overlay တွေက ဘောင်အပေါ်မှာ ရှိပါမယ်)။ Preview မှာ ချက်ချင်းမြင်ရပြီး Render မှာလည်း တူတူပါပါမယ်။</p></div>
        <div class="rs-panel" data-t="fairuse" hidden><h4 class="rs-h4">FAIR USE ZOOM &amp; MIRROR</h4>${tiles('fu', [['0', 'Off'], ['1', 'On']])}
          <div id="rsFuBox" hidden>
            <h4 class="rs-h4">HORIZONTAL MIRROR</h4>${tiles('fuMir', [['0', 'Off'], ['1', 'On']])}
            <h4 class="rs-h4">RANDOM ZOOM &amp; MOTION</h4>${tiles('fuZoom', [['0', 'Off'], ['1', 'On']])}
            <div id="rsFuZ" hidden>
              <h4 class="rs-h4">SMART FAIR USE</h4>${tiles('fuSmart', [['0', 'Off'], ['1', 'On']])}
              <div id="rsFuN" hidden>${rng('fuN', 'Smart Mode (steps × 2s)', 2, 5, 1, 3, '')}<p class="rs-note" id="rsFuInfo"></p></div>
              ${rng('fuInt', 'Interval', 2, 20, 1, 4, 's')}
              <div id="rsFuDurW">${rng('fuDur', 'Duration', 1, 10, 1, 2, 's')}</div>
              ${rng('fuPow', 'Zoom Power', 1.05, 1.5, 0.01, 1.15, 'x')}
            </div>
            <p class="rs-note">Mirror = ဗီဒီယိုတစ်ခုလုံး ဘယ်/ညာ ပြောင်းပြန်။ Random Zoom = Interval စက္ကန့်တိုင်း Duration စက္ကန့်ကြာ ဖြည်းဖြည်း ချဲ့ပြီး ပြန်ချုံ့ (နေရာ ကျပန်း)။ Smart = ၂ စက္ကန့်စီ ပြောင်းတဲ့ ချဲ့မှုအဆင့်တွေကို ဆက်တိုက်လုပ်။ Preview မှာ Play နှိပ်ကြည့်ပါ။</p>
          </div>
          <h4 class="rs-h4">AUTO FREEZE (1s · Ease Out)</h4>${tiles('fz', [['0', 'Off'], ['1', 'On']])}
          <div id="rsFzBox" hidden>
            ${rng('fzEvery', 'Freeze every', 1, 120, 1, 10, 's')}
            ${rng('fzDur', 'Freeze length', 0.5, 3, 0.1, 1, 's')}
            ${rng('fzPow', 'Zoom Power (Ease Out)', 1, 1.5, 0.01, 1.15, 'x')}
            <h4 class="rs-h4">GRAPHS</h4>${tiles('fzGr', [['out', 'Ease Out'], ['in', 'Ease In'], ['linear', 'Linear'], ['qout', 'Quad Out'], ['cout', 'Cubic Out']])}
            <h4 class="rs-h4">BLACK FADE</h4>${tiles('fzBf', [['0', 'Off'], ['1', 'On']])}
            <div id="rsFzBfBox" hidden>
              ${rng('fzBfLen', 'Black Fade length', 0.1, 1.5, 0.1, 1, 's')}
              ${rng('fzBfPow', 'Black Fade strength', 0.1, 1, 0.05, 1, 'x')}
            </div>
            <p class="rs-note">Auto Freeze = On လုပ်လိုက်တာနဲ့ Freeze every စက္ကန့်တိုင်း ပုံကို Freeze length (default 1 စက္ကန့်) ရပ်ထားပြီး Graphs ထဲက Ease Out အတိုင်း (အစမှာ မြန်မြန် ချဲ့ပြီး အဆုံးမှာ ဖြည်းဖြည်း ရပ်) Zoom ဝင်ပေးပါမယ် — CapCut မှာ Freeze + Graphs → Ease Out ကို လက်နဲ့ လုပ်တာနဲ့ အတူတူပါပဲ။ အသံနဲ့ စာတန်းက ဆက်သွားပါမယ် (ဗီဒီယိုအရှည် မပြောင်းပါ)။ Fair Use ကို On မလုပ်ဘဲလည်း သုံးလို့ရပါတယ်။ Preview မှာ Play နှိပ်ကြည့်နိုင်ပြီး Render နဲ့ Fast render နှစ်ခုလုံးမှာ တူတူပါပါမယ်။</p>
          </div>
          <h4 class="rs-h4">SUBSCRIBE BUTTON</h4>${tiles('fuSub', [['0', 'Off'], ['1', 'On']])}
          <div id="rsFuSubBox" hidden>
            <h4 class="rs-h4">STYLE</h4>${tiles('fuSubStyle', [['yt', 'YouTube'], ['tt', 'TikTok'], ['fb', 'Facebook']])}
            ${rng('fuSubAt', 'Show at', 0, 3600, 0.5, 7.5, 's')}
            ${rng('fuSubStay', 'Stay (fade in / out အပါအဝင်)', 1, 30, 0.5, 4.5, 's')}
            ${rng('fuSubEvery', 'Repeat every (0 = once)', 0, 600, 5, 0, 's')}
            ${rng('fuSubSize', 'Size', 40, 300, 5, 100, '%')}
            ${rng('fuSubX', 'Position X (ဘယ်အစွန်း)', 0, 100, 0.5, 8.7, '%')}
            ${rng('fuSubY', 'Position Y (အလယ်)', 0, 100, 0.5, 92, '%')}
            <p class="rs-note">YouTube = အနီရောင် icon အကွက် + အဖြူရောင် SUBSCRIBE အကွက် (ဗီဒီယိုထဲကအတိုင်း)၊ TikTok = Follow (နီ/ပန်းရောင်)၊ Facebook = Follow (အပြာရောင်) — TikTok နဲ့ Facebook ပုံစံနှစ်ခုက ဗီဒီယိုထဲမှာ မပါလို့ ကိုယ်တိုင်ဒီဇိုင်းဆွဲထားတာပါ။ Show at အချိန်ရောက်ရင် ၀.၅ စက္ကန့်လောက် ဖြည်းဖြည်း ပေါ်လာပြီး Stay ကုန်ခါနီး ၀.၇ စက္ကန့်လောက် ဖြည်းဖြည်း ပျောက်ပါမယ် (default = ၇.၅ စက္ကန့်မှာ စပြီး ၄.၅ စက္ကန့် ပြမယ်၊ ဘယ်အောက်ထောင့်)။ Fair Use ကို On မလုပ်ဘဲလည်း သုံးလို့ရပါတယ်။ Preview မှာ ချက်ချင်းမြင်ရပြီး Render နဲ့ Fast render နှစ်ခုလုံးမှာ တူတူပါပါမယ်။</p>
          </div></div>
        <div class="rs-panel lk" data-t="look" hidden>
          <div class="lk-top"><div class="lk-seg">${[['grain', 'Grain'], ['hue', 'Hue'], ['filter', 'Filter'], ['hdr', 'HDR']].map(([v, t], i) => `<button type="button" class="lk-sg${i ? '' : ' on'}" data-lk="${v}">${t}</button>`).join('')}</div><button type="button" class="lk-reset">RESET</button></div>
          ${[['grain', 0, 100], ['hue', -180, 180]].map(([k, min, max]) => `<div class="lk-view" data-view="${k}"${k === 'hue' ? ' hidden' : ''}>
            <div class="lk-row"><button type="button" class="lk-step" data-step="-1" data-for="${k}" aria-label="${k} လျှော့">−</button><div class="lk-range lk-${k}"><input type="range" data-lkr="${k}" min="${min}" max="${max}" step="1" value="0" aria-label="${k}"></div><button type="button" class="lk-step" data-step="1" data-for="${k}" aria-label="${k} တိုး">+</button></div>
            ${k === 'hue' ? '<div class="lk-scale"><span>−180°</span><span>0</span><span>+180°</span></div>' : ''}<output class="lk-num" data-num="${k}"></output>
            ${k === 'grain' ? '<div class="lk-cap">Film-like noise, moves every frame · 0 = off</div>' : ''}</div>`).join('')}
          <div class="lk-view lk-grid" data-view="filter" hidden>${FILTERS.map(([v, t]) => `<button type="button" class="lk-f" data-f="${v}"><canvas width="144" height="108"></canvas><span>${t}</span></button>`).join('')}</div><div class="lk-view lk-hdr" data-view="hdr" hidden><label>HDR.xml ရွေးပါ (ဖုန်းထဲက · Alight Motion XML လည်း ရတယ်)<input id="rsHdrFile" class="rs-in" type="file"></label><div class="rs-row"><button type="button" id="rsHdrToggle" class="rs-btn" disabled>HDR: OFF</button><button type="button" id="rsHdrClear" class="rs-btn" disabled>ဖျက်မည်</button></div><div class="lk-row"><div class="lk-range lk-hdramt"><input type="range" id="rsHdrAmt" min="0" max="100" step="1" value="100" aria-label="HDR strength"></div></div><div class="lk-cap" id="rsHdrNum">100%</div><canvas id="rsHdrPrev" class="lk-hdrprev" width="288" height="216"></canvas><p class="rs-note" id="rsHdrInfo"></p></div></div>
        <div class="rs-panel" data-t="overlay" hidden><h4 class="rs-h4">OVERLAY</h4>
          <label>Text Font<select id="rsTxtFont" class="rs-in"></select></label>
          <div class="rs-row"><input id="rsTxt" class="rs-in" type="text" placeholder="Enter text..."><button id="rsAddTxt" class="rs-btn">+ Text</button></div>
          <button id="rsAddTicker" class="rs-btn" type="button" style="width:100%;margin:6px 0">+ ပြေးစာ (Running Text)</button>
          <div class="rs-dots">${['#ffffff', '#ffd34d', '#ff5b5b', '#59d46a', '#4da3ff', '#000000'].map(c => `<span class="rs-dot" data-c="${c}" style="background:${c}"></span>`).join('')}</div>
          <label>Text Color Effect<select id="rsFx" class="rs-in"></select></label>
          <label>Text Animation<select id="rsAnim" class="rs-in"></select></label>
          <label>Animation ထပ်ကျော့ပုံ<select id="rsAnimLoop" class="rs-in"><option value="4">၄ စက္ကန့်တစ်ခါ</option><option value="8">၈ စက္ကန့်တစ်ခါ</option><option value="15">၁၅ စက္ကန့်တစ်ခါ</option><option value="0">တစ်ခါပဲ (အစမှာ)</option></select></label>
          <h4 class="rs-h4">ပြေးစာ (RUNNING TEXT) SETTING</h4>
          <label>ပြေးနှုန်း (Speed) <b id="rsTkSpeedV">12</b><input id="rsTkSpeed" type="range" min="3" max="40" step="1" value="12"></label>
          <label>ပြေးတဲ့ဘက်<select id="rsTkDir" class="rs-in"><option value="l">ညာ → ဘယ်</option><option value="r">ဘယ် → ညာ</option></select></label>
          <label>ပြေးပုံစံ<select id="rsTkMode" class="rs-in"><option value="s">တစ်ကြောင်းတည်း (ထွက်သွားမှ ပြန်ဝင်)</option><option value="m">ဆက်တိုက် (စာထပ်ပြီး ပြေး)</option></select></label>
          <div class="rs-note">စာအောက် နောက်ခံ အရောင် (ပထမတစ်ခု = နောက်ခံ မထည့်)</div>${tkdots}
          <label>နောက်ခံ အထူ (Opacity) <b id="rsTkBgOpV">70%</b><input id="rsTkBgOp" type="range" min="10" max="100" step="5" value="70"></label>
          <label>Photo ပုံစံ<select id="rsShape" class="rs-in">${opt('circle', 'လုံး (Circle)')}${opt('rounded', 'ထောင့်ဝိုင်း (Rounded)')}${opt('rect', 'မူရင်းအတိုင်း')}</select></label>
          <div class="rs-row"><label>Photo<input id="rsImg" class="rs-in" type="file" accept="image/*"></label><button id="rsAddBlur" class="rs-btn">+ Blur box</button></div>
          <div id="rsSelBox" hidden><b id="rsSelName"></b><div class="rs-row"><label>Size <input id="rsItSize" type="range" min="0.2" max="3" step="0.05" value="1"></label><label id="rsItOpWrap">Opacity <input id="rsItOp" type="range" min="0.1" max="1" step="0.05" value="1"></label></div><div id="rsItBlur" class="rs-bl" hidden>${BLUR_ROWS.map(([k, t, d]) => blurRow(`id="rsBlur${k}"`, t, d, `id="rsBlur${k}V"`)).join('')}</div><button id="rsItDel" class="rs-btn">Delete</button></div>
          </div>
        <div class="rs-panel" data-t="music" hidden><h4 class="rs-h4">MUSIC</h4><input id="rsMusic" class="rs-in" type="file" accept="audio/*">${rng('musicVol', 'Music volume', 0, 0.6, 0.05, 0.15, 'x')}</div>
        <div class="rs-panel" data-t="sub" hidden><h4 class="rs-h4">SUBTITLE</h4>${sel('sub', 'Subtitles (မီးရှို့)', [['1', 'On'], ['0', 'Off']])}
          <label>Font<select id="rsFont" class="rs-in"></select></label>
          <div class="rs-row"><label>Font ဖိုင်ထည့်ရန် (.ttf / .otf)<input id="rsFontFile" class="rs-in" type="file" accept=".ttf,.otf,.woff,.woff2"></label><button id="rsFontDel" class="rs-btn" hidden>ဒီ Font ဖျက်မည်</button></div>
          <h4 class="rs-h4">KARAOKE WORD HIGHLIGHT</h4>${tiles('subKaraoke', [['0', 'Off'], ['1', 'Karaoke On']])}
          <div id="rsKaraokeOpt" hidden><h4 class="rs-h4">HIGHLIGHT COLOR (အသံထွက်နေတဲ့ စကားလုံး)</h4>${cdots('subHi')}
            <p class="rs-note">စာကြောင်းတစ်ကြောင်းလုံးကို TEXT COLOR (အဖြူ) နဲ့ ပြပြီး အသံထွက်နေတဲ့ စကားလုံးတစ်လုံးကိုပဲ အဝါရောင် ပြောင်းပေးပါတယ်။ စကားလုံးတစ်လုံးချင်းစီရဲ့ အချိန်ကို အသံထွက်ရှည်တာ (syllable) အလိုက် ခန့်မှန်းတွက်ထားတာမို့ အနည်းငယ် ကွာနိုင်ပါတယ်။</p></div>
          <h4 class="rs-h4">TEXT COLOR</h4>${cdots('subColor')}
          <h4 class="rs-h4">OUTLINE COLOR</h4>${cdots('subStroke')}
          <h4 class="rs-h4">စာနောက်ခံ</h4>${tiles('subBg', [['none', 'မထည့်'], ['line', 'တစ်ကြောင်းချင်း'], ['box', 'ဘောင်တစ်ခု'], ['bar', 'အပြည့်တန်း'], ['blur', 'Blur']])}
          <div id="rsSubBlurOpt" class="rs-bl" hidden>${BLUR_ROWS.map(([k, t, d]) => blurRow(`data-k="subBlur${k}" data-u="%"`, t, d, `data-o="subBlur${k}"`)).join('')}</div>
          <div id="rsSubBgOpt" hidden><h4 class="rs-h4">နောက်ခံ အရောင်</h4>${cdots('subBgColor')}
            ${rng('subBgOp', 'နောက်ခံ အထူ (Opacity)', 10, 100, 5, 70, '%')}</div>
          ${rng('subStrokeW', 'Outline thickness', 0, 10, 1, 4, '')}${rng('subSize', 'Subtitle size', 60, 160, 5, 100, '%')}${rng('subY', 'Subtitle position (အပေါ် / အောက်)', 5, 98, 1, 92, '%')}${rng('subX', 'Subtitle position (ဘယ် / ညာ)', 5, 95, 1, 50, '%')}<button id="rsSubPosReset" class="rs-btn" type="button">နေရာ မူလအတိုင်း ပြန်ထား</button><p class="rs-note">Preview ပေါ်က စာတန်းကို လက်နဲ့ ဖိဆွဲပြီး ရွှေ့လို့ရပါတယ်။</p></div>
        <div class="rs-panel" data-t="extras" hidden><h4 class="rs-h4">EXTRAS</h4>${rng('orig', 'မူရင်းအသံ', 0, 1, 0.05, 0, 'x')}${sel('autoSrt', 'Auto-save SRT', [['1', 'On'], ['0', 'Off']])}
          <div class="rs-wmrow" id="rsWmOpen" tabindex="0"><div><b>Watermarks</b><small id="rsWmSum">Off</small></div><i class="fa-solid fa-chevron-right"></i></div>
          <div class="rs-wmrow" id="rsLaOpen" tabindex="0"><div><b>Logo animation</b><small id="rsLaSum">Off</small></div><i class="fa-solid fa-chevron-right"></i></div><h4 class="rs-h4">FAST RENDER SPEED</h4>${tiles('fastBoost', [['2', '×2'], ['3', '×3'], ['4', '×4'], ['6', '×6'], ['8', '×8'], ['10', '×10']])}<div class="rs-grid" style="margin-top:8px"><label>ကိုယ်တိုင်ထည့်ရန် အမြန်နှုန်း (× 1 – 16)<input id="rsBoostCustom" type="number" min="1" max="16" step="0.5" inputmode="decimal" class="rs-in" placeholder="ဥပမာ 5 (တိုက်ရိုက်ထည့်ရင် အပေါ်က ခလုတ်ကို အစားထိုးမည်)"></label></div><h4 class="rs-h4">FAST RENDER FPS</h4><style>.rs-tiles[data-k="fastFps"]{display:grid!important;grid-template-columns:repeat(6,1fr)!important;gap:6px!important}.rs-tiles[data-k="fastFps"] .rs-tile{min-width:0!important;min-height:0!important;height:auto!important;padding:9px 2px!important;font-size:13px!important;line-height:1.2!important;text-align:center;border-radius:12px!important}</style>${tiles('fastFps', [['auto', 'Auto'], ['24', '24'], ['25', '25'], ['30', '30'], ['50', '50'], ['60', '60']])}<div class="rs-grid" style="margin-top:8px"><label>ကိုယ်တိုင်ထည့်ရန် FPS (5 – 120)<input id="rsFpsCustom" type="number" min="5" max="120" step="1" inputmode="numeric" class="rs-in" placeholder="ဥပမာ 20 — အလွတ်ထားရင် Auto"></label></div><div class="rs-note" id="rsFpsInfo"></div><h4 class="rs-h4">FAST RENDER AUDIO</h4>${tiles('fastSr', [['44100', '44.1 kHz'], ['32000', '32 kHz'], ['22050', '22 kHz']])}</div>
      </div>
      <div class="rs-tabs rs-ibar">${[['ratio', 'RATIO'], ['thumb', 'THUMBNAIL'], ['size', 'SIZE'], ['quality', 'QUALITY'], ['move', 'MOVE'], ['zoom', 'ZOOM'], ['rotate', 'ROTATE'], ['fill', 'FILL'], ['mirror', 'MIRROR'], ['frame', 'FRAME'], ['fairuse', 'FAIR USE'], ['look', 'LOOK'], ['overlay', 'OVERLAY'], ['music', 'MUSIC'], ['sub', 'SUBTITLE'], ['extras', 'EXTRAS']].map(([t, n]) => `<div class="rs-tab" data-t="${t}" tabindex="0"><i class="fa-solid ${({ ratio: 'fa-crop-simple', thumb: 'fa-photo-film', size: 'fa-image', quality: 'fa-gauge-high', move: 'fa-up-down-left-right', zoom: 'fa-magnifying-glass-plus', rotate: 'fa-rotate', fill: 'fa-border-all', mirror: 'fa-table-columns', frame: 'fa-vector-square', fairuse: 'fa-expand', look: 'fa-wand-magic-sparkles', overlay: 'fa-layer-group', music: 'fa-music', sub: 'fa-closed-captioning', extras: 'fa-sliders' })[t]}"></i><span>${n}</span></div>`).join('')}</div>
      <div class="rs-act2"><button id="rsRender" class="rs-btn rs-big"><i class="fa-solid fa-play"></i> Start render</button><button id="rsStopR" class="rs-btn rs-big rs-stop" disabled><i class="fa-solid fa-stop"></i> Stop</button></div>
      <div class="rs-act2"><button id="rsFast" class="rs-btn rs-big" type="button"><i class="fa-solid fa-bolt"></i> Fast render (beta)</button><button id="rsFastResume" class="rs-btn rs-big" type="button" hidden><i class="fa-solid fa-pause"></i> Pause</button></div>
      <div class="rs-note" id="rsRNote">ဗီဒီယိုကို အသံအလိုက် အမြန်/အနှေး ညှိထုတ်မှာမို့ အရှည်က အသံအရှည်အတိုင်း ဖြစ်ပါမယ်။ Render ပြီးတဲ့အထိ ဒီစာမျက်နှာကို ဖွင့်ထားပါ။</div>
      <h4 class="rs-h4">Output</h4><div id="rsOut"></div></section>
  </div>
  <div class="rs-pg" id="rsPg" hidden><div class="rs-pgh"><b id="rsPgL">Progress</b><span id="rsPgN">0%</span><span id="rsPgX" role="button" tabindex="0" aria-label="ပိတ်">✕</span></div><div class="rs-bar"><i id="rsBar"></i></div><small id="rsPgD"></small></div>
  <div id="rsWmSheet" class="rs-sheet" hidden><div class="rs-sbox">
    <div class="rs-handle"></div>
    <div class="rs-sh"><h3>Watermarks</h3><div id="rsWmX" class="rs-x" tabindex="0"><i class="fa-solid fa-xmark"></i></div></div>
    <p class="rs-sd">Burned into the video. Preview shows exactly where they land.</p>
    <div class="rs-wcard"><div class="rs-wt"><div><b>Text watermark</b><small>Moves randomly inside the video</small></div><label class="rs-sw"><input type="checkbox" id="rsWmOn"><i></i></label></div>
      <input id="rsWmText" class="rs-in rs-wi" type="text" placeholder="e.g. SPEED / Channel name">
      <div class="rs-sr"><span>Opacity</span><input type="range" data-k="wmOp" data-u="%" min="10" max="100" step="5" value="55"><b class="rs-pill" data-o="wmOp"></b></div><div class="rs-sr"><span>Speed</span><input type="range" data-k="wmSpeed" data-u="%" min="20" max="300" step="10" value="100"><b class="rs-pill" data-o="wmSpeed"></b></div><div class="rs-sr"><span>Text size</span><input type="range" data-k="wmSize" data-u="%" min="50" max="200" step="5" value="100"><b class="rs-pill" data-o="wmSize"></b></div></div>
    <div class="rs-wcard"><div class="rs-wt"><div><b>Logo watermark</b><small id="rsLgHint">Choose a logo image first</small></div><label class="rs-sw"><input type="checkbox" id="rsLgOn"><i></i></label></div>
      <input id="rsLgFile" class="rs-in" type="file" accept="image/*"></div>
    <button id="rsWmDone" class="rs-btn">Done</button>
  </div></div>
  <div id="rsLaSheet" class="rs-sheet" hidden><div class="rs-sbox">
    <div class="rs-handle"></div>
    <div class="rs-sh"><h3>Logo animation</h3><div id="rsLaX" class="rs-x" tabindex="0"><i class="fa-solid fa-xmark"></i></div></div>
    <p class="rs-sd">Green screen ဗီဒီယို (Subscribe / Follow / Logo animation) ကို ရွေးပါ။ အစိမ်းရောင် နောက်ခံ ပျောက်ပြီး animation ပဲ ဗီဒီယိုပေါ် ပေါ်ပါမယ်။ Done နှိပ်ပြီး Preview ကို Play နှိပ်ကြည့်ပါ (Show at အချိန်ရောက်မှ ပေါ်မယ်)။</p>
    <div class="rs-wcard"><div class="rs-wt"><div><b>Logo animation</b><small id="rsLaHint">Choose a green screen video first</small></div><label class="rs-sw"><input type="checkbox" id="rsLaOn"><i></i></label></div>
      <input id="rsLaFile" class="rs-in" type="file" accept="video/*">
      <div class="rs-sr"><span>Show at</span><input type="range" data-k="laAt" data-u="s" min="0" max="3600" step="1" value="3"><b class="rs-pill" data-o="laAt"></b></div>
      <div class="rs-sr"><span>Repeat every (0 = once)</span><input type="range" data-k="laEvery" data-u="s" min="0" max="600" step="5" value="0"><b class="rs-pill" data-o="laEvery"></b></div>
      <div class="rs-sr"><span>Clip starts at</span><input type="range" data-k="laFrom" data-u="s" min="0" max="600" step="0.5" value="0"><b class="rs-pill" data-o="laFrom"></b></div>
      <div class="rs-sr"><span>Clip length</span><input type="range" data-k="laLen" data-u="s" min="1" max="30" step="0.5" value="5"><b class="rs-pill" data-o="laLen"></b></div>
      <div class="rs-sr"><span>Size</span><input type="range" data-k="laSize" data-u="%" min="20" max="500" step="5" value="100"><b class="rs-pill" data-o="laSize"></b></div>
      <div class="rs-sr"><span>Left / right</span><input type="range" data-k="laX" data-u="%" min="0" max="100" step="1" value="50"><b class="rs-pill" data-o="laX"></b></div>
      <div class="rs-sr"><span>Up / down</span><input type="range" data-k="laY" data-u="%" min="0" max="100" step="1" value="25"><b class="rs-pill" data-o="laY"></b></div>
      <div class="rs-sr"><span>Green removal</span><input type="range" data-k="laKey" data-u="%" min="10" max="90" step="5" value="50"><b class="rs-pill" data-o="laKey"></b></div></div>
    <button id="rsLaDone" class="rs-btn">Done</button>
  </div></div>
  <div id="rsLog" class="rs-log">ဗီဒီယိုထဲကလို အဆင့်တစ်ခုချင်း ဝင်လုပ်ပါ။ Setting တွေက Media→SRT / SRT ဘာသာပြန် / စာသား→အသံ tab တွေနဲ့ ချိတ်ထားပါတယ်။</div>`;

  const log = m => { const b = $('#rsLog'); b.textContent += '\n' + m; b.scrollTop = b.scrollHeight; };
  // One progress card for every long job: label + bar + number (+ detail such as "3 / 12"). No label = keep the current one.
  const setTxt = (id, t) => { const n = $(id); if (n.textContent !== t) n.textContent = t; };
  // The card is only there while it has something to say: it leaves by itself once the work is done, so it does not
  // eat into the editing space. While work is running it stays; an error stays until it is closed (✕ / tap / other step).
  let pgBusy = 0, pgTimer = 0, pgUse = 0; // button jobs still running · pending auto-hide · how often the card was written
  const idle = () => { clearTimeout(pgTimer); const pg = $('#rsPg'); pg.hidden = true; pg.classList.remove('bye'); };
  const pgShow = () => { const pg = $('#rsPg'); clearTimeout(pgTimer); pgUse++; pg.hidden = false; pg.classList.remove('bye', 'err', 'full'); return pg; };
  const pgLater = ms => { clearTimeout(pgTimer); pgTimer = setTimeout(() => { $('#rsPg').classList.add('bye'); pgTimer = setTimeout(idle, 350); }, ms); };
  const pgOver = () => { const c = $('#rsPg').classList; return c.contains('full') || c.contains('err'); };
  const pgTidy = () => { if (!pgBusy && pgOver()) idle(); };
  const bar = p => {
    const v = Math.round(clamp(+p || 0, 0, 1) * 100), pg = pgShow(); pg.classList.remove('busy'); $('#rsBar').style.width = v + '%'; setTxt('#rsPgN', v + '%');
    if (v === 100) { pg.classList.add('full'); if (!pgBusy) pgLater(2500); } // inside a button job, wait until the whole job has ended
  };
  const prog = (label, p, detail) => { // p = 0..1, or null when the length of the job is unknown (moving bar + "…")
    if (label != null) setTxt('#rsPgL', label); setTxt('#rsPgD', detail || '');
    if (p == null) { pgShow().classList.add('busy'); $('#rsBar').style.width = ''; setTxt('#rsPgN', '…'); } else bar(p);
  };
  const failBar = () => { try { showPrev(); } catch (e) { /* preview helper not ready */ } const pg = pgShow(); pg.classList.remove('busy'); pg.classList.add('err'); setTxt('#rsPgD', 'မအောင်မြင်ပါ — အောက်က log ကို ကြည့်ပါ'); };
  // ---- ကြာချိန် panel (Step list): Transcribe · အသံထုတ် · Render · စုစုပေါင်း ----
  // run() starts the clock when the Step 2 / 4 / 5 button is pressed and mark(n) stops it (job finished OK).
  // A job that is stopped or fails without reaching mark() leaves no time behind.
  const TM = { v: {}, t0: {}, iv: 0 }, TM_KEY = { 2: 'tr', 3: 'tl', 4: 'vo', 5: 'rn' }, TM_RUN = { '#rsTr': 2, '#rsTl': 3, '#rsVo': 4, '#rsVoRetry': 4, '#rsRender': 5, '#rsFast': 5, '#rsTurbo': 5 };
  if (!document.getElementById('rsTmCss')) {
    const st = document.createElement('style'); st.id = 'rsTmCss';
    st.textContent = '.rs-steps2 .rs-step{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;column-gap:14px;row-gap:0}'
      + '.rs-steps2 .rs-step .rs-ck{grid-column:1;grid-row:1/3}.rs-steps2 .rs-step .rs-st{grid-column:2;grid-row:1/3;min-width:0}'
      + '.rs-steps2 .rs-step .rs-st{align-self:stretch;display:flex;flex-direction:column;justify-content:center;padding-right:12px;border-right:1px solid var(--line,rgba(128,128,128,.35))}'
      + '.rs-steps2 .rs-step .rs-badge{grid-column:3;grid-row:2;justify-self:end}'
      + '.rs-steps2 .rs-step .rs-tp{grid-column:3;grid-row:1;justify-self:end;display:inline-flex;align-items:center;gap:6px;margin-bottom:8px;padding:5px 12px;border-radius:999px;border:1px solid var(--line,rgba(128,128,128,.35));background:var(--tint,rgba(128,128,128,.07));font-size:14px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--ink,currentColor)}'
      + '.rs-steps2 .rs-step .rs-tp[hidden]{display:none}.rs-steps2 .rs-step .rs-tp i{font-size:13px;color:#14a3bd}.rs-steps2 .rs-step .rs-tp em{font-style:normal}'
      + '.rs-steps2 .rs-step .rs-tp.live{border-color:#e8590c}.rs-steps2 .rs-step .rs-tp.live i{color:#e8590c}'
      // neon look of the mockup: a gradient border + soft glow per step (glow only once the step is completed)
      + '.rs-steps2 .rs-step{--c1:#3b82f6;--c2:#8b5cf6;--ng:rgba(99,102,241,.40);--nt:rgba(99,102,241,.10);border:1.5px solid transparent;background:linear-gradient(var(--nt),var(--nt)) padding-box,linear-gradient(var(--card),var(--card)) padding-box,linear-gradient(135deg,var(--c1),var(--c2)) border-box}'
      + '.rs-steps2 .rs-step[data-s="2"]{--c1:#3b82f6;--c2:#ec4899;--ng:rgba(168,85,247,.40);--nt:rgba(168,85,247,.10)}'
      + '.rs-steps2 .rs-step[data-s="3"]{--c1:#06b6d4;--c2:#3b82f6;--ng:rgba(6,182,212,.40);--nt:rgba(6,182,212,.10)}'
      + '.rs-steps2 .rs-step[data-s="4"]{--c1:#a855f7;--c2:#ec4899;--ng:rgba(217,70,239,.40);--nt:rgba(217,70,239,.10)}'
      + '.rs-steps2 .rs-step[data-s="5"]{--c1:#facc15;--c2:#f97316;--ng:rgba(249,115,22,.40);--nt:rgba(249,115,22,.10)}'
      + '.rs-steps2 .rs-step.ok{box-shadow:0 0 16px var(--ng),var(--shadow)}'
      + '.rs-steps2 .rs-step.ok .rs-badge{border:1px solid rgba(31,157,91,.55)}.rs-steps2 .rs-step.ok .rs-badge::before{content:"✓ "}'
      + '[data-theme=dark] .rs-steps2 .rs-step.ok .rs-badge{background:rgba(34,197,94,.14);color:#4ade80;border-color:rgba(74,222,128,.55)}';
    document.head.appendChild(st);
  }
  const fmtD = ms => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = x => String(x).padStart(2, '0'); return (h ? h + ':' + p(m) : p(m)) + ':' + p(s % 60); };
  const tmTotal = () => {
    const now = Date.now(); let sum = 0;
    Object.keys(TM_KEY).forEach(n => { const ms = TM.t0[n] ? now - TM.t0[n] : TM.v[TM_KEY[n]]; if (ms != null) sum += ms; });
    return TM.t0[5] || TM.v.rn != null ? 'စုစုပေါင်းကြာချိန် ' + fmtD(sum) : '';
  };
  const tmPaint = () => {
    const now = Date.now();
    Object.keys(TM_KEY).forEach(n => {
      const k = TM_KEY[n], cur = TM.t0[n] ? now - TM.t0[n] : null, ms = cur != null ? cur : TM.v[k];
      const card = el.querySelector('.rs-step[data-s="' + n + '"] .rs-tp'); // the clock pill on the step card
      if (card) { card.hidden = ms == null; card.classList.toggle('live', cur != null); card.querySelector('em').textContent = ms != null ? fmtD(ms) : ''; }
    });
    const sm = el.querySelector('.rs-step[data-s="5"] small'); if (sm) sm.textContent = tmTotal(); // total time, written under the Render title
  };
  const tmTick = () => { tmPaint(); if (!Object.keys(TM.t0).length) { clearInterval(TM.iv); TM.iv = 0; } };
  const tmStart = n => { TM.t0[n] = Date.now(); if (!TM.iv) TM.iv = setInterval(tmTick, 1000); tmPaint(); };
  const tmDone = n => { if (!TM.t0[n]) return; TM.v[TM_KEY[n]] = Date.now() - TM.t0[n]; delete TM.t0[n]; tmPaint(); };
  const tmAbort = n => { if (TM.t0[n]) { delete TM.t0[n]; tmPaint(); } };
  const tmReset = () => { TM.v = {}; TM.t0 = {}; tmPaint(); };
  tmPaint();
  const run = (id, fn) => $(id).addEventListener('click', async e => {
    const b = e.currentTarget, use = pgUse, tn = TM_RUN[id]; b.disabled = true; pgBusy++; if (tn) tmStart(tn);
    try { await fn(); } catch (err) {
      log('✗ ' + ((err && err.message) || err));
      if (pgUse === use) { setTxt('#rsPgL', 'အလုပ် မပြီးပါ'); setTxt('#rsPgN', ''); $('#rsBar').style.width = '0%'; } // don't show the error under an older job's name
      failBar();
    } finally {
      b.disabled = false; pgBusy--; if (tn) tmAbort(tn);
      const c = $('#rsPg').classList;
      // finished, stopped or ended early: hide soon. A job that never touched the card leaves a still-moving bar alone.
      if (!pgBusy && !$('#rsPg').hidden && !c.contains('err') && (pgUse !== use || !c.contains('busy'))) pgLater(c.contains('full') ? 2500 : 3500);
    }
  });
  const click = (node, fn) => { node.addEventListener('click', fn); node.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } }); };
  click($('#rsPg'), () => { if (pgOver()) idle(); });

  // <fixMp4>
  // MediaRecorder writes a *fragmented* MP4 (no duration / sample tables). Browsers scan it fine, but VN / CapCut / most
  // editors read the header and show a few seconds. This rewrites it as a normal MP4 (full moov up front) without re-encoding.
  async function fixMp4(blob) {
    const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer);
    const u32 = o => dv.getUint32(o), i32 = o => dv.getInt32(o), u64 = o => dv.getUint32(o) * 4294967296 + dv.getUint32(o + 4);
    const fourcc = o => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
    const kids = (s, e) => {
      const out = [];
      while (s + 8 <= e) {
        let size = u32(s), hdr = 8; const type = fourcc(s + 4);
        if (size === 1) { size = u64(s + 8); hdr = 16; } else if (size === 0) size = e - s;
        if (size < hdr || s + size > e) break;
        out.push({ type, s, e: s + size, b: s + hdr }); s += size;
      }
      return out;
    };
    const cat = parts => { let n = 0; parts.forEach(p => { n += p.length; }); const o = new Uint8Array(n); let k = 0; parts.forEach(p => { o.set(p, k); k += p.length; }); return o; };
    const mk = (type, ...parts) => { const body = cat(parts), o = new Uint8Array(8 + body.length); new DataView(o.buffer).setUint32(0, o.length); o.set([...type].map(c => c.charCodeAt(0)), 4); o.set(body, 8); return o; };
    const be = arr => { const o = new Uint8Array(arr.length * 4), d = new DataView(o.buffer); for (let i = 0; i < arr.length; i++) d.setUint32(i * 4, arr[i] >>> 0); return o; };
    const runs = vals => { const r = []; vals.forEach(v => { const l = r[r.length - 1]; if (l && l[1] === v) l[0]++; else r.push([1, v]); }); return r; };
    const patchDur = (box, o0, o1, val) => {
      const c = buf.slice(box.s, box.e), d = new DataView(c.buffer), v = c[box.b - box.s], o = box.b - box.s + (v ? o1 : o0);
      if (v) { d.setUint32(o, Math.floor(val / 4294967296)); d.setUint32(o + 4, val >>> 0); } else d.setUint32(o, val >>> 0);
      return c;
    };

    const top = kids(0, buf.length), ftyp = top.find(x => x.type === 'ftyp'), moov = top.find(x => x.type === 'moov');
    if (!moov) throw new Error('moov မတွေ့ပါ');
    if (!top.some(x => x.type === 'moof')) return blob; // already a normal MP4

    // 1) tracks + defaults from the original moov
    let mvTs = 1000; const trex = {}, order = [], tracks = {};
    kids(moov.b, moov.e).forEach(c => {
      if (c.type === 'mvhd') mvTs = u32(c.b + (buf[c.b] ? 20 : 12));
      if (c.type === 'mvex') kids(c.b, c.e).forEach(t => { if (t.type === 'trex') trex[u32(t.b + 4)] = { dur: u32(t.b + 12), size: u32(t.b + 16), flags: u32(t.b + 20) }; });
      if (c.type === 'trak') {
        const tr = { box: c, samples: [], chunks: [], start: null, sum: 0 };
        kids(c.b, c.e).forEach(m => {
          if (m.type === 'tkhd') tr.id = u32(m.b + (buf[m.b] ? 20 : 12));
          if (m.type === 'mdia') kids(m.b, m.e).forEach(x => {
            if (x.type === 'mdhd') tr.ts = u32(x.b + (buf[x.b] ? 20 : 12));
            if (x.type === 'hdlr') tr.hdlr = fourcc(x.b + 8);
          });
        });
        tracks[tr.id] = tr; order.push(tr);
      }
    });

    // 2) every sample of every fragment -> per-track tables; sample bytes are re-packed into one mdat
    const mdat = []; let mdatLen = 0;
    top.filter(f => f.type === 'moof').forEach(f => {
      kids(f.b, f.e).filter(x => x.type === 'traf').forEach(traf => {
        let tf = null, base = f.s, tfdt = null; const truns = [];
        kids(traf.b, traf.e).forEach(x => {
          if (x.type === 'tfhd') {
            const fl = u32(x.b) & 0xffffff; let o = x.b + 4; tf = { id: u32(o) }; o += 4;
            if (fl & 1) { base = u64(o); o += 8; }
            if (fl & 2) o += 4;
            if (fl & 8) { tf.dur = u32(o); o += 4; }
            if (fl & 0x10) { tf.size = u32(o); o += 4; }
            if (fl & 0x20) { tf.flags = u32(o); o += 4; }
          } else if (x.type === 'tfdt') tfdt = buf[x.b] ? u64(x.b + 4) : u32(x.b + 4);
          else if (x.type === 'trun') truns.push(x);
        });
        const tr = tf && tracks[tf.id]; if (!tr) return;
        const tx = trex[tf.id] || {};
        if (tr.start === null) tr.start = tfdt || 0;
        if (tfdt !== null && tr.samples.length) { // close gaps/overlaps so audio and video stay in sync
          const gap = (tfdt - tr.start) - tr.sum, last = tr.samples[tr.samples.length - 1], old = last.dur;
          if (gap) { last.dur = Math.max(1, old + gap); tr.sum += last.dur - old; }
        }
        let pos = null;
        truns.forEach(x => {
          const ver = buf[x.b], fl = u32(x.b) & 0xffffff, n = u32(x.b + 4); let o = x.b + 8, doff = null, ff = null;
          if (fl & 1) { doff = i32(o); o += 4; }
          if (fl & 4) { ff = u32(o); o += 4; }
          let p = doff !== null ? base + doff : (pos !== null ? pos : base); const first = p;
          for (let i = 0; i < n; i++) {
            let dur = tf.dur !== undefined ? tf.dur : (tx.dur || 0), size = tf.size !== undefined ? tf.size : (tx.size || 0),
                flags = tf.flags !== undefined ? tf.flags : (tx.flags || 0), cts = 0;
            if (fl & 0x100) { dur = u32(o); o += 4; }
            if (fl & 0x200) { size = u32(o); o += 4; }
            if (fl & 0x400) { flags = u32(o); o += 4; } else if (i === 0 && ff !== null) flags = ff;
            if (fl & 0x800) { cts = ver ? i32(o) : u32(o); o += 4; }
            tr.samples.push({ size, dur, flags, cts }); tr.sum += dur; p += size;
          }
          pos = p;
          if (n > 0 && p > first) { tr.chunks.push({ n, mo: mdatLen }); mdat.push(buf.subarray(first, p)); mdatLen += p - first; }
        });
      });
    });
    if (!mdatLen) throw new Error('sample မတွေ့ပါ');
    if (mdatLen > 4e9) throw new Error('ဖိုင်ကြီးလွန်းသည် (4GB+)');

    // 3) durations / edit lists
    let movieDur = 0;
    order.forEach(tr => {
      const off = Math.round((tr.start || 0) / tr.ts * mvTs), media = Math.round(tr.sum / tr.ts * mvTs);
      tr.tkDur = off + media; movieDur = Math.max(movieDur, tr.tkDur);
      tr.edts = off > 0 ? mk('edts', mk('elst', be([0, 2, off, 0xffffffff, 0x10000, media, 0, 0x10000]))) : null;
    });

    // 4) new moov (sample tables filled in, mvex removed)
    const stblNew = (tr, base) => {
      const s = tr.samples, parts = [];
      parts.push(mk('stts', be([0, runs(s.map(x => x.dur)).length, ...runs(s.map(x => x.dur)).flat()])));
      if (tr.hdlr === 'vide') { const sy = []; s.forEach((x, i) => { if (!(x.flags & 0x10000)) sy.push(i + 1); }); if (sy.length && sy.length < s.length) parts.push(mk('stss', be([0, sy.length]), be(sy))); }
      if (s.some(x => x.cts)) { const r = runs(s.map(x => x.cts)); parts.push(mk('ctts', be([(s.some(x => x.cts > 0x7fffffff) ? 0 : 1) * 0x1000000 * (s.some(x => x.cts < 0 || x.cts > 0x7fffffff) ? 1 : 0), r.length]), be(r.flat()))); }
      const sc = []; tr.chunks.forEach((c, i) => { if (!sc.length || sc[sc.length - 1][1] !== c.n) sc.push([i + 1, c.n, 1]); });
      parts.push(mk('stsc', be([0, sc.length]), be(sc.flat())));
      parts.push(mk('stsz', be([0, 0, s.length]), be(s.map(x => x.size))));
      parts.push(mk('stco', be([0, tr.chunks.length]), be(tr.chunks.map(c => base + c.mo))));
      return parts;
    };
    const build = base => mk('moov', ...kids(moov.b, moov.e).filter(c => c.type !== 'mvex').map(c => {
      if (c.type === 'mvhd') return patchDur(c, 16, 24, movieDur);
      if (c.type !== 'trak') return buf.subarray(c.s, c.e);
      const tr = order.find(t => t.box.s === c.s);
      return mk('trak', ...kids(c.b, c.e).filter(m => m.type !== 'edts').flatMap(m => {
        if (m.type === 'tkhd') return tr.edts ? [patchDur(m, 20, 28, tr.tkDur), tr.edts] : [patchDur(m, 20, 28, tr.tkDur)];
        if (m.type !== 'mdia') return [buf.subarray(m.s, m.e)];
        return [mk('mdia', ...kids(m.b, m.e).map(x => {
          if (x.type === 'mdhd') return patchDur(x, 16, 24, tr.sum);
          if (x.type !== 'minf') return buf.subarray(x.s, x.e);
          return mk('minf', ...kids(x.b, x.e).map(y => {
            if (y.type !== 'stbl') return buf.subarray(y.s, y.e);
            const stsd = kids(y.b, y.e).find(z => z.type === 'stsd');
            return mk('stbl', buf.subarray(stsd.s, stsd.e), ...stblNew(tr, base));
          }));
        }))];
      }));
    }));
    const ft = ftyp ? buf.subarray(ftyp.s, ftyp.e) : new Uint8Array(0);
    let mv = build(0); const base = ft.length + mv.length + 8; mv = build(base);
    return new Blob([ft, mv, be([mdatLen + 8]), new Uint8Array([0x6d, 0x64, 0x61, 0x74]), ...mdat], { type: 'video/mp4' });
  }
  // </fixMp4>

  // Download: fresh blob URL on every tap, link kept in the DOM, revoked late (revoking right away breaks
  // downloads on phones). Falls back to opening the file, and shows the real error in the log.
  const saveBlob = (blob, name) => {
    try {
      const u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = name; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 60000);
      log('⬇ ' + name + ' (' + (blob.size / 1048576).toFixed(1) + ' MB)');
    } catch (err) {
      log('✗ Download မရပါ: ' + ((err && err.message) || err));
      try { window.open(URL.createObjectURL(blob), '_blank'); } catch (e2) { /* nothing else to try */ }
    }
  };
  const dlBtn = (box, label, getBlob, name) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rs-dl'; b.textContent = label;
    b.addEventListener('click', () => { const blob = getBlob(); if (!blob || !blob.size) return log('✗ Download လုပ်စရာ ဖိုင် မရှိပါ'); saveBlob(blob, name); });
    box.appendChild(b);
  };

  // ---- settings LINKED to the other tabs (two-way) ----
  const mirrors = [];
  function mirror(id, label) {
    const o = document.getElementById(id); if (!o) return null;
    const w = document.createElement('label'); w.append(label);
    let c; if (o.tagName === 'SELECT') c = document.createElement('select'); else { c = document.createElement('input'); c.type = o.type; ['min', 'max', 'step', 'placeholder'].forEach(a => { if (o.getAttribute(a) !== null) c.setAttribute(a, o.getAttribute(a)); }); }
    c.className = o.type === 'range' ? '' : 'rs-in'; w.appendChild(c);
    const chk = o.type === 'checkbox';
    let shown = null; // live number next to a slider's label, e.g. "Speed 1.3x"
    if (o.type === 'range') { shown = document.createElement('b'); shown.className = 'rs-val'; w.firstChild.after(' ', shown); }
    const showVal = () => { if (shown) shown.textContent = (+c.value).toFixed(1) + 'x'; };
    const pull = () => { if (chk) { c.checked = o.checked; return; } if (o.tagName === 'SELECT' && c.innerHTML !== o.innerHTML) c.innerHTML = o.innerHTML; if (c.value !== o.value) c.value = o.value; showVal(); };
    const push = () => { if (chk) o.checked = c.checked; else o.value = c.value; showVal(); o.dispatchEvent(new Event('input', { bubbles: true })); o.dispatchEvent(new Event('change', { bubbles: true })); };
    c.addEventListener('input', push); c.addEventListener('change', push); o.addEventListener('input', pull); o.addEventListener('change', pull);
    pull(); mirrors.push(pull); return w;
  }
  const fillSet = (box, list) => list.forEach(([id, l]) => { const m = mirror(id, l); if (m) $(box).appendChild(m); });
  fillSet('#rsTrSet', [['transcribeLangSelect', 'Language'], ['transcribeProviderOrder', 'Provider']]);
  fillSet('#rsTrNum', [['transcribeChunkSize', 'Chunk Size'], ['transcribeWorkerCount', 'Workers'], ['transcribeTimeoutSec', 'Timeout (s)'], ['transcribeMaxRetries', 'Max Retries']]);
  // Step 2: number boxes stay hidden until the switch is ON (always OFF when the app opens). Hidden boxes keep their values and are still used.
  $('#rsTrAdvOn').addEventListener('change', e => { $('#rsTrAdv').hidden = !e.target.checked; });
  // Step 3 Manual: only Translate / Retell / Explainer show until the switch is ON (always OFF when the app opens)
  if (!document.getElementById('rsFewCss')) {
    const st = document.createElement('style'); st.id = 'rsFewCss';
    st.textContent = 'html[data-theme] main #rsTlManual.rs-few .rs-links>button.rs-btn:not(#rsCpTr):not(#rsCpRt):not(#rsCpEx),html[data-theme] main #rsTlManual.rs-few #rsCpTx{display:none!important}'
      + 'html[data-theme] main #rsTlManual.rs-few .rs-links>button#rsCpEx.rs-btn{grid-column:1/-1;grid-template-columns:auto auto;justify-content:center;column-gap:16px}';
    document.head.appendChild(st);
  }
  $('#rsTlMore').addEventListener('change', e => { $('#rsTlManual').classList.toggle('rs-few', !e.target.checked); });
  // Step 4: voice settings stay hidden until the switch is ON; hidden controls keep their values and are still used
  $('#rsVoAdvOn').addEventListener('change', e => { $('#rsVoAdv').hidden = !e.target.checked; });
  // Step 3 voice-split cards: only the title and counts show until the card's switch is ON; hiding a card keeps its roles
  ['Role', 'Cast'].forEach(k => $('#rs' + k + 'Open').addEventListener('change', e => { $('#rs' + k + 'Body').hidden = !e.target.checked; }));
  fillSet('#rsTlSet', [['targetLang', 'Target language']]);
  // Step 3 Chunk Size: empty = Auto (the app picks the size from the number of lines, at most 300 per chunk, split evenly); type a number to set it yourself
  const rsChunkIn = (() => {
    const w = document.createElement('label'), c = document.createElement('input'); w.append('Chunk Size');
    c.type = 'number'; c.min = '1'; c.step = '1'; c.placeholder = 'Auto'; c.className = 'rs-in'; c.setAttribute('inputmode', 'numeric'); w.appendChild(c); $('#rsTlSet').appendChild(w);
    c.addEventListener('input', () => { const v = parseInt(c.value, 10); if (v >= 1 && chunkSizeInput) { chunkSizeInput.value = String(v); chunkSizeInput.dispatchEvent(new Event('input', { bubbles: true })); } });
    return c;
  })();
  // Chunk Size at the top of Step 3 and the Chunk Size in the ယောက်ျား / မိန်းမ card are ONE value: typing in either box fills the other (empty = Auto in both)
  const rsRoleChunkIn = $('#rsRoleChunk');
  if (rsRoleChunkIn) {
    rsChunkIn.addEventListener('input', () => { if (rsRoleChunkIn.value !== rsChunkIn.value) rsRoleChunkIn.value = rsChunkIn.value; });
    rsRoleChunkIn.addEventListener('input', () => { if (rsChunkIn.value !== rsRoleChunkIn.value) rsChunkIn.value = rsRoleChunkIn.value; rsChunkIn.dispatchEvent(new Event('input', { bubbles: true })); });
  }
  const chunkAutoSize = n => n <= 300 ? Math.max(n, 1) : Math.ceil(n / Math.ceil(n / 300));
  const chunkNow = n => { const v = parseInt(rsChunkIn.value, 10); return v >= 1 ? v : chunkAutoSize(n); };
  fillSet('#rsTlSet', [['workerCount', 'Workers'], ['timeoutSec', 'Timeout (s)'], ['maxRetries', 'Max Retries'], ['proofreadPassChk', 'Proofread']]);
  fillSet('#rsVoSet', [['voiceSelect', 'Voice (Thiha / Nilar / Gemini)']]);
  fillSet('#rsVoNum', [['speedSlider', 'Speed']]);
  // Step 4 Chunk Size (စာလုံး): empty = Auto (အရင်အတိုင်း — စာကြောင်းတိုတွေကို ~160 လုံးအထိ ပေါင်းဖတ်). Number = တစ်ကြိမ် TTS ကို ပို့မယ့် အများဆုံး စာလုံးရေ၊ ဒီထက်ရှည်တဲ့ စာကြောင်းကို ။ ၊ . ! ? နေရာမှာ ဖြတ်ပြီး ထုတ်မယ်
  const rsVoChunkIn = (() => {
    const w = document.createElement('label'), c = document.createElement('input'); w.append('Chunk Size (စာလုံး)');
    c.type = 'number'; c.min = '30'; c.step = '10'; c.placeholder = 'Auto'; c.className = 'rs-in'; c.setAttribute('inputmode', 'numeric'); w.appendChild(c); $('#rsVoNum').appendChild(w);
    return c;
  })();
  fillSet('#rsVoNum', [['ttsWorkers', 'Workers'], ['ttsTimeout', 'Timeout (s)'], ['ttsRetries', 'Max Retries']]);
  const syncAll = () => mirrors.forEach(f => f());
  window.addEventListener('DOMContentLoaded', () => setTimeout(syncAll, 0));
  const CUE_KEY = 'neoyangon_recap_cue_len', CUE_KEY_SUBS = 'neoyangon_subs_cue_len', cueKey = () => SUBS() ? CUE_KEY_SUBS : CUE_KEY, cueDef = () => SUBS() ? 20 : 36, cueEl = $('#rsTrLen');
  const cueVal = () => clamp(parseInt(cueEl.value, 10) || cueDef(), 5, 200);
  const cuePaint = () => $$('#rsTrPre .rs-tile').forEach(x => x.classList.toggle('on', x.dataset.v === String(parseInt(cueEl.value, 10))));
  cueEl.value = String(clamp(parseInt(safeLsGet(cueKey()), 10) || cueDef(), 5, 200)); cuePaint();
  cueEl.addEventListener('input', () => { const d = cueEl.value.replace(/\D/g, '').slice(0, 3); if (d !== cueEl.value) cueEl.value = d; cuePaint(); });
  cueEl.addEventListener('change', () => { cueEl.value = String(cueVal()); cuePaint(); safeLsSet(cueKey(), cueEl.value); });
  $$('#rsTrPre .rs-tile').forEach(x => click(x, () => { cueEl.value = x.dataset.v; cuePaint(); safeLsSet(cueKey(), cueEl.value); }));
  // Subtitle start delay (same saved value as the Media -> SRT box): every cue Step 2 makes is moved later by this many ms
  const dlyEl = $('#rsTrDelay'), DLY_KEY = 'neoyangon_cue_delay_ms', DLY_DEF = typeof CUE_DELAY_DEFAULT_MS === 'number' ? CUE_DELAY_DEFAULT_MS : 250;
  if (dlyEl) {
    const sv = parseInt(safeLsGet(DLY_KEY), 10); dlyEl.value = String(isFinite(sv) ? clamp(sv, -3000, 3000) : DLY_DEF);
    dlyEl.addEventListener('input', () => { const d = dlyEl.value.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '').slice(0, 5); if (d !== dlyEl.value) dlyEl.value = d; });
    dlyEl.addEventListener('change', () => { const raw = parseInt(dlyEl.value, 10), n = isFinite(raw) ? clamp(raw, -3000, 3000) : DLY_DEF; dlyEl.value = String(n); safeLsSet(DLY_KEY, String(n)); });
  }

  // ---- step list / pages ----
  function refreshList(extra) {
    showQEst(); keepUI();
    const info = Object.assign({ 1: ST.file ? `${fmtT(ST.dur)} · ${ST.w}×${ST.h}` : 'ဗီဒီယို မရွေးရသေးပါ', 2: ST.subs.length ? ST.subs.length + ' segments' : '', 3: ST.subs.some(s => s.translatedText) ? targetLangSelect.value : '', 4: ST.mixed ? fmtT(ST.mixed.duration) : '', 5: tmTotal() }, extra);
    $$('.rs-step').forEach((d, i) => { const n = i + 1, ok = ST.done[n]; d.classList.toggle('ok', !!ok); d.querySelector('small').textContent = info[n] || ''; d.querySelector('.rs-badge').textContent = ok ? 'Completed' : 'Pending'; d.querySelector('.rs-ck').innerHTML = ok ? '<i class="fa-solid fa-check"></i>' : n; });
  }
  const mark = n => { ST.done[n] = true; tmDone(n); refreshList(); if (window.History2) History2.recapDirty(); };
  function go(n) {
    if (SUBS() && n === 4) n = 5; // Subtitles mode has no Voice Over step
    pgTidy(); $('#rsList').hidden = true; $('#rsPage').hidden = false; $('#rsPT').textContent = `Step ${n} · ${STEPS[n - 1]}`;
    $$('#rsPage section').forEach(s => { s.hidden = +s.dataset.p !== n; }); syncAll(); if (n === 1) edShow(); else edV.pause(); if (n === 3 && !$('#rsTlManual').hidden) refreshParts(); if (n === 3) { try { refreshRoleParts(); } catch (e) { /* role card not ready yet */ } try { refreshCastParts(); } catch (e) { /* cast card not ready yet */ } } if (n === 5) { subsSync(); subsPanel(); drawPrev(); } xPage(n);
  }
  $$('.rs-step').forEach(d => click(d, () => go(+d.dataset.s)));
  // "Next" button at the bottom of every step page: 1→2, 2→3, 3→4, 4→5; the last page goes back to the step list
  $$('#rsPage section[data-p]').forEach(sec => {
    const n = +sec.dataset.p, b = document.createElement('button'); b.type = 'button'; b.className = 'rs-btn rs-next';
    b.innerHTML = n < STEPS.length ? `Next · ${STEPS[stepAfter(n) - 1]} <i class="fa-solid fa-arrow-right"></i>` : '<i class="fa-solid fa-check"></i> ပြီးပြီ — Step စာရင်းသို့';
    b.addEventListener('click', () => { if (n < STEPS.length) go(stepAfter(n)); else { pv.pause(); edV.pause(); $('#rsPage').hidden = true; $('#rsList').hidden = false; refreshList(); } window.scrollTo({ top: 0, behavior: 'smooth' }); });
    sec.appendChild(b);
  });
  click($('#rsBack'), () => { pgTidy(); pv.pause(); edV.pause(); $('#rsPage').hidden = true; $('#rsList').hidden = false; refreshList(); });
  refreshList();

  // ---- Step 3: စာတန်းတစ်ခုချင်းစီမှာ မူရင်း (org) အသံကို ဖွင့်နားထောင်လို့ရတဲ့ Play ခလုတ် ----
  // Step 2 က cue အချိန် (s.srcTime ရှိရင် အဲဒါ = မူရင်းအချိန်၊ မရှိရင် s.timeLine) အတိုင်း ဗီဒီယိုရဲ့ အသံကိုပဲ ဖွင့်တယ်၊ cue ဆုံးရင် ရပ်တယ်
  const ORG_PLAY = '<i class="fa-solid fa-play"></i>', ORG_STOP = '<i class="fa-solid fa-pause"></i>';
  const orgPl = { v: null, idx: -1, timer: 0, btn: null };
  if (!document.getElementById('rsOrgCss')) {
    const st = document.createElement('style'); st.id = 'rsOrgCss';
    st.textContent = '.rs-orgplay{margin-left:10px;height:30px;padding:0 12px;border-radius:15px;border:0;cursor:pointer;background:linear-gradient(135deg,#ef4023,#ff7a2f);color:#fff;font-size:12px;vertical-align:middle}';
    document.head.appendChild(st);
  }
  function orgStop() {
    clearInterval(orgPl.timer); orgPl.timer = 0;
    if (orgPl.v) orgPl.v.pause();
    if (orgPl.btn) orgPl.btn.innerHTML = ORG_PLAY + ' org';
    orgPl.btn = null; orgPl.idx = -1;
  }
  function orgPlay(i, btn) {
    if (orgPl.idx === i) { orgStop(); return; }
    const sub = ST.subs[i]; if (!sub) return;
    if (!ST.url) return log('⚠ ဗီဒီယိုဖိုင်ကို Step 1 မှာ ပြန်ရွေးပါ (အသံ ဖွင့်လို့မရပါ)');
    const t = srtCueTimes({ timeLine: sub.srcTime || sub.timeLine }); if (!t) return;
    orgStop(); try { gapStop(); } catch (e) { /* gap player not ready */ }
    const a = Math.max(0, t.start - 0.15), mx = (edDur() || ST.dur) || Infinity, b = Math.min(mx, t.end + 0.2);
    if (!orgPl.v) { orgPl.v = document.createElement('video'); orgPl.v.playsInline = true; orgPl.v.preload = 'auto'; }
    const v = orgPl.v;
    try { pv.pause(); } catch (e) { /* preview not ready */ }
    try { edV.pause(); } catch (e) { /* editor not ready */ }
    try { $('#rsAudio').pause(); } catch (e) { /* voice player not ready */ }
    if (v.getAttribute('data-u') !== ST.url) { v.setAttribute('data-u', ST.url); v.src = ST.url; }
    v.muted = false; v.volume = 1;
    orgPl.idx = i; orgPl.btn = btn; btn.innerHTML = ORG_STOP + ' org';
    const start = () => {
      if (orgPl.idx !== i) return;
      v.currentTime = e2s(a);
      const pr = v.play(); if (pr && pr.catch) pr.catch(err => { log('✗ Play မရပါ: ' + ((err && err.message) || err)); orgStop(); });
    };
    if (v.readyState >= 1) start(); else { v.addEventListener('loadedmetadata', start, { once: true }); v.load(); }
    const sec = el.querySelector('#rsPage section[data-p="3"]');
    orgPl.timer = setInterval(() => {
      if (orgPl.idx !== i) return;
      if (!sec || sec.hidden || $('#rsPage').hidden) return orgStop();   // တခြား step ကို ရောက်သွားရင် ရပ်မယ်
      if (v.readyState < 2 || v.seeking) return;
      if (!gapFix(v)) return orgStop();
      if (s2e(v.currentTime) >= b - 0.02 || v.ended) orgStop();
    }, 60);
  }
  $('#rsSegs3').addEventListener('click', e => { const b = e.target.closest && e.target.closest('.rs-orgplay'); if (b) orgPlay(+b.dataset.i, b); });

  // ---- Step 3: စာကြောင်းတစ်ကြောင်းချင်းစီမှာ Delete ခလုတ် + အသံမပါတဲ့ စာကြောင်း CHECK + Undo ----
  // • Delete  — အသံမပါ / အမှိုက်စာတန်း (ဥပမာ 字幕) စာကြောင်းကို စာရင်းထဲက ဖယ်တယ် (Step 2 စာရင်းကနေလည်း ပျောက်မယ်)
  // • Undo    — ဖျက်ထားတာကို မူလနေရာမှာပဲ ပြန်ထည့်တယ် (ဖျက်ထားတဲ့ အကြိမ်တိုင်း တစ်ဆင့်စီ ပြန်နိုင်တယ်)
  // • CHECK   — Step 2 ရဲ့ အသံ envelope နဲ့ cue တစ်ခုချင်းကို တိုက်စစ်ပြီး အသံမပါတာ၊ ထပ်နေတာ/hallucination စာတန်းတွေကို အနီရောင်ပြတယ်
  const NV_MARGIN = 0.25, NV_MIN_SPEECH = 0.15;
  const nvMap = new Map();        // sub (object) -> အကြောင်းရင်း  (index မဟုတ်လို့ ဖျက်ပြီး နံပါတ်ရွှေ့သွားလည်း မမှားဘူး)
  const delUndo = [];             // [{ arr, items: [{ s, at }] }]
  if (!document.getElementById('rsDelCss')) {
    const st = document.createElement('style'); st.id = 'rsDelCss';
    st.textContent = '.rs-delbtn,html[data-theme] .rs-seg .rs-delbtn,html[data-theme] .rs-btn.rs-delbtn{margin-left:8px;height:30px;min-height:0;padding:0 12px;border-radius:15px;border:0;cursor:pointer;background:linear-gradient(135deg,#ff2d55,#c2185b)!important;color:#fff!important;font-size:12px;vertical-align:middle;box-shadow:0 0 10px rgba(255,45,85,.45)}'
      + 'html[data-theme] .rs-tools>button.rs-delbtn,.rs-btn.rs-delbtn{height:auto;min-height:38px;margin-left:0;border-radius:20px;font-size:13px;padding:9px 8px}'
      + 'html[data-theme] main button.rs-delbtn:not(.nv-card):not(.rs-stop):not(.rs-ic):not(:disabled){background:linear-gradient(110deg,#ff7a00,#ff2d55)!important;border:1px solid rgba(255,255,255,.24)!important;box-shadow:0 0 14px rgba(255,45,85,.45),inset 0 1px rgba(255,255,255,.22)!important}'
      + '.rs-seg.rs-nv{border-color:#ff2d55;box-shadow:0 0 0 1px rgba(255,45,85,.55) inset}'
      + '.rs-nvtag{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:10px;background:rgba(255,45,85,.18);color:#ff6b86;font-size:11px;vertical-align:middle}'
      + '.rs-nvbox{margin:10px 0}.rs-nvbox .rs-segs{margin-top:8px;max-height:34vh}';
    document.head.appendChild(st);
  }
  const subTxt = s => (s.textLines || []).join(' ');
  function nvPaint() {
    if (delUndo.length && delUndo[delUndo.length - 1].arr !== ST.subs) delUndo.length = 0;   // စာကြောင်းစာရင်းကို တခြားနေရာက အစားထိုးသွားရင် Undo မှတ်တမ်း မှားမယ်၊ ဖယ်
    const n = ST.subs.filter(s => nvMap.has(s)).length, u = delUndo.reduce((k, d) => k + d.items.length, 0);
    $$('.rs-nvbox').forEach(box => {   // Step 2 နဲ့ Step 3 နှစ်နေရာလုံးက panel တူတူ
      const q = c => box.querySelector(c); box.hidden = !n && !delUndo.length;
      q('.nv-all').hidden = !n; q('.nv-all').textContent = '🗑 အားလုံး ဖျက်မည် (' + n + ')';
      q('.nv-undo').hidden = !delUndo.length; q('.nv-undo').textContent = '↶ Undo (ဖျက်ထားတာ ' + u + ' ကြောင်း)';
      q('.nv-title').textContent = n ? '⚠ အသံမပါ / အမှိုက်ဖြစ်နိုင်တဲ့ စာကြောင်း ' + n + ' ကြောင်း တွေ့သည် — org နှိပ်ပြီး နားထောင်ကြည့်ပါ၊ မလိုရင် Delete နှိပ်ပါ' : 'ဖျက်ထားတာ ' + u + ' ကြောင်း — မှားဖျက်မိရင် Undo နှိပ်ပါ';
      const list = q('.nv-list'); list.innerHTML = '';
      const NV_SHOW = 60; let shown = 0;
      ST.subs.forEach((s, i) => {
        if (!nvMap.has(s)) return;
        if (++shown > NV_SHOW) return;
        const t = srtCueTimes(s), d = document.createElement('div'); d.className = 'rs-seg rs-nv';
        d.innerHTML = '<small></small><div></div>'; d.firstChild.textContent = '#' + (i + 1) + ' · ' + (t ? formatSrtTimestamp(t.start) : '') + ' · ' + nvMap.get(s);
        if (t) { const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'rs-orgplay'; pb.dataset.i = i; pb.setAttribute('aria-label', 'မူရင်းအသံ နားထောင်'); pb.innerHTML = ORG_PLAY + ' org'; d.firstChild.appendChild(pb); }
        d.firstChild.appendChild(delBtn(i)); d.lastChild.textContent = subTxt(s); list.appendChild(d);
      });
      if (n > NV_SHOW) { const m = document.createElement('p'); m.className = 'rs-note'; m.textContent = '... နောက်ထပ် ' + (n - NV_SHOW) + ' ကြောင်း (အပေါ်ကဟာတွေ ဖျက်ပြီးရင် ဆက်ပေါ်မယ်၊ ဒါမှမဟုတ် “အားလုံး ဖျက်မည်” နှိပ်ပါ)'; list.appendChild(m); }
    });
  }
  function delBtn(i) { const b = document.createElement('button'); b.type = 'button'; b.className = 'rs-delbtn'; b.dataset.i = i; b.setAttribute('aria-label', 'ဒီစာကြောင်းကို ဖျက်မည်'); b.innerHTML = '<i class="fa-solid fa-trash"></i> Delete'; return b; }
  // စာကြောင်းတွေ ပြောင်းသွားရင် (ဖျက်/Undo) နံပါတ်ပြန်စီ၊ စာရင်းပြန်ဆွဲ (scroll နေရာမပျောက်စေဘူး)၊ Part စာရင်းတွေ ပြန်တွက်
  function subsChanged() {
    ST.subs.forEach((s, k) => { s.originalIndex = String(k + 1); });
    const tops = ['#rsSegs2', '#rsSegs3'].map(id => $(id).scrollTop); renderSegs(); ['#rsSegs2', '#rsSegs3'].forEach((id, k) => { $(id).scrollTop = tops[k]; });
    try { if (!$('#rsTlManual').hidden) refreshParts(); } catch (e) { /* manual card not ready */ }
    try { refreshRoleParts(); } catch (e) { /* role card not ready */ }
    try { refreshCastParts(); } catch (e) { /* cast card not ready */ }
    try { roleStat(); } catch (e) { /* role card not ready */ }
    try { castStat(); } catch (e) { /* cast card not ready */ }
    refreshList(); if (window.History2) History2.recapDirty();   // (nvPaint က renderSegs ထဲက အလိုလို ခေါ်တယ်)
  }
  function delSubs(list) {
    const set = new Set(list), items = [];
    ST.subs.forEach((s, at) => { if (set.has(s)) items.push({ s, at }); });
    if (!items.length) return 0;
    orgStop(); try { gapStop(); } catch (e) { /* gap player not ready */ }
    for (let k = ST.subs.length - 1; k >= 0; k--) if (set.has(ST.subs[k])) ST.subs.splice(k, 1);
    items.forEach(it => nvMap.delete(it.s));
    delUndo.push({ arr: ST.subs, items }); if (delUndo.length > 30) delUndo.shift();
    subsChanged();
    log('🗑 စာကြောင်း ' + items.length + ' ကြောင်း ဖျက်ပြီး (ကျန် ' + ST.subs.length + ') — မှားရင် Undo နှိပ်ပါ');
    let made = false; try { made = !!ST.mixed || voResults.length > 0; } catch (e) { /* voice state not ready */ }
    if (made) log('⚠ Step 4 အသံ ထုတ်ပြီးသားဆိုရင် စာကြောင်းရေ ပြောင်းသွားလို့ Step 4 ကို ပြန်ထုတ်ပါ');
    return items.length;
  }
  function undoDel() {
    const last = delUndo.pop(); if (!last) return;
    if (last.arr !== ST.subs) { delUndo.length = 0; nvPaint(); return log('⚠ စာကြောင်းစာရင်း ပြောင်းသွားလို့ Undo မလုပ်နိုင်တော့ပါ'); }
    last.items.forEach(it => { ST.subs.splice(Math.min(it.at, ST.subs.length), 0, it.s); });
    subsChanged(); log('↶ ပြန်ထည့်ပြီး — စာကြောင်း ' + last.items.length + ' ကြောင်း (စုစုပေါင်း ' + ST.subs.length + ')');
  }
  async function nvCheck() {
    if (!ST.subs.length) return log('⚠ Transcription အရင်လုပ်ပါ (Step 2)');
    if (!ST.file) return log('⚠ ဗီဒီယိုဖိုင်ကို Step 1 မှာ ပြန်ရွေးပါ (အသံနဲ့ တိုက်စစ်ရမှာမို့ လိုပါတယ်)');
    log('အသံမပါတဲ့ စာကြောင်း စစ်နေသည်...');
    const env = await gapEnv(); nvMap.clear();
    let loop = 0, quiet = 0;
    ST.subs.forEach(s => {
      const text = subTxt(s);
      if (isLoopText(text) || isKnownHallucinationText(text)) { nvMap.set(s, 'ထပ်နေ / အမှိုက်စာတန်း'); loop++; return; }
      const t = srtCueTimes({ timeLine: s.srcTime || s.timeLine }); if (!t) return;
      const f0 = env.frameAtTime(t.start - NV_MARGIN), f1 = Math.max(f0, env.frameAtTime(t.end + NV_MARGIN)); let n = 0, c = 0;
      for (let f = f0; f <= f1; f++) { n++; if (env.isSpeechAtFrame(f)) c++; }
      const ratio = n ? c / n : 1;
      if (ratio < NV_MIN_SPEECH || env.silenceRatio(t.start, t.end) >= 0.9) { nvMap.set(s, 'အသံမပါ (စကားပြော ' + Math.round(ratio * 100) + '%)'); quiet++; }
    });
    const tops = ['#rsSegs2', '#rsSegs3'].map(id => $(id).scrollTop); renderSegs(); ['#rsSegs2', '#rsSegs3'].forEach((id, k) => { $(id).scrollTop = tops[k]; });
    log(nvMap.size ? '✓ စစ်ပြီး — အသံမပါ ' + quiet + ' ကြောင်း၊ ထပ်နေ/အမှိုက် ' + loop + ' ကြောင်း (အနီရောင်နဲ့ ပြထားသည်)' : '✓ စစ်ပြီး — အသံမပါတဲ့ စာကြောင်း မတွေ့ပါ');
  }
  const nvClick = e => {
    const b = e.target.closest && e.target.closest('.rs-delbtn'); if (!b || b.classList.contains('nv-all')) return;
    const s = ST.subs[+b.dataset.i]; if (s) delSubs([s]);
  };
  ['#rsSegs2', '#rsSegs3'].forEach(id => $(id).addEventListener('click', nvClick));
  $('#rsSegs2').addEventListener('click', e => { const b = e.target.closest && e.target.closest('.rs-orgplay'); if (b) orgPlay(+b.dataset.i, b); });
  $$('.rs-nvbox').forEach(box => {
    box.querySelector('.nv-list').addEventListener('click', e => { nvClick(e); const b = e.target.closest && e.target.closest('.rs-orgplay'); if (b) orgPlay(+b.dataset.i, b); });
    box.querySelector('.nv-all').addEventListener('click', () => {
      const list = ST.subs.filter(s => nvMap.has(s)); if (!list.length) return;
      if (!confirm('အနီရောင်ပြထားတဲ့ စာကြောင်း ' + list.length + ' ကြောင်းကို ဖျက်မလား? (Undo နဲ့ ပြန်ယူလို့ရပါတယ်)')) return;
      delSubs(list);
    });
    box.querySelector('.nv-undo').addEventListener('click', undoDel);
  });

  function renderSegs() {
    orgStop();
    ['#rsSegs2', '#rsSegs3'].forEach((id, k) => {
      const box = $(id); box.innerHTML = '';
      ST.subs.forEach((s, i) => {
        const d = document.createElement('div'); d.className = 'rs-seg'; const t = srtCueTimes(s);
        d.innerHTML = `<small>#${i + 1} · ${t ? formatSrtTimestamp(t.start) : ''}</small><div></div>`; d.lastChild.textContent = (s.textLines || []).join(' ');
        if (t) { const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'rs-orgplay'; pb.dataset.i = i; pb.setAttribute('aria-label', 'မူရင်းအသံ နားထောင်'); pb.innerHTML = ORG_PLAY + ' org'; d.firstChild.appendChild(pb); }
        {   // Delete ခလုတ် (အသံမပါ / အမှိုက်စာကြောင်းကို ဖျက်ဖို့) — Step 2 နဲ့ Step 3 စာရင်းနှစ်ခုလုံးမှာ + CHECK က အနီရောင်မှတ်ထားရင် အကြောင်းရင်းပြ
          d.firstChild.appendChild(delBtn(i));
          if (nvMap.has(s)) { d.classList.add('rs-nv'); const tg = document.createElement('span'); tg.className = 'rs-nvtag'; tg.textContent = '⚠ ' + nvMap.get(s); d.firstChild.appendChild(tg); }
        }
        if (k === 1 && s.translatedText !== undefined) {
          const ta = document.createElement('textarea'); ta.className = 'rs-in'; ta.value = s.translatedText; ta.addEventListener('input', () => { s.translatedText = ta.value; }); d.appendChild(ta); d.appendChild(roleRow(s, i)); d.appendChild(castRow(s, i));
        }
        box.appendChild(d);
      });
    });
    try { gapScan(false).catch(() => {}); } catch (e) { /* gap panel not ready yet */ }
    try { nvPaint(); } catch (e) { /* no-voice panel not ready yet */ }
  }

  // ---- 1 Import ----
  $('#rsFile').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    Object.assign(ST, { file: f, subs: [], mixed: null, plan: [], cues: [], done: {}, hid: null, srcDur: 0, clips: [], subSig: null, keep: false, keepInfo: null, stash: null, subCuesSig: null }); dropVoices(); renderSegs(); clearCover(); tmReset();
    if (ST.url) URL.revokeObjectURL(ST.url); ST.url = URL.createObjectURL(f);
    $('#rsInV').hidden = true; pv.src = ST.url; pv.load(); // the edited preview now lives inside Step 1
    prog('Step 1 · ဗီဒီယို ဖတ်နေသည်', null, f.name);
    const v = document.createElement('video'); v.preload = 'metadata'; v.src = ST.url;
    v.onerror = () => { prog('Step 1 · ဗီဒီယို ဖတ်မရပါ', 0); failBar(); log('✗ ဗီဒီယို ဖတ်မရပါ — ဖိုင်ပုံစံ မမှန်နိုင်ပါ'); };
    v.onloadedmetadata = () => {
      Object.assign(ST, { dur: v.duration || 0, w: v.videoWidth, h: v.videoHeight, srcDur: v.duration || 0 });
      ST.clips = ST.srcDur ? [{ a: 0, b: ST.srcDur, vol: 1 }] : []; ST.subSig = null;
      ST.srcFps = 0; paintChips(); detectSrcFps(f); edLoad();
      mark(1); drawPrev(); prog('Step 1 · ဗီဒီယို ✓', 1, fmtT(ST.dur) + ' · ' + (f.size / 1048576).toFixed(1) + ' MB');
      // the video is ready: go to Step 2 and start Transcription by itself (switch is in the Step 1 card; nothing starts if another job is running or another file was chosen meanwhile)
    };
  });

  // ---- 1b Video editor (like VN): Split / Delete / Volume on a timeline ----
  // ST.clips = ranges of the SOURCE file that are played back to back ({a, b, vol}). Everything after Step 1 (transcription,
  // cue timing, preview, render) works on the EDITED timeline, so the helpers below convert edited <-> source time.
  /*ED-BEGIN*/
  const EPS = 0.02, ED_CONFIRM = 'Video ကို ဖြတ်/ဖျက်လိုက်ရင် Step 2–5 (စာထုတ်၊ ဘာသာပြန်၊ အသံ၊ Render) ရလဒ်တွေ ပြန်လုပ်ရပါမယ်။ ဆက်လုပ်မလား?';
  const hasClips = () => !!(ST.clips && ST.clips.length);
  const edDur = () => hasClips() ? ST.clips.reduce((n, c) => n + (c.b - c.a), 0) : ST.dur;
  function s2e(s) { if (!hasClips()) return s; let o = 0; for (const c of ST.clips) { if (s < c.a) return o; if (s < c.b) return o + s - c.a; o += c.b - c.a; } return o; }
  function e2s(t) { if (!hasClips()) return t; let o = 0; for (const c of ST.clips) { const l = c.b - c.a; if (t < o + l) return c.a + Math.max(0, t - o); o += l; } return ST.clips[ST.clips.length - 1].b; }
  function eIdx(t) { let o = 0; for (let i = 0; i < ST.clips.length; i++) { const l = ST.clips[i].b - ST.clips[i].a; if (t < o + l) return i; o += l; } return ST.clips.length - 1; }
  const inClip = s => ST.clips.findIndex(c => s >= c.a - EPS && s < c.b);
  const volAt = s => { if (!hasClips()) return 1; const i = inClip(s); return i < 0 ? 1 : ST.clips[i].vol; };
  // keeps a playing source <video> inside the kept clips: jumps over deleted parts, returns false when the edited video is over
  function gapFix(v) { if (!hasClips()) return true; const t = v.currentTime; if (inClip(t) >= 0) return true; const nx = ST.clips.find(c => c.a > t); if (!nx) return false; v.currentTime = nx.a; return true; }
  const merged = cl => { const m = []; (cl || ST.clips).forEach(c => { const l = m[m.length - 1]; if (l && Math.abs(l.b - c.a) < 0.001) l.b = c.b; else m.push({ a: c.a, b: c.b }); }); return m; };
  const sigOf = cl => merged(cl).map(r => r.a.toFixed(3) + '-' + r.b.toFixed(3)).join('|');   // what is kept (split points and volume do not matter)
  const fullSig = () => sigOf([{ a: 0, b: ST.srcDur }]);
  const isCut = () => hasClips() && sigOf() !== fullSig();
  // transcription must hear the edited video: cut the decoded audio the same way (volume is NOT applied, so speech stays readable)
  function editBuffer(buf) {
    const sr = buf.sampleRate, ch = buf.numberOfChannels, rg = merged(), n = buf.length;
    const from = rg.map(r => Math.min(n, Math.max(0, Math.round(r.a * sr)))), lens = rg.map((r, i) => Math.max(0, Math.min(n, Math.round(r.b * sr)) - from[i]));
    const total = lens.reduce((x, y) => x + y, 0); if (!total) return buf;
    const out = new AudioBuffer({ length: total, numberOfChannels: ch, sampleRate: sr });
    for (let c = 0; c < ch; c++) { const src = buf.getChannelData(c), dst = out.getChannelData(c); let o = 0; rg.forEach((r, i) => { dst.set(src.subarray(from[i], from[i] + lens[i]), o); o += lens[i]; }); }
    return out;
  }
  if (typeof window.decodeMediaToAudioBuffer === 'function' && !window.decodeMediaToAudioBuffer._rs) {
    const plainDecode = window.decodeMediaToAudioBuffer;
    const wrapped = async (file, onLog) => {
      const buf = await plainDecode(file, onLog);
      if (file !== ST.file || !isCut()) return buf;
      if (onLog) onLog('✂ Edit လုပ်ထားတဲ့ အပိုင်းတွေပဲ စာထုတ်မယ် (' + fmtT(edDur()) + ')');
      return editBuffer(buf);
    };
    wrapped._rs = true; window.decodeMediaToAudioBuffer = wrapped;
  }

  const E = { et: 0, pps: 30, selI: -1, undo: [], redo: [], win: null, raf: 0, thumbs: null, have: [], nT: 0, tw: 64, th: 40, gen: 0, drag: null, volOpen: false, vdirty: false, fresh: true, msgT: 0 };
  const edBox = $('#edBox'), edV = $('#edV'), edTl = $('#edTl'), edTrack = $('#edTrack'), edTiles = $('#edTiles'), edClips = $('#edClips'), edRule = $('#edRule');
  const tlW = () => edTl.clientWidth || 0;
  const fmtL = t => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = Math.floor(t % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
  const fmtP = t => fmtL(t) + '.' + Math.floor(Math.max(0, t) * 10 % 10);
  const edLo = () => Math.max(0.02, (tlW() || 300) * 0.9 / Math.max(edDur(), 1));   // smallest zoom = whole video fits
  const clone = () => JSON.parse(JSON.stringify(ST.clips));
  const edMsg = t => { const n = $('#edTh'); n.textContent = t; clearTimeout(E.msgT); E.msgT = setTimeout(() => { n.textContent = ''; }, 4000); };
  const edPP = () => { $('#edPP').innerHTML = '<i class="fa-solid fa-' + (edV.paused ? 'play' : 'pause') + '"></i>'; };
  // ---- frame rate of the INPUT video (MP4 / MOV): shown in the Step 1 chips and in the Step 5 fps note ----
  function fmtFps(x) { return String(+(+x).toFixed(2)); }
  function autoFpsOf(raw) { if (!(raw >= 12)) return 0; return [24, 25, 30, 50, 60].reduce((b, c) => Math.abs(c - raw) < Math.abs(b - raw) ? c : b); } // nearest of 24 / 25 / 30 / 50 / 60 (23.976 -> 24, 29.97 -> 30, 59.94 -> 60); unreadable -> 0 // 23.976 -> 24, 29.97 -> 30, 50 -> 25, 60 -> 30, unreadable -> 0
  async function detectSrcFps(file) {
    let raw = 0; try { raw = await fastMp4.videoFps(file); } catch (e) { raw = 0; /* not a plain MP4 / MOV: the fps stays unknown */ }
    if (ST.file !== file) return; // another video was chosen meanwhile
    ST.srcFps = raw > 0 ? raw : 0; paintChips(); showFpsInfo();
  }
  function showFpsInfo() {
    const n = $('#rsFpsInfo'); if (!n) return;
    const src = ST.srcFps || 0, a = autoFpsOf(src), auto = S.fastFps === 'auto', fast = auto ? (a || 30) : (+S.fastFps || 30);
    n.textContent = 'Input video: ' + (src ? fmtFps(src) + ' fps' : 'မသိရ (MP4 / MOV မဟုတ်ဘူး ဒါမှမဟုတ် ဖတ်မရ)') + ' → Fast render output: ' + fast + ' fps' + (auto ? (a ? ' (Auto)' : ' (Auto က input fps မဖတ်နိုင်လို့ 30)') : '') + ' · Start render output: 30 fps (ပုံသေ)';
    const boost = +S.fastBoost || 3, prod = fast * boost; // the video is seen at the screen's refresh rate (usually 60 a second): more than that = pictures are repeated = it looks jerky
    n.textContent += ' · FPS × အမြန်နှုန်း = ' + fast + ' × ' + boost + ' = ' + prod + (prod > 62 ? ' ⚠ ၆၀ ကျော်လို့ ထစ်နိုင်ပါတယ် (ချောအောင် ×' + Math.max(1, Math.floor(60 / fast)) + ' အထိ)' : ' ✓ ချောမယ်');
  }
  function paintChips() {
    if (!ST.file) return;
    const x = [fmtT(ST.dur), `${ST.w}×${ST.h}`, (ST.file.size / 1048576).toFixed(1) + ' MB', 'Audio'];
    if (ST.srcFps) x.splice(2, 0, fmtFps(ST.srcFps) + ' fps');
    if (ST.clips.length > 1 || isCut()) x.push('✂ ' + ST.clips.length + ' clips');
    $('#rsChips').innerHTML = x.map(t => `<span>${t}</span>`).join('');
  }

  function edTile(cv) {
    const g = cv.getContext('2d'); g.fillStyle = '#2b2321'; g.fillRect(0, 0, cv.width, cv.height);
    if (!E.thumbs || !ST.srcDur) return;
    const i = clamp(Math.floor(e2s((+cv.dataset.k + 0.5) * E.tw / E.pps) / ST.srcDur * E.nT), 0, E.nT - 1);
    if (E.have[i]) g.drawImage(E.thumbs, i * E.tw, 0, E.tw, E.th, 0, 0, cv.width, cv.height);
  }
  function edDrawClips() {   // one block per clip (white edges = cut points, yellow = the clip under the playhead)
    let o = 0, h = '';
    ST.clips.forEach((c, i) => {
      const l = c.b - c.a, w = l * E.pps;
      const badge = c.vol !== 1 && w > 40 ? '<em><i class="fa-solid fa-volume-' + (c.vol === 0 ? 'xmark' : 'high') + '"></i>' + (c.vol === 0 ? '' : ' ' + Math.round(c.vol * 100) + '%') + '</em>' : '';
      h += `<div class="ed-clip" style="left:${o * E.pps}px;width:${w}px">${badge}</div>`; o += l;
    });
    edClips.innerHTML = h; edTrack.style.width = o * E.pps + 'px'; E.selI = -1;
  }
  function edDrawWin() {   // thumbnails + ruler only for what is on screen (+1 screen each side), so a 3-hour video stays light
    const W = tlW(); if (!W || !hasClips()) return;
    const pps = E.pps, dur = edDur(), half = W / 2 / pps, t0 = Math.max(0, E.et - half * 2.2), t1 = Math.min(dur, E.et + half * 2.2), TW = E.tw;
    E.win = { c: E.et }; edTiles.innerHTML = '';
    for (let k = Math.floor(t0 * pps / TW), k1 = Math.ceil(t1 * pps / TW); k < k1; k++) { const cv = document.createElement('canvas'); cv.width = TW; cv.height = E.th; cv.dataset.k = k; cv.style.left = k * TW + 'px'; edTiles.appendChild(cv); edTile(cv); }
    const step = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200].find(s => s * pps >= 70) || 7200;
    let h = ''; for (let t = Math.ceil(t0 / step) * step; t <= t1; t += step) h += `<span style="left:${t * pps}px">${fmtL(t)}</span>`;
    edRule.innerHTML = h;
  }
  function edVolSync() {
    const c = ST.clips[E.selI]; if (!E.volOpen || !c) return;
    $('#edVr').value = Math.round(c.vol * 100); $('#edVv').textContent = Math.round(c.vol * 100) + '%'; $('#edMute').textContent = c.vol === 0 ? 'Unmute' : 'Mute';
  }
  function edPaint() {
    const W = tlW(); if (!W || !hasClips()) return;
    edTrack.style.transform = `translate3d(${W / 2 - E.et * E.pps}px,0,0)`;
    if (!E.win || Math.abs(E.et - E.win.c) * E.pps > W * 0.5) edDrawWin();
    const i = eIdx(E.et); if (i !== E.selI) { E.selI = i; [...edClips.children].forEach((d, k) => d.classList.toggle('sel', k === i)); edVolSync(); }
    $('#edT').textContent = fmtP(E.et) + ' / ' + fmtL(edDur());
  }
  function edBtns() { $('#edUn').disabled = !E.undo.length; $('#edRe').disabled = !E.redo.length; }
  function edFit() {   // (re)measure the timeline; called when the Step 1 page opens, after loading and on resize
    if (edBox.hidden || !tlW() || !hasClips()) return;
    if (E.fresh) { E.pps = clamp(tlW() / Math.min(Math.max(edDur(), 1), 30), edLo(), 240); E.fresh = false; }
    E.pps = clamp(E.pps, edLo(), 240); edDrawClips(); edDrawWin(); edPaint(); edBtns();
  }
  const edShow = () => requestAnimationFrame(edFit);
  window.addEventListener('resize', () => edFit());

  // ---- editing (every change goes through setClips so Undo / Redo and "results are now stale" work in one place) ----
  const needsReset = next => !!((ST.subs.length || ST.mixed) && sigOf(next) !== (ST.subSig || fullSig()));
  function invalidate() {
    ST.subs = []; ST.mixed = null; ST.plan = []; ST.cues = []; ST.subSig = null; ST.keep = false; ST.keepInfo = null; ST.stash = null; ST.subCuesSig = null; dropVoices(); [2, 3, 4, 5].forEach(n => { delete ST.done[n]; }); tmReset();
    renderSegs(); log('⚠ Timeline ပြောင်းသွားလို့ Step 2–5 ကို ပြန်လုပ်ရပါမယ်');
  }
  function afterEdit() {
    ST.dur = edDur(); E.et = clamp(E.et, 0, ST.dur); edV.currentTime = e2s(E.et);
    paintChips(); edDrawClips(); edDrawWin(); edPaint(); edBtns(); refreshList(); if (window.History2) History2.recapDirty();
  }
  function setClips(next, et) {
    edV.pause(); const stale = needsReset(next); if (stale && !confirm(ED_CONFIRM)) return false;
    E.undo.push(clone()); if (E.undo.length > 60) E.undo.shift(); E.redo = [];
    ST.clips = next; if (stale) invalidate(); if (et != null) E.et = et; afterEdit(); return true;
  }
  function edHist(from, to) {
    const prev = from[from.length - 1]; if (!prev) return; edV.pause();
    const stale = needsReset(prev); if (stale && !confirm(ED_CONFIRM)) return;
    from.pop(); to.push(clone()); ST.clips = prev; if (stale) invalidate(); afterEdit();
  }
  function edSplit() {
    if (!hasClips()) return; edV.pause();
    const i = eIdx(E.et), c = ST.clips[i], s = e2s(E.et);
    if (s - c.a < 0.1 || c.b - s < 0.1) return edMsg('Playhead က clip အစ/အဆုံးနဲ့ နီးလွန်းလို့ မခွဲနိုင်ပါ — နည်းနည်းရွှေ့ပြီး ပြန်ခွဲပါ');
    const next = clone(); next.splice(i, 1, { a: c.a, b: s, vol: c.vol }, { a: s, b: c.b, vol: c.vol });
    if (setClips(next, E.et)) edMsg('✂ ခွဲပြီးပါပြီ — ' + next.length + ' clips');
  }
  function edDel() {
    if (!hasClips()) return;
    if (ST.clips.length < 2) return edMsg('Clip တစ်ခုတည်းမို့ မဖျက်နိုင်ပါ — အရင် Split နဲ့ ခွဲပါ');
    const i = eIdx(E.et); let o = 0; for (let k = 0; k < i; k++) o += ST.clips[k].b - ST.clips[k].a;
    const next = clone(); next.splice(i, 1);
    if (setClips(next, o)) edMsg('🗑 ဖျက်ပြီးပါပြီ — ' + next.length + ' clips');
  }
  function edVolToggle() { E.volOpen = !E.volOpen; $('#edVol').hidden = !E.volOpen; $('[data-e="vol"]').classList.toggle('on', E.volOpen); edVolSync(); }
  function edVolSet(v, push) {
    const c = ST.clips[E.selI]; if (!c) return;
    if (push) { E.undo.push(clone()); if (E.undo.length > 60) E.undo.shift(); E.redo = []; edBtns(); }
    c.vol = v; edDrawClips(); edPaint(); edVolSync(); edV.volume = clamp(volAt(edV.currentTime), 0, 1); if (window.History2) History2.recapDirty();
  }
  function edZoom(f) { E.pps = clamp(E.pps * f, edLo(), 240); edDrawClips(); edDrawWin(); edPaint(); }
  edBox.addEventListener('click', e => {
    const b = e.target.closest('[data-e]'); if (!b) return;
    ({ split: edSplit, del: edDel, vol: edVolToggle, zo: () => edZoom(1 / 1.6), zi: () => edZoom(1.6) })[b.dataset.e]();
  });
  $('#edUn').addEventListener('click', () => edHist(E.undo, E.redo));
  $('#edRe').addEventListener('click', () => edHist(E.redo, E.undo));
  $('#edVr').addEventListener('input', e => { edVolSet(+e.target.value / 100, !E.vdirty); E.vdirty = true; });
  $('#edVr').addEventListener('change', () => { E.vdirty = false; });
  $('#edMute').addEventListener('click', () => { const c = ST.clips[E.selI]; if (!c) return; if (c.vol > 0) { c.pre = c.vol; edVolSet(0, true); } else edVolSet(c.pre || 1, true); });
  $('#edAll').addEventListener('click', () => {
    const c = ST.clips[E.selI]; if (!c) return; E.undo.push(clone()); E.redo = []; ST.clips.forEach(x => { x.vol = c.vol; });
    edDrawClips(); edPaint(); edBtns(); edMsg('Clip အားလုံးကို ' + Math.round(c.vol * 100) + '% ထည့်ပြီး'); if (window.History2) History2.recapDirty();
  });
  { // Master = the same value as Step 5 > Extras > မူရင်းအသံ
    const og = $('input[data-k="orig"]'), mr = $('#edMr');
    if (og) { const pull = () => { mr.value = og.value; $('#edMv').textContent = (+og.value).toFixed(2) + 'x'; }; og.addEventListener('input', pull); mr.addEventListener('input', () => { og.value = mr.value; og.dispatchEvent(new Event('input', { bubbles: true })); pull(); }); pull(); }
  }

  // ---- playback + scrubbing (the playhead stays in the middle, the timeline moves like in VN) ----
  function edTick() {
    E.raf = 0; if (edV.paused) return;
    if (!gapFix(edV)) { edV.pause(); E.et = edDur(); edPaint(); return; }
    E.et = clamp(s2e(edV.currentTime), 0, edDur()); edV.volume = clamp(volAt(edV.currentTime), 0, 1);
    edPaint(); E.raf = requestAnimationFrame(edTick);
  }
  edV.addEventListener('play', () => { edPP(); if (!E.raf) E.raf = requestAnimationFrame(edTick); });
  edV.addEventListener('pause', edPP);
  edV.addEventListener('ended', () => { E.et = edDur(); edPaint(); });
  edV.addEventListener('seeked', () => { if (!E.drag && edV.paused && hasClips()) { E.et = clamp(s2e(edV.currentTime), 0, edDur()); edPaint(); } });
  $('#edPP').addEventListener('click', () => {
    if (!hasClips() || !ST.file) return;
    if (!edV.paused) return edV.pause();
    if (E.et >= edDur() - 0.05) E.et = 0;
    edV.currentTime = e2s(E.et); edV.volume = clamp(volAt(edV.currentTime), 0, 1); edV.play().catch(() => {});
  });
  edV.addEventListener('click', () => $('#edPP').click());
  const softSeek = () => { if (!edV.seeking) edV.currentTime = e2s(E.et); };
  edTl.addEventListener('pointerdown', e => {
    if (!hasClips()) return;
    E.drag = { x: e.clientX, et: E.et, moved: false, was: !edV.paused }; edV.pause();
    try { edTl.setPointerCapture(e.pointerId); } catch (x) { /* older browsers */ }
  });
  edTl.addEventListener('pointermove', e => {
    const d = E.drag; if (!d) return; const dx = e.clientX - d.x;
    if (Math.abs(dx) > 4) d.moved = true; if (!d.moved) return;
    E.et = clamp(d.et - dx / E.pps, 0, edDur()); edPaint(); softSeek();
  });
  const edUp = e => {
    const d = E.drag; if (!d) return; E.drag = null;
    if (!d.moved && e.type === 'pointerup') E.et = clamp(E.et + (e.clientX - edTl.getBoundingClientRect().left - edTl.clientLeft - tlW() / 2) / E.pps, 0, edDur());   // tap = jump there
    edV.currentTime = e2s(E.et); edPaint(); if (d.was) edV.play().catch(() => {});
  };
  edTl.addEventListener('pointerup', edUp); edTl.addEventListener('pointercancel', edUp);

  // ---- film-strip thumbnails (made once per video in the background, from a separate hidden <video>) ----
  async function edThumbs(gen) {
    E.thumbs = null; E.have = []; E.nT = 0;
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = ST.url;
    try { await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('x')); setTimeout(() => no(new Error('timeout')), 10000); }); } catch (e) { return; }
    if (gen !== E.gen || !v.videoWidth) return;
    const N = clamp(Math.round(ST.srcDur / 6), 16, 120), tw = E.tw, th = E.th, k = Math.max(tw / v.videoWidth, th / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
    const cv = document.createElement('canvas'); cv.width = N * tw; cv.height = th; const g = cv.getContext('2d'); E.thumbs = cv; E.nT = N; E.have = new Array(N).fill(false);
    const redraw = () => edTiles.querySelectorAll('canvas').forEach(edTile);
    for (let i = 0; i < N; i++) {
      if (gen !== E.gen) return;
      await new Promise(ok => { const t = setTimeout(ok, 3000); v.onseeked = () => { clearTimeout(t); ok(); }; v.currentTime = (i + 0.5) * ST.srcDur / N; });
      try { g.save(); g.beginPath(); g.rect(i * tw, 0, tw, th); g.clip(); g.drawImage(v, i * tw + (tw - w) / 2, (th - h) / 2, w, h); g.restore(); E.have[i] = true; } catch (e) { /* frame not ready */ }
      if (i % 8 === 7 || i === N - 1) redraw();
    }
    v.removeAttribute('src'); v.load();
  }
  function edLoad() {   // call whenever ST.file / ST.url / ST.clips were just (re)set
    E.undo = []; E.redo = []; E.et = 0; E.gen++; E.fresh = true; E.win = null; E.selI = -1; edV.pause();
    const ok = !!(ST.file && ST.url && hasClips());
    edBox.hidden = !ok; if (!ok) { edV.removeAttribute('src'); return; }
    edV.src = ST.url; edV.load(); edPP(); edBtns(); requestAnimationFrame(edFit); edThumbs(E.gen);
  }
  /*ED-END*/

  // ---- 2 Transcribe: uses the Media→SRT tab's own settings (they are linked above) ----
  // ---- Step 2: Noise လျှော့ — Transcribe မတိုင်ခင် အသံကို သန့်စင်ပေးတယ် (spectral noise gate) ----
  // • အသံထဲက မပြောင်းလဲတဲ့ နောက်ခံဆူညံသံ (လေသံ၊ fan၊ hiss၊ hum၊ ပတ်ဝန်းကျင်ညံသံ) ကို တိုင်းပြီး လျှော့တယ်၊ စကားသံကို ထိန်းထားတယ်
  // • BGM ဇာတ်ကြောင်းတေးဂီတလို အပြောင်းအလဲများတဲ့ အသံကို အပြည့်အဝ မဖယ်နိုင်ပါ (လျှော့ပေးတာပဲ)
  // • မူရင်းဗီဒီယို / Step 5 Render အသံကို လုံးဝ မထိပါ — စာထုတ်ဖို့ (API ကို ပို့မယ့်) အသံကိုပဲ သန့်စင်တာ
  // • Level: 0 ပိတ် / 1 အနည်း / 2 အလယ် / 3 ပြင်း
  const NR_KEY = 'neoyangon_recap_nr', NR_DEF = 2, NR_LV = [null, { a: 1.0, b: 0.30 }, { a: 1.7, b: 0.18 }, { a: 2.5, b: 0.10 }], NR_N = 512, NR_H = 256, NR_BINS = 257, NR_BLOCK = 400;
  const nrLevel = () => { const v = parseInt(safeLsGet(NR_KEY), 10); return v >= 0 && v <= 3 ? v : NR_DEF; };
  function nrFftMaker(N) {
    const bits = Math.round(Math.log2(N)), rev = new Uint32Array(N), cs = new Float32Array(N / 2), sn = new Float32Array(N / 2);
    for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
    for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); }
    return (re, im, inverse) => {
      for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let size = 2; size <= N; size <<= 1) {
        const half = size >> 1, step = N / size;
        for (let i = 0; i < N; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
          const wr = cs[k], wi = inverse ? sn[k] : -sn[k], a = i + j, b = a + half;
          const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        }
      }
      if (inverse) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
    };
  }
  // mono Float32Array (16 kHz) -> သန့်စင်ပြီး Float32Array အသစ် (အရှည် တူတူ၊ အချိန် မရွှေ့ဘူး)
  async function nrDenoise(x, level, onProg, stop, outArr) {
    const P = NR_LV[level]; if (!P || !x.length) return x;
    const N = NR_N, H = NR_H, K = NR_BINS, len = x.length, fft = nrFftMaker(N);
    const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = Math.sin(Math.PI * i / N);   // sqrt-Hann: analysis × synthesis = Hann, hop N/2 → ပြန်ပေါင်းရင် မူရင်းအတိုင်း
    const nF = Math.floor((len + 2 * N - N) / H) + 1, out = outArr && outArr.length === len ? outArr : new Float32Array(len);   // memory သက်သာအောင် input ကို ကူးမထားဘူး၊ အစ/အဆုံး ပတ်လည်ကို သုံညအဖြစ် ယူတယ်
    const at = p => (p >= 0 && p < len ? x[p] : 0), put = (q, v) => { if (q >= 0 && q < len) out[q] += v; };
    const re = new Float32Array(N), im = new Float32Array(N);
    const magOne = f => { re.fill(0); im.fill(0); for (let i = 0; i < N; i++) re[i] = at(f * H + i - N) * win[i]; fft(re, im, false); const m = new Float32Array(K); for (let k = 0; k < K; k++) m[k] = Math.hypot(re[k], im[k]); return m; };
    const pct = (arr, p) => { arr.sort(); return arr[Math.min(arr.length - 1, Math.floor(arr.length * p))]; };
    // တစ်ဖိုင်လုံးရဲ့ အနိမ့်ဆုံး ဆူညံသံ အတိုင်းအတာ (frame ကို ကျဲကျဲ ယူ၊ ၁၀ percentile)
    const gp = new Float32Array(K), samp = [], sStep = Math.max(1, Math.floor(nF / 600));
    for (let f = 0; f < nF; f += sStep) samp.push(magOne(f));
    for (let k = 0; k < K; k++) { const col = new Float32Array(samp.length); for (let s = 0; s < samp.length; s++) col[s] = samp[s][k]; gp[k] = pct(col, 0.10); }
    const prev = new Float32Array(K).fill(1), hop2 = new Float32Array(N), re2 = new Float32Array(N), im2 = new Float32Array(N);
    const hz = [0, 0.2, 0.5];   // 0–60 Hz (hum / ဗုံးသံ) ကို ပိုလျှော့
    for (let f0 = 0; f0 < nF; f0 += NR_BLOCK) {
      const f1 = Math.min(nF, f0 + NR_BLOCK), B = f1 - f0, mags = new Array(B), spec = new Array(B);
      for (let f = f0; f < f1; f += 2) {   // frame နှစ်ခုကို FFT တစ်ခုနဲ့ (တစ်ခု real၊ တစ်ခု imaginary)
        const g = f + 1 < f1;
        for (let i = 0; i < N; i++) { re2[i] = at(f * H + i - N) * win[i]; im2[i] = g ? at((f + 1) * H + i - N) * win[i] : 0; }
        fft(re2, im2, false);
        const A = { re: new Float32Array(K), im: new Float32Array(K) }, C = { re: new Float32Array(K), im: new Float32Array(K) };
        for (let k = 0; k < K; k++) {
          const nk = (N - k) % N, zr = re2[k], zi = im2[k], yr = re2[nk], yi = im2[nk];
          A.re[k] = (zr + yr) / 2; A.im[k] = (zi - yi) / 2; C.re[k] = (zi + yi) / 2; C.im[k] = (yr - zr) / 2;
        }
        spec[f - f0] = A; mags[f - f0] = Float32Array.from(A.re, (v, k) => Math.hypot(v, A.im[k]));
        if (g) { spec[f + 1 - f0] = C; mags[f + 1 - f0] = Float32Array.from(C.re, (v, k) => Math.hypot(v, C.im[k])); }
      }
      // ဒီ block ရဲ့ ဆူညံသံ အတိုင်းအတာ = ၂၀ percentile (စကားမပြောတဲ့ ကြားအချိန်တွေကနေ)၊ ဖိုင်လုံးရဲ့ အနိမ့်ဆုံးထက် ၂.၅ ဆ မကျော်စေ (စကားသံကို ဆူညံသံလို့ မှားမတွက်အောင်)
      const nz = new Float32Array(K);
      for (let k = 0; k < K; k++) { const col = new Float32Array(B); for (let b = 0; b < B; b++) col[b] = mags[b][k]; nz[k] = Math.min(pct(col, 0.20), 2.5 * gp[k] + 1e-6); }
      const nzs = new Float32Array(K); for (let k = 0; k < K; k++) nzs[k] = (nz[Math.max(0, k - 1)] + nz[k] + nz[Math.min(K - 1, k + 1)]) / 3;
      const G = new Float32Array(K);
      for (let b = 0; b < B; b++) {
        const m = mags[b], S = spec[b];
        for (let k = 0; k < K; k++) G[k] = Math.max(P.b, 1 - P.a * nzs[k] / (m[k] + 1e-9));
        for (let k = 0; k < K; k++) {   // ကြိမ်နှုန်း အနီးအနား ချောမွေ့စေ + အချိန်အလိုက် release နှေးနှေး (musical noise လျှော့)
          let g = (G[Math.max(0, k - 1)] + 2 * G[k] + G[Math.min(K - 1, k + 1)]) / 4;
          g = g >= prev[k] ? g : prev[k] * 0.7 + g * 0.3; prev[k] = g;
          if (k < 3) g *= hz[k];
          S.re[k] *= g; S.im[k] *= g;
        }
      }
      for (let f = f0; f < f1; f += 2) {   // ပြန်ပေါင်း (inverse FFT တစ်ခုနဲ့ frame နှစ်ခု) + overlap-add
        const A = spec[f - f0], g = f + 1 < f1, C = g ? spec[f + 1 - f0] : null;
        for (let k = 0; k < K; k++) { re2[k] = A.re[k] - (g ? C.im[k] : 0); im2[k] = A.im[k] + (g ? C.re[k] : 0); if (k > 0 && k < K - 1) { re2[N - k] = A.re[k] + (g ? C.im[k] : 0); im2[N - k] = -A.im[k] + (g ? C.re[k] : 0); } }
        fft(re2, im2, true);
        for (let i = 0; i < N; i++) { put(f * H + i - N, re2[i] * win[i]); if (g) put((f + 1) * H + i - N, im2[i] * win[i]); }
      }
      if (onProg) onProg(f1 / nF);
      await new Promise(r => setTimeout(r, 0));   // UI မခဏ မရပ်အောင်
      if (stop && stop()) return x;               // STOP နှိပ်ရင် ချက်ချင်းရပ်
    }
    return out;
  }
  const NR_NAMES = ['ပိတ်', 'အနည်း', 'အလယ်', 'ပြင်း'], NR_NOTES = ['ပိတ် — မူရင်းအသံအတိုင်း စာထုတ်မယ်', 'အနည်း — အသံ အတော်သန့်ရင် (နည်းနည်းပဲ လျှော့)', 'အလယ် — အများစုအတွက် အကြံပြု', 'ပြင်း — ဆူညံသံ အရမ်းများရင် (စကားသံ နည်းနည်း ပျော့သွားနိုင်)'];
  const nrPaint = () => { const v = nrLevel(); $$('#rsTrNr .rs-tile').forEach(x => x.classList.toggle('on', +x.dataset.v === v)); $('#rsTrNrNote').textContent = NR_NOTES[v]; };
  $$('#rsTrNr .rs-tile').forEach(x => click(x, () => { safeLsSet(NR_KEY, x.dataset.v); nrPaint(); }));
  nrPaint();
  // Transcribe ပို့မယ့် အသံကို (16 kHz mono) သန့်စင်ပြီး ပြန်ပေး — မအောင်ရင် မူရင်းအသံနဲ့ပဲ ဆက်လုပ် (စာထုတ်တာ မပျက်စေဖို့)
  async function nrPrepare(buf) {
    const lv = nrLevel(); if (!lv || !buf) return buf;
    try {
      log('🔇 Noise လျှော့နေသည်... (' + NR_NAMES[lv] + ')'); prog('Step 2 · Noise လျှော့နေသည်', 0, 'အသံကို သန့်စင်နေသည်');
      const mono = buf.numberOfChannels === 1 && buf.sampleRate === 16000 ? buf : await resampleTo16kMono(buf), sr = mono.sampleRate, src = mono.getChannelData(0);   // 16 kHz mono ဖြစ်ပြီးသားဆိုရင် ပြန်မကူးဘူး (memory သက်သာ)
      const ob = new OfflineAudioContext(1, src.length, sr).createBuffer(1, src.length, sr);   // ရလဒ်ကို ဒီ buffer ထဲ တိုက်ရိုက်ရေး
      const d = await nrDenoise(src, lv, p => prog('Step 2 · Noise လျှော့နေသည်', p, Math.round(p * 100) + '%'), () => transcribeAborted, ob.getChannelData(0));
      if (d === src) return buf;   // STOP နှိပ်ထားလို့ မလုပ်တော့ဘူး
      log('✓ Noise လျှော့ပြီး'); return ob;
    } catch (e) { log('⚠ Noise လျှော့လို့ မရပါ — မူရင်းအသံနဲ့ပဲ ဆက်လုပ်မည်: ' + ((e && e.message) || e)); return buf; }
  }

  // ---- Step 2: STOP / RESUME ----
  // STOP   — Media→SRT tab ရဲ့ ရပ်တန့်စနစ်ကိုပဲ သုံးတယ် (လက်ရှိ chunk တွေကို ချက်ချင်းရပ်၊ ရပြီးသား စာတွေ မပျက်ဘူး)
  // RESUME — ရပ်ထားတဲ့ နောက် ရပြီးသားစာတွေကို မဖျက်ဘဲ၊ မပြီးသေးတဲ့ အသံအပိုင်းတွေကိုပဲ ဆက်စာထုတ်တယ် (RETRY MISSING ရဲ့ code ကို သုံးတယ်)
  let trStoppedFor = null;   // ရပ်ထားချိန်က (တစ်ပိုင်းတစ်စ) ST.subs array — identity နဲ့ မှတ်တယ်၊ တခြား project / file ပြောင်းရင် Resume အလိုလို ပျောက်မယ်
  const TR_JOBS = ['#rsTr', '#rsTrRetry', '#rsTrResume'];
  const trBusy = () => TR_JOBS.some(id => $(id).disabled);
  function trCtlPaint() {
    $('#rsTrStop').disabled = !trBusy();
    $('#rsTrResume').hidden = !(trStoppedFor && trStoppedFor === ST.subs && ST.subs.length && !trBusy());
  }
  TR_JOBS.forEach(id => new MutationObserver(trCtlPaint).observe($(id), { attributes: true, attributeFilter: ['disabled'] }));
  $('#rsTrStop').addEventListener('click', () => {
    if (!trBusy()) return;
    try { handleStopTranscribe(); } catch (e) { transcribeAborted = true; }
    $('#rsTrStop').disabled = true; log('■ ရပ်နေသည်... (ရပြီးသားစာတွေ မပျက်ပါ — ပြီးရင် RESUME နှိပ်ပြီး ဆက်လုပ်နိုင်ပါတယ်)');
  });
  trCtlPaint();
  if (!document.getElementById('rsTrCtlCss')) {   // STOP: ပြေးနေတုန်း အနီအစိုင်း၊ မပြေးတုန်း မီးခိုးရောင်နဲ့ စာဖတ်လို့ရအောင် (Step 5 ရဲ့ Stop နဲ့ တူအောင်)
    const st = document.createElement('style'); st.id = 'rsTrCtlCss';
    st.textContent = 'html[data-theme] main button#rsTrStop{background:#d6282b!important;color:#fff!important;border:1px solid #d6282b!important;opacity:1!important;box-shadow:0 6px 16px rgba(214,40,43,.28)!important;cursor:pointer}'
      + 'html[data-theme] main button#rsTrStop *{color:#fff!important}'
      + 'html[data-theme] main button#rsTrStop:disabled{background:rgba(255,255,255,.08)!important;color:#aab0d6!important;border:1px solid rgba(255,255,255,.18)!important;box-shadow:none!important;opacity:1!important;cursor:not-allowed}'
      + 'html[data-theme] main button#rsTrStop:disabled *{color:#aab0d6!important}';
    document.head.appendChild(st);
  }
  run('#rsTr', async () => {
    if (!ST.file) return log('⚠ ဗီဒီယို အရင်ရွေးပါ (Step 1)');
    if (!getTranscribeCredentialPool().length) return log('⚠ Gladia / Groq / AssemblyAI key မရှိပါ — အပေါ်က API KEYS မှာ ထည့်ပါ');
    transcribeAborted = false; trStoppedFor = null; trCtlPaint();
    const num = (inp, d, min) => Math.max(parseInt(inp && inp.value, 10) || d, min);
    const maxRetries = num(transcribeMaxRetriesInput, 2, 1), timeoutSec = num(transcribeTimeoutSecInput, 120, 10), chunkSec = num(transcribeChunkSizeInput, 60, 15), workers = num(transcribeWorkerCountInput, 3, 1);
    log('Audio decode လုပ်နေသည်...'); prog('Step 2 · Audio decode', null, 'ဗီဒီယိုထဲက အသံကို ဖတ်နေသည် (' + (ST.file.size / 1048576).toFixed(0) + ' MB)');
    const buf = await decodeMediaToAudioBuffer(ST.file, m => log(m)); ST.dur = buf.duration;
    const trBuf = await nrPrepare(buf);   // Noise လျှော့ (ပိတ်ထားရင် မူရင်းအတိုင်း)
    log('စာထုတ်နေသည်...'); prog('Step 2 · စာထုတ်နေသည်', 0, 'chunk များ စတင်နေသည်');
    const n = cueVal(); cueEl.value = String(n); cuePaint(); safeLsSet(cueKey(), String(n));
    const dur = [Math.min(20, Math.round((2.5 + n * 0.15) * 10) / 10), Math.min(24, Math.round((4 + n * 0.16) * 10) / 10)]; // same values as the old 14/24/36/50 presets, interpolated for any number
    const keep = { cjk: { ...PHRASE_OPTS.cjk }, latin: { ...PHRASE_OPTS.latin } }, keepFn = window.applyCueMaxChars;
    window.applyCueMaxChars = () => {
      Object.assign(PHRASE_OPTS.cjk, { maxChars: n, minChars: Math.min(6, Math.floor(n / 3)), maxDurSec: dur[0] });
      Object.assign(PHRASE_OPTS.latin, { maxChars: n * 3, minChars: Math.min(24, n), maxDurSec: dur[1] });
    };
    let res; const keepTP = window.updateTranscribeChunkProgress; // script.js reports finished chunks here -> mirror them on the card
    window.updateTranscribeChunkProgress = (d, t) => { if (keepTP) keepTP(d, t); prog('Step 2 · စာထုတ်နေသည်', t ? d / t : 0, d + ' / ' + t + ' အပိုင်း'); };
    try { res = await transcribeMediaWithWorkers(trBuf, chunkSec, workers, transcribeLangSelect.value, maxRetries, timeoutSec, m => log(m), true); }
    finally { window.updateTranscribeChunkProgress = keepTP; window.applyCueMaxChars = keepFn; Object.assign(PHRASE_OPTS.cjk, keep.cjk); Object.assign(PHRASE_OPTS.latin, keep.latin); }
    if (transcribeAborted && !(res.srt && parseSrt(res.srt).length)) { prog('Step 2 · ရပ်လိုက်သည်', null, 'စာ မရသေးပါ'); return log('■ ရပ်လိုက်သည် — စာ မရသေးပါ (စာထုတ်မည် ကို ပြန်နှိပ်ပါ)'); }
    ST.subs = res.srt ? parseSrt(res.srt) : []; if (!ST.subs.length) throw new Error('စာ မထွက်ပါ'); ST.subSig = sigOf();
    ST.ctx = res.ctx ? Object.assign({}, res.ctx, { fileName: ST.file.name, duration: ST.dur, chunkSizeSec: chunkSec, workerCount: workers, maxRetries, timeoutSec, useWaveformSync: true, retriedEmpty: [] }) : null;
    if (transcribeAborted) { // STOP နှိပ်ထားတယ် — ရပြီးသား cue တွေကို ထားပြီး RESUME ပေါ်စေ၊ Step 2 ကို မပြီးသေးဘူးလို့ မှတ်
      trStoppedFor = ST.subs; renderSegs(); refreshList(); trCtlPaint(); prog('Step 2 · ရပ်ထားသည်', null, ST.subs.length + ' segments (တစ်ပိုင်း)'); if (window.History2) History2.recapDirty();
      return log('■ ရပ်ထားသည် — ရပြီးသား cue ' + ST.subs.length + ' ခု ကျန်ပါတယ်။ ကျန်တာကို RESUME နှိပ်ပြီး ဆက်လုပ်ပါ');
    }
    await autoFillGaps(); // Step 2 ပြီးတာနဲ့ အသံရှိပြီး စာမပါတဲ့ နေရာကို တစ်ကြိမ် အလိုအလျောက် ပြန်ဖြည့်မယ် (default ပိတ်ထားသည်၊ ဖွင့်ချင်ရင် localStorage 'neoyangon_recap_autofill' = '1')
    const used = Object.entries(res.providerCounts || {}).map(([p, c]) => p.toUpperCase() + ':' + c).join(' ');
    renderSegs(); mark(2); prog('Step 2 · Transcribe ✓', 1, ST.subs.length + ' segments'); log('✓ Segments ' + ST.subs.length + ' ခု' + (used ? ' · ' + used : ''));
    try { await nvCheck(); } catch (e) { /* အမှိုက်စာ အလိုအလျောက်စစ်တာ မရရင် ကျော် — အောက်က CHECK ခလုတ်နဲ့ ကိုယ်တိုင် စစ်လို့ရ */ }
  });

  // ---- 3 Translate: the SRT Translator tab's own engine + prompt + settings ----
  run('#rsTl', async () => {
    if (!ST.subs.length) return log('⚠ Transcription အရင်လုပ်ပါ (Step 2)');
    if (!getKeys().length) return log('⚠ Gemini key မရှိပါ — အပေါ်က API KEYS မှာ ထည့်ပါ');
    translationAborted = false;
    const g = (inp, d, min) => Math.max(parseInt(inp.value, 10) || d, min), lang = targetLangSelect.value, to = g(timeoutSecInput, 60, 5);
    log('ဘာသာပြန်နေသည်... (' + lang + ') — SRT ဘာသာပြန် tab ရဲ့ prompt အတိုင်း'); prog('Step 3 · ဘာသာပြန်နေသည်', 0, 'စတင်နေသည်');
    const keepTr = window.updateTransProgress; let obs = null; // script.js reports finished chunks here -> mirror them on the card
    window.updateTransProgress = (d, t) => { if (keepTr) keepTr(d, t); prog('Step 3 · ဘာသာပြန်နေသည်', t ? d / t : 0, d + ' / ' + t + ' အပိုင်း'); };
    try {
      ST.subs = await translateSrtWithWorkers(ST.subs, chunkNow(ST.subs.length), lang, g(workerCountInput, 3, 1), g(maxRetriesInput, 3, 1), to);
      if (!translationAborted && isProofreadEnabled()) {
        log('Proofread လုပ်နေသည်...'); prog('Step 3 · Proofread', null, 'စစ်နေသည်');
        obs = new MutationObserver(() => { const m = [...transLogBox.textContent.matchAll(/Proofread (\d+)\/(\d+)/g)].pop(); if (m) prog('Step 3 · Proofread', +m[1] / +m[2], m[1] + ' / ' + m[2] + ' အပိုင်း'); });
        obs.observe(transLogBox, { childList: true, subtree: true, characterData: true });
        await proofreadTranslatedSubs(ST.subs, lang, to);
      }
    } finally { window.updateTransProgress = keepTr; if (obs) obs.disconnect(); }
    renderSegs(); mark(3); prog('Step 3 · ဘာသာပြန် ✓', 1, ST.subs.length + ' segments'); log('✓ ဘာသာပြန်ပြီး — စာကို ပြင်လို့ရပါတယ်');
  });

  // ---- 3b Manual: copy the prompt, translate anywhere else, paste the JSON back ----
  const setMode = m => {
    safeLsSet('neoyangon_recap_tl_mode', m);
    $$('#rsMode span').forEach(x => x.classList.toggle('on', x.dataset.m === m));
    $('#rsTlAuto').hidden = m !== 'auto'; $('#rsTlManual').hidden = m !== 'manual';
    $$('#rsTlSet > *').forEach((n, i) => { n.hidden = m === 'manual' && i > 1; }); // Workers / Timeout / Retries / Proofread are Auto-only
    if (m === 'manual') refreshParts();
  };
  $$('#rsMode span').forEach(x => click(x, () => setMode(x.dataset.m)));
  const partSize = () => Math.max(chunkNow(ST.subs.length), 1);
  const partRange = () => { const n = ST.subs.length, sz = partSize(), k = +$('#rsPart').value || 0; return [Math.min(k * sz, n), Math.min((k + 1) * sz, n)]; };
  function refreshParts() {
    const n = ST.subs.length, sz = partSize(), parts = Math.max(Math.ceil(n / sz), 1), sel = $('#rsPart'), keep = +sel.value || 0;
    sel.innerHTML = ''; for (let k = 0; k < parts; k++) { const o = document.createElement('option'); o.value = k; o.textContent = `Part ${k + 1}/${parts} · #${k * sz + 1}–${Math.min((k + 1) * sz, n)}`; sel.appendChild(o); }
    sel.value = Math.min(keep, parts - 1); $('#rsPartBox').hidden = parts < 2; $('#rsImport').disabled = !n;
  }
  chunkSizeInput.addEventListener('input', () => { if (!$('#rsTlManual').hidden) refreshParts(); });
  rsChunkIn.addEventListener('input', () => { if (!$('#rsTlManual').hidden) refreshParts(); });
  $('#rsPaste').addEventListener('input', () => { $('#rsImport').disabled = !ST.subs.length || !$('#rsPaste').value.trim(); });

  const copyText = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back below */ }
    try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(t); t.focus(); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch (e) { return false; }
  };
  // More recap styles. They all use the same {id,text} output format as SHORT RECAP / CASUAL STORYTELLING; only the style sentence differs.
  const RS_STYLES = {
    detailed: ['DETAILED RECAP', 'this is a detailed movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} with rich, clear detail as a third-person narrator: say who does what, where, why and how it connects to what just happened, so a listener who has not seen the video fully understands the story. A line may take up to about 1.3 times as long to speak as its source line when the extra detail is needed, but never add plot facts that are not in the lines or their neighbouring context.'],
    fast: ['FAST-PACED RECAP', 'this is a fast-paced, high-energy movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} with quick, punchy spoken sentences that keep the momentum going: lead with the action, cut filler and repetition, and keep each line no longer to speak than its source line so the voice-over keeps up with the video.'],
    cinematic: ['CINEMATIC RECAP', 'this is a cinematic movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} like a film-trailer narrator: vivid, atmospheric wording that lets the listener picture the scene and feel the mood, with a confident storytelling rhythm. Keep each line about as long to speak as its source line so it fits the timing.'],
    emotional: ['EMOTIONAL RECAP', 'this is an emotional movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} with the feeling of the moment up front (sadness, joy, longing, warmth, fear or hope, chosen by what the line actually shows) using heartfelt wording a listener can feel, without exaggerating beyond the scene. Keep each line about as long to speak as its source line so it fits the timing.'],
    dramatic: ['DRAMATIC RECAP', 'this is a dramatic, suspenseful movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} so the tension, danger, stakes and shocks are felt: short charged sentences, build suspense, and land every turning point with weight. Keep each line about as long to speak as its source line so it fits the timing.'],
    comedy: ['COMEDY RECAP', 'this is a humorous movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} in a light, witty, playful tone with funny phrasing and amusing observations, like a comedian narrating the story. Keep the story clear and the facts unchanged, keep the humour clean and friendly, and never mock real people or groups. Keep each line about as long to speak as its source line so it fits the timing.'],
    literal: ['LITERAL RECAP', 'this is a literal retelling, not a summary. Render each numbered line in {lang} as close to the meaning of the source line as possible, keeping every fact, name, number, order and tone, while still sounding like natural spoken {lang} rather than word-for-word text. Do not shorten, embellish or add storyteller commentary; each line may take as long to speak as its source needs.'],
    explainer: ['EXPLAINER RECAP', 'this is an explainer-style movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} in simple, clear words, and whenever a line contains something hard to follow (a technical term, a plan, a rule, a reference to earlier events, a cultural or historical detail) add a short plain explanation inside the same line so a listener with no background understands. Use only facts from the lines and their neighbouring context and never invent explanations. A line may take up to about 1.3 times as long to speak as its source line when the explanation is needed.'],
    hybrid: ['HYBRID RECAP', 'this is a hybrid movie-recap narration, not a literal subtitle translation. Retell each numbered line in {lang} with ONE consistent narrator voice, but pick the best style for each line: suspenseful and punchy for tense moments, heartfelt for emotional moments, light for funny moments, clear and simple for confusing information, and plain storytelling otherwise. Never jump between unrelated tones inside one line. Keep each line about as long to speak as its source line so it fits the timing.']
  };
  const rsStylePrompt = (key, lang, n) => `MODE: ${RS_STYLES[key][0]} — ${RS_STYLES[key][1].replace(/\{lang\}/g, lang)} The input below has exactly ${n} numbered lines. OUTPUT FORMAT (this replaces the "JSON array of strings" format given further below): return ONE JSON array with exactly ${n} objects, one per numbered line, in order, like [{"id":1,"text":"..."},{"id":2,"text":"..."}], where "id" is the line number shown below and "text" is the ${lang} string for that line. Count the objects before you answer: never merge two lines into one object and never leave a number out (a short or filler line still gets its own very short text). Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines), and do not invent plot facts. Never lose the meaning of the source line. Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" this style takes priority.\n\n`;
  function buildManualPrompt(retell) {
    if (!ST.subs.length) throw new Error('Transcription အရင်လုပ်ပါ (Step 2)');
    const [a, b] = partRange(), part = ST.subs.slice(a, b), lang = targetLangSelect.value, lines = part.map(s => (s.textLines || []).join('\n'));
    const ctx = { startNumber: a + 1, before: ST.subs.slice(Math.max(0, a - 3), a).map(s => (s.textLines || []).join('\n')), after: ST.subs.slice(b, b + 3).map(s => (s.textLines || []).join('\n')) };
    const cps = lang === 'Myanmar (Burmese)' ? getReadingBudgetCps() : 0; if (cps) ctx.budgets = computeReadingBudgets(part, cps);
    let prompt = buildTranslationPrompt(lines, lang, ctx);
    if (retell === 'short') prompt = `MODE: SHORT RECAP — this is a fast-paced movie-recap narration, not a literal subtitle translation. Retell each numbered line in ${lang} in clear, punchy third-person storyteller wording that is SHORTER than the source line: keep only the key action, event or emotion, drop filler, repetition and small talk, and use short simple spoken sentences so the voice-over finishes inside the time of that line. The input below has exactly ${lines.length} numbered lines. OUTPUT FORMAT (this replaces the "JSON array of strings" format given further below): return ONE JSON array with exactly ${lines.length} objects, one per numbered line, in order, like [{"id":1,"text":"..."},{"id":2,"text":"..."}], where "id" is the line number shown below and "text" is the ${lang} string for that line. Count the objects before you answer: never merge two lines into one object and never leave a number out (a short or filler line still gets its own very short text). Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines; if a line is only filler, still output a very short natural phrase for it, never an empty string). Never lose the main meaning of the source line and do not invent plot facts. Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" this short recap style takes priority.\n\n` + prompt;
    else if (retell === 'dialogue') prompt = `MODE: DIALOGUE RECAP — this is a movie-recap narration that must sound like real people talking, not a literal subtitle translation. Rewrite each numbered line in ${lang}. If a line is spoken by a character, write it as natural spoken dialogue in that character's own voice: use the pronouns, politeness level and sentence endings that fit a male or a female speaker and the relationship between the speakers, and keep the emotion (anger, fear, love, humour), without quotation marks or speaker labels. If a line is narration or description, write it as an engaging third-person recap narrator. Decide from the context which one each line is; when unsure, treat it as narration. The input below has exactly ${lines.length} numbered lines. OUTPUT FORMAT (this replaces the "JSON array of strings" format given further below): return ONE JSON array with exactly ${lines.length} objects, one per numbered line, in order, like [{"id":1,"text":"..."},{"id":2,"text":"..."}], where "id" is the line number shown below and "text" is the ${lang} string for that line. Count the objects before you answer: never merge two lines into one object and never leave a number out (a short or filler line still gets its own very short text). Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines), keep each line about as long to speak as its source line so it fits the timing, and do not invent plot facts. Never lose the meaning of the source line. Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" this style takes priority.\n\n` + prompt;
    else if (retell === 'casual') prompt = `MODE: CASUAL STORYTELLING — retell each numbered line in ${lang} in a relaxed, friendly, everyday spoken style, as if a friend is telling the story over a cup of tea: simple common words, short natural sentences, a light and warm tone, and no stiff, formal or bookish wording. The input below has exactly ${lines.length} numbered lines. OUTPUT FORMAT (this replaces the "JSON array of strings" format given further below): return ONE JSON array with exactly ${lines.length} objects, one per numbered line, in order, like [{"id":1,"text":"..."},{"id":2,"text":"..."}], where "id" is the line number shown below and "text" is the ${lang} string for that line. Count the objects before you answer: never merge two lines into one object and never leave a number out (a short or filler line still gets its own very short text). Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines), keep each line about as long to speak as its source line so it fits the timing, and do not invent plot facts. Never lose the meaning of the source line. Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" this style takes priority.\n\n` + prompt;
    else if (retell === 'custom') { const extra = ($('#rsCpTx').value || '').trim(); if (!extra) throw new Error('Custom prompt — ညွှန်ကြားချက်ကို အပေါ်က box ထဲမှာ အရင်ရေးပါ'); prompt = `MODE: CUSTOM — write each numbered line in ${lang} following these extra instructions from the user:\n<<<\n` + extra + `\n>>>\nThe input below has exactly ${lines.length} numbered lines. OUTPUT FORMAT (this replaces the "JSON array of strings" format given further below): return ONE JSON array with exactly ${lines.length} objects, one per numbered line, in order, like [{"id":1,"text":"..."},{"id":2,"text":"..."}], where "id" is the line number shown below and "text" is the ${lang} string for that line. Count the objects before you answer: never merge two lines into one object and never leave a number out (a short or filler line still gets its own very short text). Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines), never lose the meaning of the source line and do not invent plot facts. Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" the user's instructions above take priority.\n\n` + prompt; }
    else if (typeof retell === 'string' && RS_STYLES[retell]) prompt = rsStylePrompt(retell, lang, lines.length) + prompt;
    else if (retell) prompt = `MODE: RETELL — this is a movie-recap narration, not a literal subtitle translation. Retell each numbered line in ${lang} as an engaging third-person recap narrator would say it: say who does what, keep the story flowing naturally from one line to the next, and use storyteller wording instead of word-for-word subtitles. The input below has exactly ${lines.length} numbered lines. OUTPUT FORMAT (this replaces the "JSON array of strings" format given further below): return ONE JSON array with exactly ${lines.length} objects, one per numbered line, in order, like [{"id":1,"text":"..."},{"id":2,"text":"..."}], where "id" is the line number shown below and "text" is the ${lang} string for that line. Count the objects before you answer: never merge two lines into one object and never leave a number out (a short or filler line still gets its own very short text). Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines), keep each line about as long to speak as its source line so it fits the timing, and do not invent plot facts. Never lose the meaning of the source line. Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" this retell style takes priority.\n\n` + prompt;
    else prompt = `MODE: TRANSLATE — translate each numbered line into ${lang} faithfully: keep the full meaning, facts, names, numbers, tone and the speaker's intent of the source line, with no summarising, no embellishing and no added commentary. The input below has exactly ${lines.length} numbered lines. OUTPUT FORMAT (this replaces the "JSON array of strings" format given further below): return ONE JSON array with exactly ${lines.length} objects, one per numbered line, in order, like [{"id":1,"text":"..."},{"id":2,"text":"..."}], where "id" is the line number shown below and "text" is the ${lang} string for that line. Count the objects before you answer: never merge two lines into one object and never leave a number out (a short or filler line still gets its own very short text). Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines; if a line is only filler, still output a very short natural phrase for it, never an empty string). Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" this translation style takes priority.\n\n` + prompt;
    if (a > 0) { // ids are the real cue numbers (Part 2 starts right after Part 1 ends), not a restart at 1
      prompt = prompt.split('[{"id":1,"text":"..."},{"id":2,"text":"..."}]').join(`[{"id":${a + 1},"text":"..."},{"id":${a + 2},"text":"..."}]`);
      prompt = `NUMBERING: the numbered lines below run from ${a + 1} to ${b}. Every "id" in your answer must be exactly the number printed in front of its line (${a + 1} to ${b}); never restart at 1.\n\n` + prompt;
    }
    return prompt;
  }
  [['#rsCpTr', false, 'Translate prompt'], ['#rsCpRt', true, 'Retell prompt'], ['#rsCpSh', 'short', 'Short recap prompt'], ['#rsCpDl', 'dialogue', 'Dialogue prompt'], ['#rsCpCa', 'casual', 'Casual prompt'], ['#rsCpCu', 'custom', 'Custom prompt'], ['#rsCpDe', 'detailed', 'Detailed prompt'], ['#rsCpFa', 'fast', 'Fast-paced prompt'], ['#rsCpCi', 'cinematic', 'Cinematic prompt'], ['#rsCpEm', 'emotional', 'Emotional prompt'], ['#rsCpDr', 'dramatic', 'Dramatic prompt'], ['#rsCpCo', 'comedy', 'Comedy prompt'], ['#rsCpLi', 'literal', 'Literal prompt'], ['#rsCpEx', 'explainer', 'Explainer prompt'], ['#rsCpHy', 'hybrid', 'Hybrid prompt']].forEach(([id, retell, label]) => run(id, async () => {
    const prompt = buildManualPrompt(retell), ok = await copyText(prompt), box = $('#rsPrompt'), btn = $(id);
    if (ok) { box.hidden = true; btn.textContent = '✓ Copied'; setTimeout(() => { btn.textContent = label; }, 1600); log('✓ Prompt copy လုပ်ပြီး (' + (retell === true ? 'Retell' : retell || 'Translate') + ', ' + prompt.length + ' စာလုံး) — ChatGPT/Gemini မှာ paste လုပ်ပါ'); }
    else { box.value = prompt; box.hidden = false; box.focus(); box.select(); log('⚠ Auto copy မရပါ — အောက်က box ထဲက စာကို ရွေးပြီး ကိုယ်တိုင် copy လုပ်ပါ'); }
  }));

  // Last resort for "almost JSON" that JSON.parse rejects (very common with Burmese dialogue): a trailing comma, a plain " inside a
  // subtitle that was not escaped, ' quotes instead of ", unquoted keys, or an answer that was cut off before the closing ].
  // Instead of failing the whole paste it pulls every complete {id, text} pair out one by one (missing numbers are left blank by Import).
  function salvageObjects(t) {
    const s = String(t).replace(/[\u201c\u201d]/g, '"');
    const re = /\{\s*["']?id["']?\s*:\s*["']?(\d+)["']?\s*,\s*["']?(?:text|translation|translatedText|t|output)["']?\s*:\s*(["'])([\s\S]*?)\2\s*,?\s*\}/g;
    const unesc = x => {
      x = x.replace(/[ \t]*[\r\n]+[ \t]*/g, ' ');
      try { return JSON.parse('"' + x.replace(/\\"|"/g, '\\"') + '"'); } catch (e) { return x.replace(/\\n/g, '\n').replace(/\\"/g, '"'); }
    };
    const out = []; let m;
    while ((m = re.exec(s)) !== null) out.push({ id: +m[1], text: unesc(m[3]) });
    return out.length ? out : null;
  }
  // Accepts a JSON array of strings (what the prompt asks for), an object holding such an array, an array of
  // {id,text}-style objects, or a plain numbered list — whatever the other AI happened to return.
  function parseImported(raw) {
    let t = String(raw).replace(/^\uFEFF/, '').trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
    t = t.replace(/^\\\[/, '[').replace(/\\\]$/, ']'); // some chat apps copy the outer brackets as \[ ... \]
    // Enter / Tab inside a "string" (copy-paste line wrapping) is not valid JSON -> turn it into a space
    const joinWrapped = s => s.replace(/"(?:\\[\s\S]|[^"\\])*"/g, q => q.replace(/[ \t]*[\r\n]+[ \t]*/g, ' ').replace(/\t/g, ' '));
    const read = s => {
      const from = s.search(/\[\s*["{]/), list = [s]; if (from >= 0) list.push(s.slice(from, s.lastIndexOf(']') + 1)); // also skips text around the array
      for (const c of list) { try { const j = JSON.parse(joinWrapped(c)), a = Array.isArray(j) ? j : j && Object.values(j).find(Array.isArray); if (a) return a; } catch (e) { /* try the next way */ } }
      return null;
    };
    // curly quotes “ ” are changed only if the text cannot be read as it is: inside a subtitle they are normal characters
    let arr = read(t);
    if (!arr) { t = t.replace(/[\u201c\u201d]/g, '"'); arr = read(t); }
    if (!arr) { try { arr = extractJsonArray(t); } catch (e) { /* try numbered lines */ } }
    if (!arr) arr = salvageObjects(t); // almost-JSON: trailing comma, un-escaped " inside a subtitle, ' quotes, or output cut off before the closing ]
    if (!arr) { const nl = t.split(/\r?\n/).map(x => x.match(/^\s*(\d+)\s*[.)\]:-]\s*(.+)$/)).filter(Boolean); if (nl.length) arr = nl.map(m => m[2].trim().replace(/^"|",?$/g, '')); }
    if (!arr) throw new Error('JSON ဖတ်မရပါ — [ ] ထဲက စာတန်းတွေပါတဲ့ JSON array ကို paste လုပ်ပါ');
    const pick = x => typeof x === 'string' ? x : x && typeof x === 'object' ? String(x.text ?? x.translation ?? x.translatedText ?? x.t ?? x.output ?? '') : String(x ?? '');
    let ids = null;
    if (arr.length && arr.every(x => x && typeof x === 'object')) { // objects carrying their own number -> order by it
      const idk = ['id', 'n', 'no', 'num', 'index'].find(k => arr.every(x => Number.isFinite(+x[k])));
      if (idk) { arr = arr.slice().sort((x, y) => x[idk] - y[idk]); ids = arr.map(x => +x[idk]); }
    }
    const res = arr.map(x => pick(x).replace(/\\+n/g, '\n')); // a "\n" that arrived double-escaped (\\n) is a line break, not text
    if (ids) res.ids = ids; // line numbers the other AI wrote: used when it left some lines out
    return res;
  }
  run('#rsImport', async () => {
    if (!ST.subs.length) throw new Error('Transcription အရင်လုပ်ပါ (Step 2)');
    let items = parseImported($('#rsPaste').value), [a, b] = partRange(), need = b - a;
    let from = a, count = need;
    if (items.ids && a > 0 && items.ids.every(n => Number.isInteger(n) && n >= a + 1 && n <= b)) items.ids = items.ids.map(n => n - a); // real cue numbers -> position inside this Part
    if (items.length === ST.subs.length && ST.subs.length !== need) { from = 0; count = ST.subs.length; } // whole file pasted while a part is selected
    else if (items.length !== need) {
      if (items.ids && items.ids.every(n => Number.isInteger(n) && n >= 1 && n <= need)) { // lines carry their own numbers: put each text on its own line, leave the missing numbers blank
        const al = new Array(need).fill(''); items.forEach((t, i) => { al[items.ids[i] - 1] = t; });
        const miss = al.map((t, i) => String(t).trim() ? 0 : i + 1).filter(Boolean); items = al;
        log(`⚠ ပါလာတဲ့ နံပါတ်အတိုင်း ထည့်ပြီး — မပါတဲ့ ${miss.length} ကြောင်း ဗလာထားတယ် (#${miss.map(n => n + a).join(', #')})`);
      } else throw new Error(`စာကြောင်းရေ မကိုက်ပါ — ပါလာတာ ${items.length} ကြောင်း၊ လိုတာ ${need} ကြောင်း (Part ရွေးထားတာ မှန်လား စစ်ပါ)`);
    }
    items.slice(0, count).forEach((t, i) => { ST.subs[from + i].translatedText = applyGlossary(String(t).trim()); });
    const empty = items.filter(t => !String(t).trim()).length;
    renderSegs(); mark(3); $('#rsPaste').value = ''; $('#rsImport').disabled = true;
    log(`✓ Import ပြီး — ${count} ကြောင်း${empty ? ' (ဗလာ ' + empty + ' ကြောင်း ပါတယ်)' : ''}` + (ST.subs.some(x => !(x.translatedText || '').trim()) ? ' · ကျန်တဲ့ Part တွေကိုလည်း ဆက်လုပ်ပါ' : ' · စာကို ပြင်လို့ရပါတယ်'));
  });
  setMode(safeLsGet('neoyangon_recap_tl_mode') === 'manual' ? 'manual' : 'auto');

  // ---- Nara (free, runs in the phone's browser): voice picker sheet like the reference app ----
  // Tabs  [Voice Over | Nara]  ->  card "Thazin · Speed 1.2x · Offline"  ->  bottom sheet "Select Nara voice":
  // each voice has Download / (Play sample + Delete once downloaded), a Speed slider, Close / Select.
  const spEl = document.getElementById('speedSlider');
  const NARA_IDS = ['shoon', 'thazin', 'ko-banyar', 'htet-myat'], NT = () => window.NaraTTS;
  const naraSel = $('#rsNara'), setNaraSt = (m, p) => { $('#rsNaraSt').textContent = m || ''; if (typeof p === 'number') prog('Nara voice ဒေါင်းနေသည်', p / 100, m); },
    setNaraBusy = (m, p) => { setNaraSt(m, p); if (typeof p !== 'number') prog('Nara voice', null, m); }; // waiting steps with no percentage
  const spTxt = () => (+spEl.value || 1).toFixed(1) + 'x';
  let naraOn = NARA_IDS.includes(safeLsGet('neoyangon_recap_nara'));
  let naraPick = NARA_IDS.includes(safeLsGet('neoyangon_recap_nara_pick')) ? safeLsGet('neoyangon_recap_nara_pick') : (naraOn ? safeLsGet('neoyangon_recap_nara') : '');
  async function naraStatus() {
    const v = naraSel.value; if (!v) return '';
    if (!NT()) return '⚠ nara.js မတွေ့ပါ';
    return (await NT().isCached(v)) ? '✓ ' + NT().nameOf(v) + ' ဖုန်းထဲမှာ ရှိပြီး (ပြန်မဒေါင်းရ)' : NT().nameOf(v) + ' — မဒေါင်းရသေးပါ (~' + NT().sizeMB + ' MB၊ တစ်ခါပဲ)';
  }
  async function paintNara() {
    $$('#nvSeg span').forEach(x => x.classList.toggle('on', (x.dataset.m === 'nara') === naraOn));
    $('#nvBox').hidden = !naraOn;
    $('#nvName').textContent = naraPick && NT() ? NT().nameOf(naraPick) : 'Nara voice ရွေးပါ';
    let sub = 'နှိပ်ပြီး ရွေးပါ';
    if (!NT()) sub = '⚠ nara.js မတွေ့ပါ';
    else if (naraPick) sub = 'Speed ' + spTxt() + ' · ' + ((await NT().isCached(naraPick)) ? 'Offline' : 'မဒေါင်းရသေးပါ');
    $('#nvSub').textContent = sub; setNaraSt(await naraStatus());
  }
  function applyNara() {
    naraSel.value = naraOn && naraPick ? naraPick : '';
    safeLsSet('neoyangon_recap_nara', naraSel.value); safeLsSet('neoyangon_recap_nara_pick', naraPick); paintNara();
  }
  const sheet = document.createElement('div'); sheet.id = 'nvSheet'; sheet.hidden = true;
  sheet.innerHTML = `<div class="nv-box"><h3>Select Nara voice</h3><div id="nvList" class="nv-list"></div>
    <label class="nv-speed"><span>Speed</span><b id="nvSpV"></b><input id="nvSp" type="range" min="0.5" max="2" step="0.1"></label>
    <p class="nv-msg" id="nvMsg"></p>
    <div class="nv-btns"><button type="button" id="nvClose">Close</button><button type="button" id="nvSelect" class="pri">Select</button></div></div>`;
  document.body.appendChild(sheet);
  const sq = s => sheet.querySelector(s), nvMsg = m => { sq('#nvMsg').textContent = m || ''; };
  let nvSel = naraPick || 'shoon', nvBusy = false, nvPlay = null; const dlState = {};
  async function nvRender() {
    if (!NT()) { sq('#nvList').innerHTML = '<p class="nv-msg">⚠ nara.js မတွေ့ပါ</p>'; return; }
    const rows = [];
    for (const id of NARA_IDS) {
      const ok = await NT().isCached(id), p = dlState[id], dl = p !== undefined;
      const act = dl ? `<span class="nv-pct">${p}%</span>`
        : ok ? '<button type="button" class="nv-b" data-a="pv" aria-label="Play sample"><i class="fa-solid fa-play"></i></button><button type="button" class="nv-b dng" data-a="rm" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>'
          : '<button type="button" class="nv-b" data-a="dl" aria-label="Download"><i class="fa-solid fa-download"></i></button>';
      rows.push(`<div class="nv-row${id === nvSel ? ' on' : ''}${ok ? ' ok' : ''}" data-v="${id}" tabindex="0"><span class="nv-chk">${ok ? '<i class="fa-solid fa-check"></i>' : ''}</span>
        <div class="nv-in"><b>${NT().nameOf(id)}</b><small>${dl ? 'ဒေါင်းနေသည်...' : ok ? 'Downloaded · ' + NT().sizeMB + ' MB' : NT().sizeMB + ' MB'}</small>${dl ? `<span class="nv-pb"><span style="width:${p}%"></span></span>` : ''}</div><span class="nv-act">${act}</span></div>`);
    }
    sq('#nvList').innerHTML = rows.join('');
  }
  function nvProgress(id, m, p) {
    dlState[id] = p; nvMsg(m); const row = sq('.nv-row[data-v="' + id + '"]'); if (!row) return;
    const a = row.querySelector('.nv-pct'), b = row.querySelector('.nv-pb span'); if (a) a.textContent = p + '%'; if (b) b.style.width = p + '%';
    prog('Nara voice ဒေါင်းနေသည်', p / 100, m);
  }
  async function nvDownload(id) {
    if (nvBusy || dlState[id] !== undefined) return; dlState[id] = 0; nvRender();
    try { await NT().download(id, (m, p) => nvProgress(id, m, p)); nvMsg('✓ ' + NT().nameOf(id) + ' ဒေါင်းပြီး — Play နဲ့ နမူနာ နားထောင်နိုင်ပါပြီ'); log('✓ Nara ' + NT().nameOf(id) + ' ဒေါင်းပြီး'); }
    catch (e) { nvMsg('✗ ' + e.message); log('✗ ' + e.message); }
    finally { delete dlState[id]; idle(); nvRender(); paintNara(); }
  }
  function nvStop() { if (nvPlay) { try { nvPlay.src.stop(); } catch (e) { /* already stopped */ } try { nvPlay.ctx.close(); } catch (e) { /* closed */ } nvPlay = null; } }
  async function nvPreview(id) {
    if (nvBusy) return; nvBusy = true; nvStop();
    try {
      const { pcmBuffer, sampleRate } = await NT().preview(id, m => nvMsg(m)), i16 = new Int16Array(pcmBuffer), f = new Float32Array(i16.length);
      for (let k = 0; k < i16.length; k++) f[k] = i16[k] / 32768;
      const ctx = new (window.AudioContext || window.webkitAudioContext)(), buf = ctx.createBuffer(1, f.length, sampleRate); buf.copyToChannel(f, 0);
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = +spEl.value || 1; src.connect(ctx.destination); src.onended = () => { nvMsg(''); }; src.start(); nvPlay = { src, ctx }; nvMsg('▶ ' + NT().nameOf(id) + ' နမူနာ');
    } catch (e) { nvMsg('✗ ' + e.message); log('✗ ' + e.message); } finally { nvBusy = false; }
  }
  function openSheet() { nvSel = naraPick || nvSel || 'shoon'; sq('#nvSp').value = spEl.value; sq('#nvSpV').textContent = spTxt(); nvMsg(''); sheet.hidden = false; nvRender(); }
  function closeSheet() { sheet.hidden = true; nvStop(); }
  sheet.addEventListener('click', async e => {
    if (e.target === sheet) return closeSheet();
    const row = e.target.closest('.nv-row'); if (!row) return; const id = row.dataset.v, b = e.target.closest('[data-a]');
    if (b) {
      if (b.dataset.a === 'dl') return nvDownload(id);
      if (b.dataset.a === 'pv') return nvPreview(id);
      if (b.dataset.a === 'rm') { if (!confirm(NT().nameOf(id) + ' ကို ဖုန်းထဲက ဖျက်မလား?')) return; nvStop(); await NT().remove(id); log('Nara ' + NT().nameOf(id) + ' ကို ဖုန်းထဲက ဖျက်ပြီး'); nvMsg(''); await nvRender(); return paintNara(); }
    }
    nvSel = id; nvRender();
  });
  sq('#nvSp').addEventListener('input', () => { spEl.value = sq('#nvSp').value; spEl.dispatchEvent(new Event('input', { bubbles: true })); spEl.dispatchEvent(new Event('change', { bubbles: true })); sq('#nvSpV').textContent = spTxt(); paintNara(); });
  sq('#nvClose').addEventListener('click', closeSheet);
  sq('#nvSelect').addEventListener('click', () => { naraPick = nvSel; naraOn = true; applyNara(); closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  $$('#nvSeg span').forEach(x => click(x, () => { naraOn = x.dataset.m === 'nara'; applyNara(); if (naraOn && !naraPick) openSheet(); }));
  $('#nvCard').addEventListener('click', openSheet);
  spEl.addEventListener('input', () => { if (!sheet.hidden) { sq('#nvSp').value = spEl.value; sq('#nvSpV').textContent = spTxt(); } paintNara(); });
  run('#rsNaraEng', async () => { setNaraBusy('Engine စစ်နေသည်...'); const s = await NT().checkEngine(setNaraBusy); setNaraSt('✓ Engine အဆင်ပြေ (' + s + ')'); prog('Nara engine ✓', 1, s); log('✓ Nara engine OK · ' + s); });
  $('#rsStop').addEventListener('click', () => { ttsAborted = true; log('ရပ်နေသည်...'); });
  new MutationObserver(() => { const dis = $('#rsVo').disabled; $('#rsStop').hidden = !dis; $('#rsGen').hidden = !dis; $('#rsVo').hidden = dis; }).observe($('#rsVo'), { attributes: true, attributeFilter: ['disabled'] });
  applyNara();
  // bridge for the voice picker sheet at the end of this file: lets that sheet read / set the Nara choice (nothing above was changed)
  window.__recapNara = {
    get on() { return naraOn; }, get pick() { return naraPick; },
    set(id) { if (!NARA_IDS.includes(id)) return false; naraPick = id; naraOn = true; applyNara(); naraSel.dispatchEvent(new Event('change', { bubbles: true })); return true; },
    off() { naraOn = false; applyNara(); naraSel.dispatchEvent(new Event('change', { bubbles: true })); },
    repaint() { return paintNara(); }
  };

  // ---- Voice Over page extras (like the reference app): progress card, player card, Regenerate, Choose Final Voice ----
  const mm = n => String(n).replace(/\d/g, d => '၀၁၂၃၄၅၆၇၈၉'[d]);
  const genSet = (st, done, total, line) => { $('#rsGenSt').textContent = st; $('#rsGenBar').style.width = (total ? Math.round(done / total * 100) : 0) + '%'; $('#rsGenLine').textContent = line || ''; $('#rsGenCnt').textContent = done + ' / ' + total + ' segments'; };
  const plAu = $('#rsAudio'), voResults = []; let finalIdx = -1, finPlay = null, voRetry = null; // voRetry = last Step 4 run (RETRY ခလုတ်က မထွက်တဲ့ အပိုင်းတွေကိုပဲ ပြန်ထုတ်ဖို့)
  const tm = t => fmtT(isFinite(t) ? t : 0);
  const plPaint = () => {
    const d = isFinite(plAu.duration) ? plAu.duration : 0, c = plAu.currentTime || 0;
    $('#rsPlName').textContent = ST.voLabel || 'Voice over'; $('#rsPlSub').textContent = (ST.cues ? ST.cues.length : 0) + ' segments · ' + tm(c);
    $('#rsPlSeek').value = d ? Math.round(c / d * 1000) : 0; $('#rsPlCur').textContent = tm(c); $('#rsPlDur').textContent = tm(d);
    $('#rsPl i').className = 'fa-solid ' + (plAu.paused ? 'fa-play' : 'fa-pause');
  };
  ['timeupdate', 'durationchange', 'play', 'pause', 'ended'].forEach(ev => plAu.addEventListener(ev, plPaint));
  plAu.addEventListener('loadedmetadata', () => { $('#rsPlayer').hidden = false; plPaint(); });
  $('#rsPl').addEventListener('click', () => { if (!plAu.src) return; if (plAu.paused) plAu.play().catch(() => { /* needs a tap first */ }); else plAu.pause(); });
  $('#rsPlSeek').addEventListener('input', () => { const d = plAu.duration; if (isFinite(d) && d) plAu.currentTime = $('#rsPlSeek').value / 1000 * d; });
  const setVoLinks = (wav, srtBlob) => { const links = $('#rsVoLinks'); links.innerHTML = ''; dlBtn(links, 'WAV ဒေါင်းလုဒ်', () => wav, 'voiceover.wav'); dlBtn(links, 'SRT ဒေါင်းလုဒ်', () => srtBlob, 'translated.srt'); };
  const paintFinal = () => { const b = $('#rsFinal'); b.hidden = !voResults.length; b.textContent = finalIdx >= 0 && voResults[finalIdx] ? '✓ Final Voice: ' + voResults[finalIdx].label : 'Choose Final Voice'; };
  function stopFin() { if (finPlay) { try { finPlay.pause(); URL.revokeObjectURL(finPlay.src); } catch (e) { /* already gone */ } finPlay = null; } }
  function renderFinal() {
    const box = $('#rsFinalBox'); box.innerHTML = '';
    const h = document.createElement('div'); h.className = 'vo-fh'; h.innerHTML = '<b>Choose Final Voice</b><small></small>'; h.querySelector('small').textContent = voResults.length + ' voices available'; box.appendChild(h);
    voResults.forEach((r, i) => {
      const row = document.createElement('div'); row.className = 'vo-fr' + (i === finalIdx ? ' on' : '');
      row.innerHTML = '<span class="vo-rad"></span><div class="vo-fi"><b></b><small></small></div><button type="button" class="vo-fp" aria-label="Play"><i class="fa-solid fa-play"></i></button><button type="button" class="vo-fs">Select</button>';
      row.querySelector('b').textContent = r.label; row.querySelector('small').textContent = r.sub;
      row.querySelector('.vo-fp').addEventListener('click', () => { stopFin(); const a = new Audio(URL.createObjectURL(r.wav)); finPlay = a; a.play().catch(() => { /* needs a tap first */ }); });
      row.querySelector('.vo-fs').addEventListener('click', () => chooseFinal(i));
      box.appendChild(row);
    });
  }
  async function chooseFinal(i) {
    const r = voResults[i]; if (!r) return; stopFin();
    if (i !== finalIdx) {
      try { const ac = new (window.AudioContext || window.webkitAudioContext)(); ST.mixed = await ac.decodeAudioData(await r.wav.arrayBuffer()); ac.close(); } catch (e) { return log('⚠ အသံ ပြန်ဖွင့်မရပါ: ' + e.message); }
      ST.cues = r.cues; ST.plan = r.plan; ST.voLabel = r.label; ST.keep = !!r.keep; ST.keepInfo = r.info || null; ST.vplanAuto = false; S.keepLen = r.keep ? '1' : '0'; X.undo = [];
      if (ST.voUrl) URL.revokeObjectURL(ST.voUrl); ST.voUrl = URL.createObjectURL(r.wav); plAu.src = ST.voUrl;
      setVoLinks(r.wav, r.srt); finalIdx = i; refreshList(); log('✓ Final voice: ' + r.label);
    }
    paintFinal(); $('#rsFinalBox').hidden = true;
  }
  $('#rsFinal').addEventListener('click', () => { const box = $('#rsFinalBox'); if (box.hidden) renderFinal(); else stopFin(); box.hidden = !box.hidden; });
  // called when a voice-over finished: keep it in the "Choose Final Voice" list (last 3), show status + Regenerate
  function voDone(label, sub, a, build) {
    ST.voLabel = label; voResults.push({ label, sub, wav: a.wav, srt: build.srt, cues: a.cues, plan: a.plan, keep: a.keep, info: a.info, sig: a.sig, build }); while (voResults.length > 3) voResults.shift();
    voResults.slice(0, -2).forEach(r => { r.build = null; }); // raw clips are large: only the 2 newest can be re-arranged
    finalIdx = voResults.length - 1; paintFinal(); $('#rsFinalBox').hidden = true;
    const s = Math.round(ST.mixed.duration), m = Math.floor(s / 60);
    $('#rsVoDone').textContent = 'ပြီးပါပြီ · line ' + mm(ST.cues.length) + ' ကြောင်း · ' + (m ? mm(m) + ' မိနစ် ' : '') + mm(s % 60) + ' စက္ကန့်';
    $('#rsVo').innerHTML = '<i class="fa-solid fa-play"></i> Regenerate'; plPaint();
  }

  // ---- Step 2 / Step 3 tools: the SAME buttons as the Media→SRT and SRT ဘာသာပြန် tabs. They run those tabs' own code on this project. ----
  const mirrorTo = (box, dst) => { if (box) new MutationObserver(() => { dst.innerHTML = box.innerHTML; }).observe(box, { childList: true, subtree: true, characterData: true }); };
  mirrorTo(transcribeCheckResultsBox, $('#rsTrRep')); mirrorTo(srtCheckResultsBox, $('#rsTlRep'));
  const waitFlag = fn => new Promise(ok => { const t = setInterval(() => { if (!fn()) { clearInterval(t); ok(); } }, 300); });
  const x_copyText = async t => { try { await navigator.clipboard.writeText(t); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } log('✓ Copy လုပ်ပြီး'); };
  const baseName = () => (ST.file ? ST.file.name.replace(/\.[^.]+$/, '') : 'project');
  const origSrt = () => rebuildSrt(ST.subs.map(x => ({ ...x, translatedText: (x.textLines || []).join('\n') })), { preserveIndex: true });
  function trSync() { // hand this project to the Media→SRT tab's state
    const srt = origSrt(); selectedMediaFile = ST.file; selectedMediaDurationSec = ST.dur || 0;
    currentTranscribeResult = Object.assign(currentTranscribeResult || {}, { srt, fullText: ST.subs.map(x => (x.textLines || []).join(' ')).join('\n'), sourceFileName: ST.file ? ST.file.name : '' });
    if (ST.file) { if (!ST.ctx || ST.ctx.fileName !== ST.file.name) ST.ctx = { failedChunks: [], retriedEmpty: [], chunkSizeSec: 60, workerCount: 3, maxRetries: 2, timeoutSec: 120, useWaveformSync: true, fileName: ST.file.name, duration: ST.dur }; lastTranscribeCtx = ST.ctx; }
    return srt;
  }
  const trAct = fn => async () => { if (!ST.subs.length) return log('⚠ Transcription အရင်လုပ်ပါ (Step 2)'); $('#rsTrRep').innerHTML = ''; trSync(); await fn(); if (lastTranscribeCtx) ST.ctx = lastTranscribeCtx; };
  run('#rsTrTs', trAct(async () => { checkTranscribeTimestampsBtn.click(); }));
  run('#rsTrChk', async () => { await trAct(() => handleCheckCompleteness())(); gapScan(false).catch(() => {}); });
  async function retryMissingCore() {
    if (!ST.file) return log('⚠ ဗီဒီယိုဖိုင်ကို Step 1 မှာ ပြန်ရွေးပါ (ပျောက်တဲ့အပိုင်းကို အသံကနေ ပြန်ဖြတ်ရမှာမို့)');
    const before = currentTranscribeResult.srt, keepDec = window.decodeMediaToAudioBuffer;
    if (nrLevel()) window.decodeMediaToAudioBuffer = async (...a) => nrPrepare(await keepDec(...a));   // ဆက်စာထုတ်တဲ့ အသံကိုလည်း Step 2 နဲ့ အတူတူ သန့်စင်
    try { await handleRetryMissing(); } finally { window.decodeMediaToAudioBuffer = keepDec; }
    const after = currentTranscribeResult.srt;
    if (after && after !== before) {
      const had = ST.subs.some(x => x.translatedText), startOf = x => String(x.timeLine).split('-->')[0].trim(), orig = new Map(ST.subs.filter(x => x.srcTime).map(x => [startOf(x), x.srcTime])); ST.subs = parseSrt(after); ST.subs.forEach(x => { if (orig.has(startOf(x))) x.srcTime = orig.get(startOf(x)); }); renderSegs(); refreshList();
      if (had) { ST.done[3] = false; log('⚠ စာ ပြောင်းသွားလို့ Step 3 ကို ပြန်လုပ်ပါ'); }
      if (window.History2) History2.recapDirty();
    }
  }
  run('#rsTrRetry', async () => { await trAct(retryMissingCore)(); gapScan(false).catch(() => {}); });
  run('#rsTrResume', async () => {   // ရပ်ထားတဲ့ Step 2 ကို ဆက်လုပ် — ရပြီးသားစာ မဖျက်ဘူး၊ အသံရှိပြီး စာမပါသေးတဲ့ အပိုင်းတွေကိုပဲ ဆက်စာထုတ်မယ်
    if (!ST.file) return log('⚠ ဗီဒီယိုဖိုင်ကို Step 1 မှာ ပြန်ရွေးပါ (ဆက်စာထုတ်ဖို့ အသံ လိုပါတယ်)');
    if (!ST.subs.length) return log('⚠ ဆက်လုပ်စရာ မရှိပါ — စာထုတ်မည် ကို နှိပ်ပါ');
    const n0 = ST.subs.length; log('▶ ဆက်လုပ်နေသည် — cue ' + n0 + ' ခု ထားပြီး ကျန်တဲ့ အပိုင်းကို စာထုတ်မည်...'); prog('Step 2 · ဆက်လုပ်နေသည်', null, 'မပြီးသေးတဲ့ အပိုင်းကို ရှာနေသည်');
    await trAct(retryMissingCore)();
    if (transcribeAborted) { trStoppedFor = ST.subs; prog('Step 2 · ရပ်ထားသည်', null, ST.subs.length + ' segments (တစ်ပိုင်း)'); log('■ ထပ်ရပ်ထားသည် — cue ' + ST.subs.length + ' ခု၊ RESUME နှိပ်ပြီး ဆက်လုပ်နိုင်သည်'); }
    else { trStoppedFor = null; mark(2); prog('Step 2 · Transcribe ✓', 1, ST.subs.length + ' segments'); log('✓ ဆက်လုပ်ပြီး — cue ' + n0 + ' → ' + ST.subs.length); try { await nvCheck(); } catch (e) { /* ကိုယ်တိုင် CHECK နှိပ်လို့ရ */ } }
    trCtlPaint(); gapScan(false).catch(() => {});
  });
  async function autoFillGaps() {
    if (safeLsGet('neoyangon_recap_autofill') !== '1' || !ST.file || !ST.subs.length || !ST.ctx || !ST.ctx.env) return; // default OFF (slow: it re-decodes the whole media) — localStorage 'neoyangon_recap_autofill' = '1' turns it on
    try {
      const n0 = ST.subs.length;
      log('အသံရှိပြီး စာမပါတဲ့ နေရာတွေကို အလိုအလျောက် စစ်ပြီး တစ်ကြိမ် ပြန်ဖြည့်မည်...'); prog('Step 2 · ပျောက်နေတဲ့ နေရာ ဖြည့်နေသည်', null, 'အသံနဲ့ တိုက်စစ်နေသည်');
      await trAct(retryMissingCore)();
      log('✓ အလိုအလျောက် ဖြည့်ပြီး — cue ' + n0 + ' → ' + ST.subs.length + (ST.subs.length === n0 ? ' (ပြောင်းလဲမှု မရှိ)' : ''));
    } catch (e) { log('⚠ အလိုအလျောက် ဖြည့်တာ မအောင်မြင်ပါ: ' + ((e && e.message) || e)); }
  }
  $('#rsTrDl').addEventListener('click', () => { if (!ST.subs.length) return log('⚠ Transcription အရင်လုပ်ပါ'); saveBlob(new Blob([origSrt()], { type: 'text/plain;charset=utf-8' }), baseName() + '.srt'); });
  $('#rsTrCp').addEventListener('click', () => { if (!ST.subs.length) return log('⚠ Transcription အရင်လုပ်ပါ'); x_copyText(origSrt()); });

  // ---- Step 2 · အသံရှိပြီး စာမပါတဲ့ အပိုင်းများ ----
  // Transcription ပြီးတဲ့အခါ အသံရှိနေပေမဲ့ cue မဖုံးတဲ့ အပိုင်းတွေကို စာရင်းပြမယ်။ အပိုင်းတစ်ခုချင်းမှာ
  //  • play box  — အဲဒီအပိုင်းကိုပဲ အသံနဲ့ ဖွင့်နားထောင်ပြီး ပြန်စစ်လို့ရတယ်
  //  • RETRY     — အဲဒီအပိုင်းတစ်ခုတည်းကို ပြန် transcribe လုပ်ပြီး SRT ထဲ ပြန်ထည့်တယ်
  // (အစုလိုက် ပြန်စစ်တဲ့ RETRY MISSING ကတော့ အပေါ်မှာ ရှိနေဆဲပါ)
  const GAP_PAD = 0.8; // retry လည်း ဒီ padding နဲ့ပဲ ဖြတ်တယ်၊ ဒါကြောင့် play box ကလည်း အတူတူပဲ ဖွင့်ပြတယ်
  let gapBuf = null, gapBufKey = '', gapItems = [], gapBusy = false;
  const GAP_PAGE = 3;            // စာရင်းကို တစ်ခါမှာ ဒီလောက်ပဲ ပြမယ် ("နောက်ထပ်ပြမည်" နှိပ်မှ တိုးမယ်)
  let gapShown = GAP_PAGE;
  const gapPl = { v: null, idx: -1, timer: 0, btn: null, seek: null, tt: null, a: 0, b: 0 };
  if (!document.getElementById('rsGapCss')) {
    const st = document.createElement('style'); st.id = 'rsGapCss';
    st.textContent = '.rs-gaps{margin-top:14px}.rsg-head{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:8px}'
      + '.rsg-item{border:1px solid rgba(128,128,128,.35);border-radius:16px;padding:10px 12px;margin-bottom:10px;background:rgba(128,128,128,.07)}'
      + '.rsg-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline}.rsg-tag{font-size:12px;opacity:.8}'
      + '.rsg-pl{display:flex;align-items:center;gap:10px;margin:8px 0}'
      + '.rsg-play{width:42px;height:42px;border-radius:50%;border:0;flex:none;cursor:pointer;background:linear-gradient(135deg,#ef4023,#ff7a2f);color:#fff;font-size:15px}'
      + '.rsg-more{width:100%;margin-top:4px}'
      + '.rsg-seek{flex:1;min-width:0}.rsg-t{font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap;opacity:.85}.rsg-retry{width:100%}'
      + '#rsGapList.rsg-on{resize:vertical;overflow:auto;box-sizing:border-box;min-height:120px;padding:10px 10px 14px;border:1px dashed rgba(128,128,128,.45);border-radius:16px}'
      + '#rsGapList:not(.rsg-on){height:auto!important}';
    document.head.appendChild(st);
  }
  const gapKey = () => (ST.file ? ST.file.name + '|' + ST.file.size + '|' + sigOf() : '');
  // Transcription က ကြားရတဲ့ အသံနဲ့ အတူတူ (Step 1 မှာ ဖြတ်/ဖျက်ထားရင် အဲဒီအတိုင်း ဖြတ်ပြီးသား) — တစ်ခါ decode လုပ်ရင် မှတ်ထားတယ်
  async function gapBuffer() {
    const key = gapKey();
    if (gapBuf && gapBufKey === key) return gapBuf;
    log('Audio decode လုပ်နေသည်...');
    const b = await decodeMediaToAudioBuffer(ST.file, m => log(m));
    gapBuf = b; gapBufKey = key; return b;
  }
  async function gapEnv() {
    if (ST.ctx && ST.ctx.env && ST.ctx.fileName === ST.file.name) return ST.ctx.env;
    const buf = await gapBuffer(), env = computeSpeechEnvelope(buf, null);
    if (!ST.ctx || ST.ctx.fileName !== ST.file.name) ST.ctx = { failedChunks: [], retriedEmpty: [], chunkSizeSec: 60, workerCount: 3, maxRetries: 2, timeoutSec: 120, useWaveformSync: true, fileName: ST.file.name, duration: ST.dur };
    ST.ctx.env = env; return env;
  }
  const gapIcon = (n, spin) => '<i class="fa-solid fa-' + n + (spin ? ' fa-spin' : '') + '"></i>';
  const gapRange = g => { const mx = (edDur() || ST.dur) || Infinity; return { a: Math.max(0, g.a - GAP_PAD), b: Math.min(mx, g.b + GAP_PAD) }; };

  function gapStop() {
    clearInterval(gapPl.timer); gapPl.timer = 0;
    if (gapPl.v) gapPl.v.pause();
    if (gapPl.btn) gapPl.btn.innerHTML = gapIcon('play');
    gapPl.btn = null; gapPl.seek = null; gapPl.tt = null; gapPl.idx = -1;
  }
  // i = စာရင်းထဲက အပိုင်းနံပါတ်၊ ui = { btn, seek, tt }၊ frac = ထိုအပိုင်းထဲက စမယ့်နေရာ (0..1)
  function gapPlay(i, ui, frac) {
    if (gapPl.idx === i && frac === undefined) { gapStop(); return; }
    const g = gapItems[i]; if (!g) return;
    if (!ST.url) return log('⚠ ဗီဒီယိုဖိုင်ကို Step 1 မှာ ပြန်ရွေးပါ (အသံ ဖွင့်လို့မရပါ)');
    gapStop(); orgStop();
    const r = gapRange(g), from = r.a + clamp(frac || 0, 0, 1) * (r.b - r.a);
    if (!gapPl.v) { gapPl.v = document.createElement('video'); gapPl.v.playsInline = true; gapPl.v.preload = 'auto'; }
    const v = gapPl.v;
    try { pv.pause(); } catch (e) { /* preview not ready */ }
    try { edV.pause(); } catch (e) { /* editor not ready */ }
    if (v.getAttribute('data-u') !== ST.url) { v.setAttribute('data-u', ST.url); v.src = ST.url; }
    v.muted = false; v.volume = 1;
    gapPl.idx = i; gapPl.btn = ui.btn; gapPl.seek = ui.seek; gapPl.tt = ui.tt; gapPl.a = r.a; gapPl.b = r.b;
    ui.btn.innerHTML = gapIcon('pause');
    const start = () => {
      if (gapPl.idx !== i) return;
      v.currentTime = e2s(from);
      const p = v.play(); if (p && p.catch) p.catch(err => { log('✗ Play မရပါ: ' + ((err && err.message) || err)); gapStop(); });
    };
    if (v.readyState >= 1) start(); else { v.addEventListener('loadedmetadata', start, { once: true }); v.load(); }
    const sec = el.querySelector('#rsPage section[data-p="2"]');
    gapPl.timer = setInterval(() => {
      if (gapPl.idx !== i) return;
      if (!sec || sec.hidden || $('#rsPage').hidden) return gapStop();   // တခြား step ကို ရောက်သွားရင် ရပ်မယ်
      if (v.readyState < 2 || v.seeking) return;
      if (!gapFix(v)) return gapStop();
      const et = s2e(v.currentTime), len = Math.max(0.1, gapPl.b - gapPl.a);
      ui.seek.value = String(Math.round(clamp((et - gapPl.a) / len, 0, 1) * 1000));
      ui.tt.textContent = fmtT(Math.max(0, et - gapPl.a)) + ' / ' + fmtT(len);
      if (et >= gapPl.b - 0.02 || v.ended) { ui.seek.value = '1000'; gapStop(); }
    }, 60);
  }

  async function gapScan(decode) {
    const box = $('#rsGapList'); if (!box || gapBusy) return;
    gapStop();
    if (!ST.subs.length) { gapItems = []; box.innerHTML = ''; return; }
    const have = !!(ST.ctx && ST.file && ST.ctx.env && ST.ctx.fileName === ST.file.name);
    if (!have) {
      gapItems = [];
      if (!decode) { box.innerHTML = '<p class="rs-note">အသံနဲ့ တိုက်စစ်ပြီး စာမပါတဲ့ အပိုင်းတွေကို ရှာဖို့ အပေါ်က “အသံနဲ့ စစ်မည်” ကို နှိပ်ပါ။</p>'; return; }
      if (!ST.file) { box.innerHTML = '<p class="rs-note">⚠ ဗီဒီယိုဖိုင်ကို Step 1 မှာ ပြန်ရွေးပါ (အသံနဲ့ တိုက်စစ်ရမှာမို့ လိုပါတယ်)။</p>'; return; }
      box.innerHTML = '<p class="rs-note">အသံကို decode လုပ်ပြီး စစ်နေသည်...</p>';
      await gapEnv();
    }
    const ctx = ST.ctx, env = ctx.env, res = analyzeTranscribeCompleteness(ST.subs, env, ctx.retriedEmpty);
    const att = r => Math.max(0, ...(ctx.retriedEmpty || []).filter(t => Math.min(t.end, r.end) > Math.max(t.start, r.start)).map(t => t.attempts || 1));
    const badChunks = (ctx.failedChunks || []).map(n => ctx.timeChunks && ctx.timeChunks[n - 1]).filter(Boolean);
    const mk = (r, kind) => ({ a: r.start, b: r.end, sec: r.speechSec, kind, tries: kind === 'empty' ? att(r) : 0, failed: badChunks.some(c => Math.min(c.end, r.end) > Math.max(c.start, r.start)) });
    gapItems = res.missing.map(r => mk(r, 'missing')).concat(res.triedEmpty.map(r => mk(r, 'empty'))).sort((x, y) => x.a - y.a);
    const head = '<p class="rs-note">cue ' + res.cueCount + ' ခု | အသံ ' + Math.round(res.speechSec) + 's ထဲက ' + res.coveragePct.toFixed(1) + '% ကို စာနဲ့ ဖုံးထားသည်</p>';
    if (!gapItems.length) { box.innerHTML = head + '<p class="rs-note">✓ အသံရှိပြီး စာမပါတဲ့ အပိုင်း မတွေ့ပါ။</p>'; return; }
    gapShown = Math.max(GAP_PAGE, Math.min(gapShown, gapItems.length));
    const shownNote = gapItems.length > gapShown ? '<p class="rs-note">စုစုပေါင်း ' + gapItems.length + ' နေရာထဲက ' + gapShown + ' ခု ပြထားသည်</p>' : '';
    box.innerHTML = head + shownNote + gapItems.slice(0, gapShown).map((g, i) => {
      const r = gapRange(g), tag = (g.kind === 'empty' ? 'ပြန်ကြိုးစားပြီး (' + g.tries + ' ကြိမ်) စာမရသေး' + (g.tries >= 3 ? ' — BGM / အသံတိတ် ဖြစ်နိုင်' : '') : 'အသံရှိပြီး စာမပါ') + (g.failed ? ' · provider error ဖြစ်ခဲ့သည်' : '');
      return '<div class="rsg-item" data-i="' + i + '"><div class="rsg-top"><b>' + formatTime(g.a) + ' – ' + formatTime(g.b) + ' (အသံ ' + Math.max(1, Math.round(g.sec)) + 's)</b><span class="rsg-tag">' + tag + '</span></div>'
        + '<div class="rsg-pl"><button type="button" class="rsg-play" aria-label="Play">' + gapIcon('play') + '</button><input type="range" class="rsg-seek" min="0" max="1000" step="1" value="0" aria-label="Seek"><span class="rsg-t">0:00 / ' + fmtT(r.b - r.a) + '</span></div>'
        + '<button type="button" class="rs-btn rsg-retry">' + (g.tries >= 1 ? 'RETRY (အသံချဲ့ + အပိုင်းတို)' : 'RETRY') + '</button></div>';
    }).join('') + (gapItems.length > gapShown
      ? '<button type="button" class="rs-btn rsg-more">နောက်ထပ် ' + Math.min(GAP_PAGE, gapItems.length - gapShown) + ' ခု ပြမည် (ကျန် ' + (gapItems.length - gapShown) + ')</button>' : '');
  }

  async function gapRetry(i, row) {
    const g = gapItems[i]; if (!g || gapBusy) return;
    if (isTranscribing || isRetryingMissing) return log('⚠ တခြား Transcribe / Retry အလုပ် လုပ်နေဆဲပါ — ပြီးမှ ထပ်နှိပ်ပါ');
    if (!ST.file) return log('⚠ ဗီဒီယိုဖိုင်ကို Step 1 မှာ ပြန်ရွေးပါ (အသံကနေ ပြန်ဖြတ်ရမှာမို့)');
    if (!getTranscribeCredentialPool().length) return log('⚠ Gladia / Groq / AssemblyAI key မရှိပါ — အပေါ်က API KEYS မှာ ထည့်ပါ');
    gapStop(); gapBusy = true; isRetryingMissing = true; transcribeAborted = false;
    $$('#rsGapList button').forEach(b => { b.disabled = true; });
    $('#rsGapScan').disabled = true;
    const rb = row.querySelector('.rsg-retry'); rb.innerHTML = gapIcon('spinner', true) + ' RETRY လုပ်နေသည်...';
    const label = formatTime(g.a) + '–' + formatTime(g.b);
    try {
      const env = await gapEnv(), buf = await gapBuffer(), ctx = ST.ctx;
      const num = (inp, d, min) => Math.max(parseInt(inp && inp.value, 10) || d, min);
      const maxRetries = num(transcribeMaxRetriesInput, 2, 1), timeoutSec = num(transcribeTimeoutSecInput, 120, 10);
      const deep = g.tries >= 1, maxPiece = deep ? 8 : 20, maxGain = deep ? 40 : 12;
      const { pieces } = buildRetryPieces([{ start: g.a, end: g.b }], ctx.duration || env.duration || buf.duration, maxPiece, deep ? 1.5 : GAP_PAD);
      let lang = (ctx.chunkLanguage && ctx.chunkLanguage !== 'auto') ? ctx.chunkLanguage : transcribeLangSelect.value;
      if (lang === 'auto') { const d = detectDominantLanguageCode([{ words: [], segs: [{ text: ST.subs.map(s => (s.textLines || []).join('')).join('') }] }]); if (d) lang = d; }
      log('RETRY ' + label + ' — ' + pieces.length + ' ပိုင်းခွဲပြီး ပြန် transcribe လုပ်မည်' + (deep ? ' (အသံချဲ့ + အပိုင်းတို)' : '') + (lang !== 'auto' ? " · ဘာသာစကား '" + lang + "'" : ''));
      const results = []; let bad = 0;
      for (let k = 0; k < pieces.length; k++) {
        const p = pieces[k]; let ok = false;
        for (let round = 0; round < 3 && !ok; round++) {
          try { results[k] = await transcribeRangeToUnits(buf, p.a, p.b, lang, maxRetries, timeoutSec, m => log(m), maxGain); ok = true; }
          catch (e) {
            if (transcribeAborted) throw new Error('Stopped by user');
            log('Retry ' + formatTime(p.a) + '–' + formatTime(p.b) + ' error: ' + ((e && e.message) || e) + ' (round ' + (round + 1) + '/3)');
            await sleep(retryBackoffMs(round + 1));
          }
        }
        if (!ok) { bad++; results[k] = emptyUnits(); }
      }
      if (bad === pieces.length) throw new Error('provider အားလုံး မအောင်မြင်ပါ — key / network စစ်ပြီး ထပ်နှိပ်ပါ');

      // Step 2 ရဲ့ cue အရှည် setting အတိုင်း ပြန်ဖြတ်မယ် (စာထုတ်မည် နှိပ်တုန်းက အတိုင်း)
      const n = cueVal(), dur = [Math.min(20, Math.round((2.5 + n * 0.15) * 10) / 10), Math.min(24, Math.round((4 + n * 0.16) * 10) / 10)];
      const keep = { cjk: { ...PHRASE_OPTS.cjk }, latin: { ...PHRASE_OPTS.latin } }, keepFn = window.applyCueMaxChars;
      window.applyCueMaxChars = () => {
        Object.assign(PHRASE_OPTS.cjk, { maxChars: n, minChars: Math.min(6, Math.floor(n / 3)), maxDurSec: dur[0] });
        Object.assign(PHRASE_OPTS.latin, { maxChars: n * 3, minChars: Math.min(24, n), maxDurSec: dur[1] });
      };
      let fresh;
      try { fresh = assemblePhraseSubs(results, lang, env, m => log(m)); }
      finally { window.applyCueMaxChars = keepFn; Object.assign(PHRASE_OPTS.cjk, keep.cjk); Object.assign(PHRASE_OPTS.latin, keep.latin); }

      const newSubs = dropOverlappingCues(fresh, ST.subs);
      const hit = newSubs.some(ns => { const t = srtCueTimes(ns); return t && Math.min(t.end, g.b + 1) - Math.max(t.start, g.a - 1) > 0; });
      const prev = ctx.retriedEmpty || [], overlap = t => Math.min(t.end, g.b) > Math.max(t.start, g.a);
      const had = Math.max(0, ...prev.filter(overlap).map(t => t.attempts || 1));
      ctx.retriedEmpty = prev.filter(t => !overlap(t)).concat(hit ? [] : [{ start: g.a, end: g.b, attempts: had + 1 }]);
      if (newSubs.length) {
        const sync = transcribeWaveformSyncToggle ? transcribeWaveformSyncToggle.checked : true;
        if (sync) refineCueTimingsWithEnvelope(ST.subs.map(s => ({ timeLine: s.timeLine, textLines: s.textLines })).concat(newSubs), env, m => log(m)); // ဘေးက cue တွေ မပြောင်းအောင် copy နဲ့ပဲ ချိန်ညှိတယ်
        const hadTr = ST.subs.some(x => x.translatedText);
        const start = x => (srtCueTimes(x) || { start: 0 }).start;
        ST.subs = ST.subs.concat(newSubs).sort((x, y) => start(x) - start(y));
        ST.subs.forEach((s, k) => { s.originalIndex = String(k + 1); });
        if (hadTr) { ST.done[3] = false; log('⚠ စာ ပြောင်းသွားလို့ Step 3 ကို ပြန်လုပ်ပါ'); }
        if (window.History2) History2.recapDirty();
      }
      log(newSubs.length ? '✓ ' + label + ' — cue ' + newSubs.length + ' ခု ထပ်ရပြီး SRT ထဲ ထည့်လိုက်သည်' : '⚠ ' + label + ' — စာ မရသေးပါ (BGM / အသံတိတ် ဖြစ်နိုင်၊ ထပ်နှိပ်ရင် ပိုနက်နက် စစ်ပါမယ်)');
    } catch (e) {
      log('✗ RETRY FAILED: ' + ((e && e.message) || e));
    } finally {
      gapBusy = false; isRetryingMissing = false; $('#rsGapScan').disabled = false;
      renderSegs(); refreshList();   // renderSegs က စာရင်းကိုပါ အသစ်ပြန်စစ်ပေးတယ်
    }
  }

  (function gapWire() {
    const list = $('#rsGapList'), rowOf = t => { const row = t.closest && t.closest('.rsg-item'); return row ? { row, i: +row.dataset.i, ui: { btn: row.querySelector('.rsg-play'), seek: row.querySelector('.rsg-seek'), tt: row.querySelector('.rsg-t') } } : null; };
    // box (မျဉ်းစက်ကွက် + ကြီးအသေးဆွဲတဲ့ လက်ကိုင်) ကို စစ်ပြီး card တွေ ပေါ်လာမှပဲ ပြမယ်
    const rsgSync = () => list.classList.toggle('rsg-on', !!list.querySelector('.rsg-item'));
    rsgSync();
    new MutationObserver(rsgSync).observe(list, { childList: true });
    list.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('.rsg-more')) { if (gapBusy) return; gapShown += GAP_PAGE; gapScan(false).catch(() => {}); return; }
      const x = rowOf(e.target); if (!x) return;
      if (e.target.closest('.rsg-play')) gapPlay(x.i, x.ui);
      else if (e.target.closest('.rsg-retry')) gapRetry(x.i, x.row);
    });
    list.addEventListener('input', e => {
      const x = rowOf(e.target); if (!x || !e.target.classList.contains('rsg-seek')) return;
      const f = (+e.target.value || 0) / 1000;
      gapPlay(x.i, x.ui, f);   // ဆွဲလိုက်တဲ့နေရာကနေ ဆက်ဖွင့်မယ်
    });
    $('#rsGapScan').addEventListener('click', async e => {
      const b = e.currentTarget; if (gapBusy) return; b.disabled = true; gapShown = GAP_PAGE;
      try { await gapScan(true); } catch (err) { log('✗ ' + ((err && err.message) || err)); $('#rsGapList').innerHTML = '<p class="rs-note">⚠ စစ်မရပါ — အောက်က log ကို ကြည့်ပါ</p>'; }
      finally { b.disabled = false; }
    });
  })();

  const hasTr = () => ST.subs.some(x => x.translatedText);
  const syncTr = () => { lastTranslatedSubs = ST.subs; const t = rebuildSrt(ST.subs, { preserveIndex: true }); srtOutput.value = t; srtOutputMeta.textContent = `Subtitles: ${ST.subs.length} | Characters: ${t.length}`; return t; };
  const tlAct = fn => async () => { if (!hasTr()) return log('⚠ ဘာသာပြန်အရင်လုပ်ပါ (Step 3)'); $('#rsTlRep').innerHTML = ''; syncTr(); await fn(); renderSegs(); if (window.History2) History2.recapDirty(); };
  run('#rsTlStrip', tlAct(async () => { stripMyanmarPunctBtn.click(); }));
  run('#rsTlSpd', tlAct(async () => { ST.subs.forEach(s => { if (!s.srcTime) s.srcTime = s.timeLine; }); fixReadingSpeedBtn.click(); }));
  run('#rsTlTs', tlAct(async () => { checkTimestampsOutputBtn.click(); }));
  run('#rsTlUn', tlAct(async () => { checkUntranslatedBtn.click(); }));
  run('#rsTlRetry', tlAct(async () => { retryUntranslatedBtn.click(); await waitFlag(() => isRetryingUntranslated); }));
  run('#rsTlNv', nvCheck); run('#rsTrNv', nvCheck);   // အသံမပါတဲ့ စာကြောင်း CHECK — ဘာသာမပြန်ရသေးဘဲ Step 3 မှာ စစ်လို့ရတယ် (ဘာသာပြန်ပြီးမှ မလိုပါ)
  $('#rsTlStop').addEventListener('click', () => { translationAborted = true; try { handleStopTranslate(); } catch (e) { /* nothing running */ } log('ရပ်တန့်လိုက်သည်'); });
  $('#rsTlDl').addEventListener('click', () => { if (!hasTr()) return log('⚠ ဘာသာပြန်အရင်လုပ်ပါ'); saveBlob(new Blob([syncTr()], { type: 'text/plain;charset=utf-8' }), baseName() + '.my.srt'); });
  $('#rsTlCp').addEventListener('click', () => { if (!hasTr()) return log('⚠ ဘာသာပြန်အရင်လုပ်ပါ'); x_copyText(syncTr()); });

  // ---- 4 Voice Over: Text→Speech tab's voice (Edge Thiha/Nilar or Gemini) and settings ----
  // ---- ယောက်ျား / မိန်းမ အသံခွဲ (Narrator + Character voices) ----
  // Every line carries s.role = 'n' (narrator, default) | 'm' (male character) | 'f' (female character).  It is saved with the project (History).
  const ROLES = [['n', 'Narrator'], ['m', '♂ ယောက်ျား'], ['f', '♀ မိန်းမ']];
  function roleRow(s, i) {
    const r = document.createElement('div'); r.className = 'rs-role'; r.dataset.i = i;
    r.innerHTML = ROLES.map(([v, t]) => `<span data-r="${v}" role="button" tabindex="0" class="${(s.role || 'n') === v ? 'on' : ''}">${t}</span>`).join(''); return r;
  }
  const roleCounts = () => { const c = { n: 0, m: 0, f: 0 }; ST.subs.forEach(s => { if ((s.translatedText || '').trim()) c[s.role === 'm' || s.role === 'f' ? s.role : 'n']++; }); return c; };
  function roleStat() {
    const c = roleCounts(), t = 'Narrator ' + c.n + ' · ♂ ယောက်ျား ' + c.m + ' · ♀ မိန်းမ ' + c.f;
    $('#rsRoleCnt').textContent = t; $('#rsRoleSum').textContent = c.m + c.f ? t : 'Step 3 မှာ စာကြောင်းတွေကို ကျား/မ ခွဲပါ';
  }
  function roleRefresh() { $$('#rsSegs3 .rs-role').forEach(r => { const s = ST.subs[+r.dataset.i]; r.querySelectorAll('span').forEach(x => x.classList.toggle('on', (s && s.role || 'n') === x.dataset.r)); }); roleStat(); }
  const roleChanged = () => { roleStat(); if (window.History2) History2.recapDirty(); };
  const pickRole = sp => { const row = sp.parentElement, s = ST.subs[+row.dataset.i]; if (!s) return; s.role = sp.dataset.r; row.querySelectorAll('span').forEach(x => x.classList.toggle('on', x === sp)); roleChanged(); };
  $('#rsSegs3').addEventListener('click', e => { const sp = e.target.closest('.rs-role span'); if (sp) pickRole(sp); });
  $('#rsSegs3').addEventListener('keydown', e => { const sp = e.target.closest && e.target.closest('.rs-role span'); if (sp && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickRole(sp); } });

  const lineForRole = (s, i) => (i + 1) + '. ' + (s.textLines || []).join(' ').trim() + ((s.translatedText || '').trim() ? '  ||  ' + s.translatedText.trim() : '');
  function buildRolePrompt(a, b) {
    const part = ST.subs.slice(a, b), prev = ST.subs.slice(Math.max(0, a - 4), a);
    return 'You label the lines of a movie / drama recap so that every line can be read by the right voice actor.\n' +
      'For each numbered line decide WHO SPEAKS it:\n"N" = the narrator (story explanation, description, scene summary - anything that is not spoken by a character)\n"M" = a MALE character speaking (dialogue)\n"F" = a FEMALE character speaking (dialogue)\n' +
      'Use the story context: pronouns, names, titles (father, boss, wife ...), forms of address and who is being spoken to. Every line shows the original text and, after "||", the Burmese translation. If a line is narration, or you are not sure, answer "N".\n' +
      (prev.length ? '\nEarlier lines, only for context (already labelled):\n' + prev.map(s => '[' + (s.role === 'm' ? 'M' : s.role === 'f' ? 'F' : 'N') + '] ' + (s.textLines || []).join(' ').trim()).join('\n') + '\n' : '') +
      '\nReturn ONLY a JSON array with exactly ' + part.length + ' strings, in the same order as the lines below. Every item must be "N", "M" or "F". No explanation.\n\nLines:\n' + part.map((s, i) => lineForRole(s, i)).join('\n');
  }
  function parseRoles(raw, n) {
    let t = String(raw).trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim().replace(/[\u201c\u201d]/g, '"'), arr = null;
    t = t.replace(/^﻿/, '').replace(/\\([\[\]])/g, '$1'); // some chat apps (ChatGPT) copy the brackets as \[ ... \] -> plain [ ... ]
    try { const j = JSON.parse(t); arr = Array.isArray(j) ? j : Object.values(j).find(Array.isArray) || null; } catch (e) { /* try the next way */ }
    if (!arr) { try { arr = extractJsonArray(t); } catch (e) { /* ignore */ } }
    if (!arr) { const tk = t.match(/["']\s*[NMFnmf]\s*["']/g); if (tk && tk.length) arr = tk.map(x => x.replace(/[^NMFnmf]/g, '')); } // last way: pick every "N" / "M" / "F" in the text
    if (!arr) throw new Error('JSON ဖတ်မရပါ — ["N","M","F", ...] ပုံစံ array ကို paste လုပ်ပါ');
    const one = x => { const v = String(x && typeof x === 'object' ? (x.role || x.speaker || x.r || '') : x).trim().toUpperCase();
      if (/^(M|MALE|MAN|BOY)/.test(v) || /ယောက်ျား|ကျား/.test(v)) return 'm'; if (/^(F|FEMALE|WOMAN|GIRL)/.test(v) || /မိန်းမ|မ$/.test(v)) return 'f'; return 'n'; };
    if (arr.length !== n) throw new Error('စာကြောင်းရေ မကိုက်ပါ — ပါလာတာ ' + arr.length + ' ခု၊ လိုတာ ' + n + ' ခု');
    return arr.map(one);
  }
  // Request settings for the AI split. Low thinking (Gemini 3) and an exact array length keep the answer short and quick.
  // Temperature stays at the default (Google advises that for Gemini 3, low values can make it loop). HTTP 400 -> plain settings.
  function splitConfig(model, n, cast, strict) {
    const items = { type: 'STRING' }, cfg = { responseMimeType: 'application/json', responseSchema: { type: 'ARRAY', items } };
    if (strict) {
      items.enum = cast ? ['NM', 'NF', 'AM', 'AF', 'KM', 'KF', 'CM', 'CF'] : ['N', 'M', 'F'];
      cfg.responseSchema.minItems = cfg.responseSchema.maxItems = n;
      if (/^gemini-3/.test(model)) cfg.thinkingConfig = { thinkingLevel: 'low' };
    }
    return cfg;
  }
  async function askRoles(prompt, n, parser) { // same Gemini key / model rotation as the translation
    let cred = nextTransCredential(), lastErr, strict = true;
  const pn = $('#rsPgD'), base = pn ? pn.textContent : '', t0 = Date.now(); // show the waiting time, so it never looks frozen
  const tick = setInterval(() => { if (pn) pn.textContent = base + ' · AI ကို စောင့်နေသည် ' + Math.round((Date.now() - t0) / 1000) + 's'; }, 1000);
  try {
  for (let a = 0; a < 6; a++) {
    // same key health rules as the translation: stop if out of quota, wait for resting keys, skip bad ones
    if (geminiQuotaGone()) throw makeGeminiQuotaError();
    await waitForHealthyKey(() => false, msg => log('⚠ ' + msg));
    if (!cred || !isKeyHealthy(cred.key)) cred = nextTransCredential();
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 45000);
      try {
        const res = await fetch(`https://vpn2-pro.herher650.workers.dev/?https://generativelanguage.googleapis.com/v1beta/models/${cred.model}:generateContent?key=${cred.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: splitConfig(cred.model, n, !!parser, strict)}) });
        clearTimeout(timer);
        if (!res.ok) { if (res.status === 400) strict = false; if ([400, 401, 403, 404, 429].includes(res.status)) { cred = advanceTransCredential() || cred; lastErr = new Error('HTTP ' + res.status); log('⚠ AI ခွဲခြင်း ' + (a + 1) + '/6 — HTTP ' + res.status + ' (' + cred.model + ')၊ ထပ်ကြိုးစားနေသည်'); await sleep(retryBackoffMs(a)); continue; } throw new Error('HTTP ' + res.status); }
        const data = await res.json(), raw = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
        if (!raw) throw new Error('Empty response from model');
        return (parser || parseRoles)(raw, n);
      } catch (e) { clearTimeout(timer); lastErr = e && e.name === 'AbortError' ? new Error('Timeout') : e; log('⚠ AI ခွဲခြင်း ' + (a + 1) + '/6 — ' + lastErr.message + ' (' + cred.model + ')'); cred = advanceTransCredential() || cred; }
      await sleep(retryBackoffMs(a));
    }
    throw lastErr || new Error('ကျား/မ ခွဲမရပါ');
  } finally { clearInterval(tick); }
  }
  function rolesApplied(src) {
    const c = roleCounts(); roleRefresh();
    if (c.m + c.f) { $('#rsRolesOn').checked = true; $('#rsRolesOn').dispatchEvent(new Event('change', { bubbles: true })); }
    if (window.History2) History2.recapDirty();
    log('✓ ' + src + ' — Narrator ' + c.n + ' · ♂ ' + c.m + ' · ♀ ' + c.f + (c.m + c.f ? ' · Step 4 မှာ ယောက်ျား/မိန်းမ အသံ ရွေးပါ' : ' (ကျား/မ မတွေ့ပါ)'));
  }
  const needTr = () => { if (!ST.subs.length || !ST.subs.some(x => (x.translatedText || '').trim())) { log('⚠ ဘာသာပြန်အရင်လုပ်ပါ (Step 3)'); return true; } return false; };
  // chunk size for the AI male/female split: the Chunk Size box if a number is typed, otherwise Auto = picked from the number of lines (at most 50 per request, split evenly, no tiny last chunk)
  const roleChunkSize = n => { const v = parseInt(($('#rsRoleChunk') || {}).value, 10); return v >= 1 ? v : (n <= 25 ? Math.max(n, 1) : Math.ceil(n / Math.ceil(n / 25))); };
  // Part for the male/female split works like Part at the top of Step 3: type a Chunk Size and the Part list appears (Auto = no Part, every line). Part k is used by Prompt copy and Import roles; AI နဲ့ ခွဲမယ် still goes through all chunks by itself
  const roleTyped = () => { const v = parseInt(($('#rsRoleChunk') || {}).value, 10); return v >= 1 ? v : 0; };
  function refreshRoleParts() {
    const sel = $('#rsRolePart'); if (!sel) return;
    const n = ST.subs.length, sz = roleTyped(), parts = sz ? Math.max(Math.ceil(n / sz), 1) : 1, keep = +sel.value || 0;
    sel.innerHTML = ''; if (sz) for (let k = 0; k < parts; k++) { const o = document.createElement('option'); o.value = k; o.textContent = `Part ${k + 1}/${parts} · #${k * sz + 1}–${Math.min((k + 1) * sz, n)}`; sel.appendChild(o); }
    if (sz) sel.value = Math.min(keep, parts - 1); $('#rsRolePartBox').hidden = !sz || parts < 2;
  }
  const rolePartRange = () => { const sel = $('#rsRolePart'), n = ST.subs.length, sz = roleTyped(); if (!sel || !sz || $('#rsRolePartBox').hidden) return [0, n]; const k = +sel.value || 0; return [Math.min(k * sz, n), Math.min((k + 1) * sz, n)]; };
  ['#rsRoleChunk'].forEach(id => $(id).addEventListener('input', refreshRoleParts)); rsChunkIn.addEventListener('input', refreshRoleParts);
  run('#rsRoleAi', async () => {
    if (needTr()) return;
    const n = ST.subs.length, size = roleChunkSize(n); prog('Step 3 · ကျား/မ ခွဲနေသည်', 0, '0 / ' + n + ' စာကြောင်း');
    for (let a = 0; a < n; a += size) {
      const b = Math.min(a + size, n), roles = await askRoles(buildRolePrompt(a, b), b - a);
      roles.forEach((r, i) => { ST.subs[a + i].role = r; }); prog('Step 3 · ကျား/မ ခွဲနေသည်', b / n, b + ' / ' + n + ' စာကြောင်း');
    }
    prog('Step 3 · ကျား/မ ခွဲပြီး ✓', 1, n + ' စာကြောင်း'); rolesApplied('AI က ခွဲပြီး');
  });
  run('#rsRoleCp', async () => {
    if (needTr()) return; const p = buildRolePrompt(...rolePartRange()), ok = await copyText(p);
    log(ok ? '✓ Prompt copy လုပ်ပြီး (' + p.length + ' စာလုံး) — ChatGPT / Gemini မှာ paste လုပ်ပြီး ထွက်လာတဲ့ JSON ကို အောက်မှာ paste လုပ်ပါ' : '⚠ Auto copy မရပါ — ကိုယ်တိုင် copy လုပ်ပါ');
  });
  run('#rsRoleImp', async () => {
    if (needTr()) return; const box = $('[data-rolepaste]'), [from] = rolePartRange(), to = rolePartRange()[1], roles = parseRoles(box.value, to - from);
    roles.forEach((r, i) => { ST.subs[from + i].role = r; }); box.value = ''; rolesApplied('Import ပြီး');
  });
  $('#rsRoleClr').addEventListener('click', () => { ST.subs.forEach(s => { s.role = 'n'; }); roleRefresh(); roleChanged(); log('အားလုံး Narrator ပြန်ထားပြီး'); });

  // Step 4: which voice reads ♂ and ♀ lines. Narrator = the voice chosen above. They always come from the SAME family
  // (Nara / Edge / Gemini) as the narrator, so speed + pitch behave the same for every voice.
  const roleFamily = () => $('#rsNara').value ? 'nara' : String(voiceSelect.value).startsWith('edge:') ? 'edge' : 'gemini';
  // The ♂ / ♀ boxes list EVERY kind of voice (Edge, Gemini, Nara): each kind can be mixed freely. Option values: 'edge:…' / the Gemini id / 'nara:<id>'.
  const roleList = () => VOICES.map(v => [String(v.id), v.name]).concat(window.NaraTTS ? NaraTTS.voices.map(([i, t]) => ['nara:' + i, t + ' · Nara']) : []);
  function fillRoleVoices() {
    const fam = roleFamily(), list = roleList();
    const DEF = { edge: ['edge:my-MM-ThihaNeural', 'edge:my-MM-NilarNeural'], gemini: ['Puck', 'Kore'], nara: ['nara:ko-banyar', 'nara:thazin'] }; // by voice name (Thiha ♂ / Nilar ♀, Puck ♂ / Kore ♀, Ko Banyar ♂ / Thazin ♀)
    [['#rsVoM', 0], ['#rsVoF', 1]].forEach(([id, k]) => {
      const sel = $(id);
      if (sel.dataset.fam !== 'all' || !sel.options.length) { sel.dataset.fam = 'all'; sel.innerHTML = list.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); }
      if (sel.dataset.touched === '1' && [...sel.options].some(o => o.value === sel.value)) return; // chosen by hand: keep it
      const want = DEF[fam][k], def = [...sel.options].some(o => o.value === want) ? want : (sel.options[Math.min(k, sel.options.length - 1)] || {}).value; // not chosen yet: follows the narrator's kind
      if (def !== undefined) sel.value = def;
    });
    $('#rsRolesNote').textContent = 'Narrator = အပေါ်မှာ ရွေးထားတဲ့ အသံ။ ♂ / ♀ အသံကို Edge၊ Gemini၊ Nara ထဲက ကြိုက်တာ ရောရွေးလို့ရပါတယ်။';
  }
  ['#rsVoM', '#rsVoF'].forEach(id => $(id).addEventListener('change', () => { $(id).dataset.touched = '1'; })); // nothing else fires 'change' on these two boxes: it is always a hand pick
  const rolesUI = () => { $('#rsRolesBox').hidden = !$('#rsRolesOn').checked; fillRoleVoices(); roleStat(); };
  $('#rsRolesOn').addEventListener('change', rolesUI);
  voiceSelect.addEventListener('change', () => setTimeout(fillRoleVoices, 0)); $('#rsNara').addEventListener('change', () => setTimeout(fillRoleVoices, 0));
  document.addEventListener('click', e => { if (e.target.closest && (e.target.closest('#nvSeg') || e.target.closest('.rs-step') || e.target.closest('#nvList'))) setTimeout(rolesUI, 80); });
  rolesUI();

  // ---- ဇာတ်ကောင် ၈ မျိုး (ဇာတ်ကြောင်း / လူကြီး / ၇ နှစ်ကလေး / ဇာတ်ကောင် × ကျား / မ) — separate from the ♂ / ♀ block above ----
  // Every line may carry s.cast = 'nm' | 'nf' | 'am' | 'af' | 'km' | 'kf' | 'cm' | 'cf' (saved with the project like s.role).
  // A line without s.cast is read by the main voice. Each kind gets its own voice and its own pitch (semitones).
  // The pitch is applied to the finished clip (resampling), so it works the same for Edge, Gemini and Nara voices.
  const CAST = [
    ['nm', 'ဇာတ်ကြောင်း ♂', 'edge:my-MM-ThihaNeural', 0], ['nf', 'ဇာတ်ကြောင်း ♀', 'edge:my-MM-NilarNeural', 0],
    ['am', 'လူကြီး ♂', 'edge:my-MM-ThihaNeural', -2], ['af', 'လူကြီး ♀', 'edge:my-MM-NilarNeural', -1],
    ['km', '၇ နှစ်ကလေး ♂', 'edge:my-MM-ThihaNeural', 6], ['kf', '၇ နှစ်ကလေး ♀', 'edge:my-MM-NilarNeural', 5],
    ['cm', 'ဇာတ်ကောင် ♂', 'edge:my-MM-ThihaNeural', 1], ['cf', 'ဇာတ်ကောင် ♀', 'edge:my-MM-NilarNeural', 1]
  ];
  const CAST_KEYS = CAST.map(c => c[0]), CAST_LS = 'neoyangon_recap_cast';
  const castLabel = k => (CAST.find(c => c[0] === k) || [])[1] || '';
  const castOf = s => (s && CAST_KEYS.includes(s.cast)) ? s.cast : '';
  let castSaved = {}; try { castSaved = JSON.parse(safeLsGet(CAST_LS) || '{}') || {}; } catch (e) { castSaved = {}; }
  (() => { const st = document.createElement('style'); st.textContent = '.rs-cast{margin-top:6px}.rs-cast select{width:100%}.rs-crow{margin:10px 0;padding-top:8px;border-top:1px solid rgba(255,255,255,.08)}.rs-crow label{display:block;margin:4px 0}.rs-crow input[type=range]{width:100%}'; document.head.appendChild(st); })();

  // Step 3: one box under every translated line
  function castRow(s, i) {
    const r = document.createElement('div'); r.className = 'rs-cast'; r.dataset.i = i;
    r.innerHTML = '<select class="rs-in" aria-label="ဇာတ်ကောင် အမျိုးအစား">' + opt('', 'ဇာတ်ကောင် မခွဲ (ပင်မအသံ)') + CAST.map(([k, t]) => opt(k, t)).join('') + '</select>';
    r.firstChild.value = castOf(s); return r;
  }
  const castCounts = () => { const c = { u: 0 }; CAST_KEYS.forEach(k => { c[k] = 0; }); ST.subs.forEach(s => { if (!(s.translatedText || '').trim()) return; const k = castOf(s); if (k) c[k]++; else c.u++; }); return c; };
  function castStat() {
    const c = castCounts(), t = CAST.map(([k, l]) => l + ' ' + c[k]).join(' · ') + (c.u ? ' · မခွဲရသေး ' + c.u : '');
    $('#rsCastCnt').textContent = t; $('#rsCastSum').textContent = CAST_KEYS.some(k => c[k]) ? t : 'Step 3 မှာ ဇာတ်ကောင် ၈ မျိုး ခွဲပါ';
  }
  function castRefresh() { $$('#rsSegs3 .rs-cast').forEach(r => { const s = ST.subs[+r.dataset.i]; r.firstChild.value = castOf(s); }); castStat(); }
  const castChanged = () => { castStat(); if (window.History2) History2.recapDirty(); };
  $('#rsSegs3').addEventListener('change', e => {
    const sel = e.target.closest && e.target.closest('.rs-cast select'); if (!sel) return;
    const s = ST.subs[+sel.parentElement.dataset.i]; if (!s) return;
    if (sel.value) s.cast = sel.value; else delete s.cast; castChanged();
  });

  // Chunk Size + Part for the 8-kind split: same idea as the ♂ / ♀ card (a typed Chunk Size is shared with Step 3's own Chunk Size box; Auto = by the number of lines, at most 50 per request)
  const castTyped = () => { const v = parseInt(($('#rsCastChunk') || {}).value, 10); return v >= 1 ? v : 0; };
  const castChunkSize = n => castTyped() || (n <= 25 ? Math.max(n, 1) : Math.ceil(n / Math.ceil(n / 25)));
  function refreshCastParts() {
    const sel = $('#rsCastPart'); if (!sel) return;
    const n = ST.subs.length, sz = castTyped(), parts = sz ? Math.max(Math.ceil(n / sz), 1) : 1, keep = +sel.value || 0;
    sel.innerHTML = ''; if (sz) for (let k = 0; k < parts; k++) { const o = document.createElement('option'); o.value = k; o.textContent = `Part ${k + 1}/${parts} · #${k * sz + 1}–${Math.min((k + 1) * sz, n)}`; sel.appendChild(o); }
    if (sz) sel.value = Math.min(keep, parts - 1); $('#rsCastPartBox').hidden = !sz || parts < 2;
  }
  const castPartRange = () => { const sel = $('#rsCastPart'), n = ST.subs.length, sz = castTyped(); if (!sel || !sz || $('#rsCastPartBox').hidden) return [0, n]; const k = +sel.value || 0; return [Math.min(k * sz, n), Math.min((k + 1) * sz, n)]; };
  const castChunkIn = $('#rsCastChunk');
  castChunkIn.value = rsChunkIn.value;
  rsChunkIn.addEventListener('input', () => { if (castChunkIn.value !== rsChunkIn.value) castChunkIn.value = rsChunkIn.value; refreshCastParts(); });
  castChunkIn.addEventListener('input', () => { if (rsChunkIn.value !== castChunkIn.value) { rsChunkIn.value = castChunkIn.value; rsChunkIn.dispatchEvent(new Event('input', { bubbles: true })); } refreshCastParts(); });

  function buildCastPrompt(a, b, withIds) {
    const part = ST.subs.slice(a, b), prev = ST.subs.slice(Math.max(0, a - 4), a);
    return 'You label the lines of a movie / drama recap so that every line can be read by the right voice actor.\n' +
      'For each numbered line decide WHO SPEAKS it and answer with a two-letter CODE: the first letter = the kind of speaker, the second letter = M (male) or F (female).\n' +
      'Kinds: "N" = the narrator (story explanation, description, scene summary - anything that is not spoken by a character). "A" = an ADULT / elderly character speaking (father, mother, boss, teacher, elder, older villain ...). "K" = a small CHILD about 7 years old speaking (a little boy or girl). "C" = any OTHER character speaking (young adult, teenager, hero, heroine, friend, ordinary dialogue).\n' +
      'So the only valid codes are: "NM", "NF", "AM", "AF", "KM", "KF", "CM", "CF". Narration is "NM" unless the line clearly shows a woman is telling the story ("NF").\n' +
      'Use the story context: pronouns, names, titles (father, boss, wife, little girl ...), forms of address, ages and who is being spoken to. Every line shows the original text and, after "||", the Burmese translation. If you are not sure, answer "NM".\n' +
      (prev.length ? '\nEarlier lines, only for context (already labelled):\n' + prev.map(s => '[' + (castOf(s) || 'nm').toUpperCase() + '] ' + (s.textLines || []).join(' ').trim()).join('\n') + '\n' : '') +
      (withIds ? '\nReturn ONLY a JSON array with exactly ' + part.length + ' objects, one per line below, in the same order, like [{"id":1,"code":"NM"},{"id":2,"code":"AF"}]. "id" is the line number shown before each line below (1 to ' + part.length + ') and "code" is one of the 8 codes. Count the objects before you answer: never merge two lines, never split one line, never skip a number and never add extra items. No explanation.\n\nLines:\n'
        : '\nReturn ONLY a JSON array with exactly ' + part.length + ' strings, in the same order as the lines below. Every item must be one of the 8 codes. No explanation.\n\nLines:\n') + part.map((s, i) => lineForRole(s, i)).join('\n');
  }
  function parseCast(raw, n) {
    let t = String(raw).trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim().replace(/[\u201c\u201d]/g, '"'), arr = null;
    t = t.replace(/^﻿/, '').replace(/\\([\[\]])/g, '$1');
    try { const j = JSON.parse(t); arr = Array.isArray(j) ? j : Object.values(j).find(Array.isArray) || null; } catch (e) { /* try the next way */ }
    if (!arr) { try { arr = extractJsonArray(t); } catch (e) { /* ignore */ } }
    if (!arr) { const tk = t.match(/["']\s*[NAKCnakc]\s*[-_ ]?\s*[MFmf]\s*["']/g); if (tk && tk.length) arr = tk.map(x => x.replace(/[^A-Za-z]/g, '')); }
    if (!arr) throw new Error('JSON ဖတ်မရပါ — ["NM","AF","KM", ...] ပုံစံ array ကို paste လုပ်ပါ');
    const one = x => {
      const v = String(x && typeof x === 'object' ? (x.cast || x.code || x.role || x.speaker || x.r || '') : x).toUpperCase().replace(/[^A-Z]/g, ''), k = v.slice(0, 2).toLowerCase();
      if (CAST_KEYS.includes(k)) return k; if (v === 'N') return 'nm'; if (v === 'M' || v === 'MALE') return 'cm'; if (v === 'F' || v === 'FEMALE') return 'cf'; return 'nm';
    };
    if (arr.length && arr.every(x => x && typeof x === 'object' && x.id !== undefined && isFinite(+x.id))) { // answer with ids: match line by line, a missing / extra item does not matter
      const out = new Array(n).fill(''); arr.forEach(x => { const i = Math.round(+x.id) - 1; if (i >= 0 && i < n) out[i] = one(x); }); return out;
    }
    if (arr.length !== n) throw new Error('စာကြောင်းရေ မကိုက်ပါ — ပါလာတာ ' + arr.length + ' ခု၊ လိုတာ ' + n + ' ခု။ Prompt copy ကို အသစ်ပြန်ယူပြီး (id ပါတဲ့ ပုံစံ) ChatGPT မှာ ထပ်လုပ်ပါ');
    return arr.map(one);
  }
  function castApplied(src) {
    const c = castCounts(); castRefresh();
    const on = $('#rsCastOn'); if (on && CAST_KEYS.some(k => c[k])) { on.checked = true; on.dispatchEvent(new Event('change', { bubbles: true })); }
    if (window.History2) History2.recapDirty();
    log('✓ ' + src + ' — ' + CAST.map(([k, l]) => l + ' ' + c[k]).join(' · ') + ' · Step 4 မှာ ဇာတ်ကောင်အလိုက် အသံ ရွေးပါ');
  }
  run('#rsCastAi', async () => {
    if (needTr()) return;
    const n = ST.subs.length, size = castChunkSize(n); prog('Step 3 · ဇာတ်ကောင် ၈ မျိုး ခွဲနေသည်', 0, '0 / ' + n + ' စာကြောင်း');
    for (let a = 0; a < n; a += size) {
      const b = Math.min(a + size, n), cs = await askRoles(buildCastPrompt(a, b), b - a, parseCast);
      cs.forEach((c, i) => { ST.subs[a + i].cast = c; }); prog('Step 3 · ဇာတ်ကောင် ၈ မျိုး ခွဲနေသည်', b / n, b + ' / ' + n + ' စာကြောင်း');
    }
    prog('Step 3 · ဇာတ်ကောင် ခွဲပြီး ✓', 1, n + ' စာကြောင်း'); castApplied('AI က ခွဲပြီး');
  });
  run('#rsCastCp', async () => {
    if (needTr()) return; const p = buildCastPrompt(...castPartRange(), true), ok = await copyText(p);
    log(ok ? '✓ Prompt copy လုပ်ပြီး (' + p.length + ' စာလုံး) — ChatGPT / Gemini မှာ paste လုပ်ပြီး ထွက်လာတဲ့ JSON ကို အောက်မှာ paste လုပ်ပါ' : '⚠ Auto copy မရပါ — ကိုယ်တိုင် copy လုပ်ပါ');
  });
  run('#rsCastImp', async () => {
    if (needTr()) return; const box = $('[data-castpaste]'), [from, to] = castPartRange(), cs = parseCast(box.value, to - from);
    cs.forEach((c, i) => { if (c) ST.subs[from + i].cast = c; }); const miss = cs.filter(c => !c).length; box.value = ''; castApplied('Import ပြီး' + (miss ? ' (အဖြေမှာ မပါတဲ့ စာကြောင်း ' + miss + ' ကြောင်းကို မပြောင်းထားပါ)' : ''));
  });
  $('#rsCastClr').addEventListener('click', () => { ST.subs.forEach(s => { delete s.cast; }); castRefresh(); castChanged(); log('ဇာတ်ကောင် ခွဲထားတာ အားလုံး ရှင်းပြီး'); });

  // Step 4: a voice + a pitch for each of the 8 kinds
  const castVoice = k => { const n = $('[data-cast-v="' + k + '"]'); return n ? n.value : ''; };
  const castPitch = k => { const n = $('[data-cast-p="' + k + '"]'); return n ? (+n.value || 0) : 0; };
  const castActive = subs => { const on = $('#rsCastOn'); return !!on && on.checked && subs.some(x => castOf(x)); };
  function buildCastRows() {
    const box = $('#rsCastRows'); if (!box || box.children.length) return;
    box.innerHTML = CAST.map(([k, t, , p0]) => {
      const p = castSaved.p && isFinite(castSaved.p[k]) ? +castSaved.p[k] : p0;
      return `<div class="rs-crow" data-cast-k="${k}"><label>${t} အသံ<select class="rs-in" data-cast-v="${k}"></select></label><label>${t} Pitch <b data-cast-o="${k}"></b> semitone<input type="range" data-cast-p="${k}" min="-8" max="10" step="0.5" value="${p}"></label><button type="button" class="rs-ctest" data-cast-t="${k}" aria-label="${t} အသံ နားထောင်မယ်"><i class="fa-solid fa-play"></i> Play test</button></div>`;
    }).join('');
    castPaintPitch();
  }
  function castPaintPitch() { CAST_KEYS.forEach(k => { const o = $('[data-cast-o="' + k + '"]'); if (o) { const p = castPitch(k); o.textContent = (p > 0 ? '+' : '') + p; } }); }
  function fillCastVoices() {
    buildCastRows();
    const list = roleList(), sig = list.map(x => x.join('=')).join('|');
    CAST.forEach(([k, , dv]) => {
      const sel = $('[data-cast-v="' + k + '"]'); if (!sel || sel.dataset.sig === sig) return;
      const keep = sel.value || (castSaved.v && castSaved.v[k]) || '';
      sel.innerHTML = list.map(([v, t]) => opt(v, t)).join(''); sel.dataset.sig = sig;
      const want = [keep, dv].find(v => v && [...sel.options].some(o => o.value === v));
      if (want !== undefined) sel.value = want; else if (sel.options.length) sel.selectedIndex = 0;
    });
  }
  function castSave() { const v = {}, p = {}; CAST_KEYS.forEach(k => { v[k] = castVoice(k); p[k] = castPitch(k); }); castSaved = { v, p }; safeLsSet(CAST_LS, JSON.stringify(castSaved)); }
  const castUI = () => { $('#rsCastBox').hidden = !$('#rsCastOn').checked; fillCastVoices(); castStat(); };
  $('#rsCastOn').addEventListener('change', castUI);
  $('#rsCastRows').addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-cast-p]')) castPaintPitch(); castSave(); });
  $('#rsCastRows').addEventListener('change', () => { castSave(); });
  $('#rsCastReset').addEventListener('click', () => {
    CAST.forEach(([k, , dv, p0]) => { const s = $('[data-cast-v="' + k + '"]'), p = $('[data-cast-p="' + k + '"]'); if (s && [...s.options].some(o => o.value === dv)) s.value = dv; if (p) p.value = p0; });
    castPaintPitch(); castSave();
  });
  document.addEventListener('click', e => { if (e.target.closest && (e.target.closest('#nvSeg') || e.target.closest('.rs-step') || e.target.closest('#nvList'))) setTimeout(castUI, 80); });
  castUI();
  // Higher pitch = the clip is resampled faster (shorter), lower pitch = slower (longer); the timeline fitting afterwards copes with the new length.
  function castShift(f, semis) {
    const fac = Math.pow(2, (+semis || 0) / 12);
    if (!f.length || !isFinite(fac) || Math.abs(fac - 1) < 0.001) return f;
    const n = Math.max(1, Math.floor((f.length - 1) / fac) + 1), o = new Float32Array(n);
    for (let i = 0; i < n; i++) { const p = i * fac, j = Math.floor(p), r = p - j; o[i] = j + 1 < f.length ? f[j] * (1 - r) + f[j + 1] * r : f[f.length - 1]; }
    return o;
  }
  // ---- Step 4 · ▶ Play test on each of the 8 kinds: a short sample line with THIS row's voice + its semitone pitch + the current Speed / Pitch (Hz) ----
  // Same path as the real voice over (Edge speed / pitch -> Microsoft prosody, other voices -> playbackRate, then castShift), so what you hear is what the render gets.
  const CAST_SAMPLE = 'မင်္ဂလာပါ။ ဒီအသံနဲ့ ဇာတ်လမ်းကို ပြောပြပါမယ်။';
  let ctPlay = null, ctBusy = false;
  const ctIcon = (b, st) => { b.classList.toggle('on', st === 'play'); b.disabled = st === 'load'; b.innerHTML = st === 'load' ? '<i class="fa-solid fa-spinner fa-spin"></i> ပြင်နေသည်...' : st === 'play' ? '<i class="fa-solid fa-stop"></i> ရပ်မယ်' : '<i class="fa-solid fa-play"></i> Play test'; };
  const ctStop = () => {
    if (ctPlay) { const p = ctPlay; ctPlay = null; try { p.src.onended = null; p.src.stop(); } catch (e) { /* already stopped */ } try { p.ctx.close(); } catch (e) { /* closed */ } }
    if (!ctBusy) $$('[data-cast-t]').forEach(b => ctIcon(b, 'idle'));
  };
  async function castTest(k, btn) {
    if (ctBusy) return;
    if (ctPlay && ctPlay.k === k) return ctStop(); // second tap on the playing row = stop
    const gen = $('#rsVo'); if (gen && gen.disabled) return log('⚠ အသံထုတ်နေတုန်း Play test မနားထောင်နိုင်ပါ — ပြီးမှ ပြန်နှိပ်ပါ');
    fillCastVoices(); const v = castVoice(k); if (!v) return log('⚠ ' + castLabel(k) + ' အသံ ရွေးပါ');
    ctStop(); ctBusy = true; ctIcon(btn, 'load');
    const edge = /^edge:/.test(v), isNara = /^nara:/.test(v);
    let ctx = null; // made inside the tap, so the phone lets it play
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); try { ctx.resume(); } catch (e) { /* resumes on play */ }
      readTtsSettings();
      const speed = +speedSlider.value || 1, hz = +(($('[data-k="vpitch"]') || {}).value) || 0;
      ttsAborted = false;
      let r;
      if (isNara) {
        const T = window.NaraTTS; if (!T || typeof T.preview !== 'function') throw new Error('nara.js မတွေ့ပါ');
        const nid = v.slice(5);
        if (typeof T.isCached === 'function' && !(await T.isCached(nid))) throw new Error('ဒီ Nara voice ကို ဖုန်းထဲ မဒေါင်းရသေးပါ — Voice Over ရဲ့ အသံရွေးတဲ့စာရင်းထဲက ဒေါင်းခလုတ်နဲ့ အရင်ဒေါင်းပါ');
        r = await T.preview(nid, () => { /* progress is not needed here */ });
      } else {
        if (typeof setEdgeProsody === 'function') setEdgeProsody(edge ? clamp(Math.round((speed - 1) * 100), -50, 100) : 0, edge ? hz : 0);
        try { r = await synthesizeChunk(CAST_SAMPLE, v); } finally { if (typeof setEdgeProsody === 'function') setEdgeProsody(0, 0); }
      }
      const i16 = new Int16Array(r.pcmBuffer, 0, r.pcmBuffer.byteLength >> 1), f = new Float32Array(i16.length);
      for (let j = 0; j < i16.length; j++) f[j] = i16[j] / 32768;
      const fx = castShift(f, castPitch(k)), buf = ctx.createBuffer(1, fx.length, r.sampleRate); buf.copyToChannel(fx, 0);
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = edge ? 1 : speed; src.connect(ctx.destination);
      src.onended = () => { if (ctPlay && ctPlay.src === src) ctStop(); };
      src.start(); ctPlay = { src, ctx, k }; ctIcon(btn, 'play');
    } catch (e) {
      try { if (ctx) ctx.close(); } catch (e2) { /* closed */ }
      ctIcon(btn, 'idle'); log('✗ Play test (' + castLabel(k) + '): ' + ((e && e.message) || e) + (edge ? ' (Edge Worker URL ထည့်ထားလား စစ်ပါ)' : isNara ? '' : ' (Gemini key ထည့်ထားလား စစ်ပါ)'));
    } finally { ctBusy = false; }
  }
  $('#rsCastRows').addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cast-t]'); if (b) castTest(b.dataset.castT, b); });
  $('#rsCastOn').addEventListener('change', ctStop);

  run('#rsVo', async () => {
    await layoutJob;
    const subs = ST.subs, total = subs.length;
    if (!total || subs.every(s => !(s.translatedText || '').trim())) return log('⚠ ဘာသာပြန်အရင်လုပ်ပါ (Step 3)');
    readTtsSettings(); const nara = $('#rsNara').value, voice = voiceSelect.value;
    fillRoleVoices(); fillCastVoices(); const castOn = castActive(subs), rolesOn = !castOn && $('#rsRolesOn').checked && subs.some(x => x.role === 'm' || x.role === 'f'), rv = { n: nara ? 'nara:' + nara : voice, m: $('#rsVoM').value, f: $('#rsVoF').value };
    const castUsed = castOn ? CAST_KEYS.filter(k => subs.some(x => x.cast === k && (x.translatedText || '').trim())) : []; castUsed.forEach(k => { rv[k] = castVoice(k); });
    if (rolesOn && (!rv.m || !rv.f)) return log('⚠ ယောက်ျား / မိန်းမ အသံ ရွေးပါ (Step 4)');
    if (castUsed.some(k => !rv[k])) return log('⚠ ဇာတ်ကောင် အသံ ရွေးပါ (Step 4)');
    // every line may use a different KIND of voice (Edge / Gemini / Nara): find out which kinds are really needed and check only those
    const famOf = v => /^nara:/.test(v) ? 'nara' : String(v).startsWith('edge:') ? 'edge' : 'gemini';
    const fams = new Set([famOf(rv.n)]); if (rolesOn) { fams.add(famOf(rv.m)); fams.add(famOf(rv.f)); } castUsed.forEach(k => fams.add(famOf(rv[k])));
    if (fams.has('nara') && !window.NaraTTS) return log('⚠ nara.js မတွေ့ပါ'); // free in-browser voice: no key / worker needed
    if (fams.has('edge') && !/^https?:\/\//.test(safeLsGet(LS_EDGE_URL) || '')) return log('⚠ Edge Worker URL ထည့်ပါ (API KEYS ထဲမှာ)');
    if (fams.has('gemini') && !getKeys().length) return log('⚠ Gemini key မရှိပါ');
    const edge = fams.size === 1 && fams.has('edge'), allNara = fams.size === 1 && fams.has('nara'), anyNara = fams.has('nara'); // Edge speed / pitch only when EVERY voice is Edge, otherwise one speed for all (like Gemini)
    voRetry = null; $('#rsVoRetry').hidden = true;
    ttsAborted = false; const speed = +speedSlider.value || 1, pause = +$('[data-k="pause"]').value;
    const natural = $('[data-k="natural"]').value === '1', warm = $('[data-k="warm"]').value === '1', pitch = +$('[data-k="vpitch"]').value || 0;
    // Edge voices: speed + pitch go to Microsoft's own prosody (keeps the voice natural, no chipmunk effect).
    // Gemini voices have no such setting, so they keep the old playbackRate speed-up.
    const edgeRate = edge ? clamp(Math.round((speed - 1) * 100), -50, 100) : 0, rate = edge ? 1 : speed;
    if (typeof setEdgeProsody === 'function') setEdgeProsody(edgeRate, edge ? pitch : 0);
    log(edge ? `Speed: ${speed.toFixed(1)}x (Edge rate ${edgeRate >= 0 ? '+' : ''}${edgeRate}%) · Pitch ${pitch >= 0 ? '+' : ''}${pitch}Hz` : 'Speed: ' + speed.toFixed(1) + 'x');
    // Natural mode: neighbouring short cues are read as ONE phrase, so the intonation flows like a person talking
    // instead of every 1-2 second cue starting and ending flat. Timing is shared back to the cues by length.
    const items = []; subs.forEach(s => { const t = (s.translatedText || '').trim(); if (t) items.push({ t, tm: srtCueTimes(s), n: Math.max(1, countReadableChars(t)), role: castOn && castOf(s) ? s.cast : rolesOn && (s.role === 'm' || s.role === 'f') ? s.role : 'n' }); });
    const chunkV = parseInt(rsVoChunkIn.value, 10), chunkOn = chunkV >= 1, CH = chunkOn ? Math.max(chunkV, 30) : 160, MAXI = chunkOn ? 60 : 6;
    // ရှည်လွန်းတဲ့ စာကြောင်းကို max စာလုံးထက် မကျော်အောင် ။ ၊ . ! ? / space နေရာမှာ ဖြတ် (မြန်မာ စာလုံးပေါင်း အလယ်မဖြတ်အောင် ရှောင်)
    const splitChars = (t, max) => {
      if (!(max < t.length)) return [t];
      const out = [], comb = /[\u102B-\u103E\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082-\u108D\u108F\u109A-\u109D]/;
      let r = t;
      while (r.length > max) {
        const w = r.slice(0, max), m = [...w.matchAll(/[။၊.!?;:\n]\s*|\s+/g)]; let cut = m.length ? m[m.length - 1].index + m[m.length - 1][0].length : -1;
        if (cut < Math.floor(max / 3)) { cut = max; while (cut > 1 && comb.test(r[cut])) cut--; }
        out.push(r.slice(0, cut).trim()); r = r.slice(cut);
      }
      if (r.trim()) out.push(r.trim());
      return out.filter(Boolean);
    };
    const groups = [];
    items.forEach(it => {
      const g = groups[groups.length - 1];
      if (natural && g && g.role === it.role && it.tm && g.last.tm && it.tm.start - g.last.tm.end < 1.2 && g.chars + it.t.length + 1 <= CH && g.items.length < MAXI) { g.items.push(it); g.chars += it.t.length + 1; g.last = it; }
      else groups.push({ items: [it], chars: it.t.length, last: it, role: it.role });
    });
    const gText = g => { const t = g.items.map(x => x.t).join(' '); return natural && !/[။၊.!?]$/.test(t) ? t + '။' : t; };
    // trims the silence Edge adds around each clip and fades the edges, so clips join without clicks
    const prepClip = (f, sr) => {
      let a = 0, b = f.length - 1; while (a < b && Math.abs(f[a]) < 0.012) a++; while (b > a && Math.abs(f[b]) < 0.012) b--;
      a = Math.max(0, a - Math.round(sr * 0.03)); b = Math.min(f.length - 1, b + Math.round(sr * 0.06));
      const o = f.slice(a, b + 1), fi = Math.round(sr * 0.012), fo = Math.round(sr * 0.04);
      for (let i = 0; i < fi && i < o.length; i++) o[i] *= i / fi;
      for (let i = 0; i < fo && i < o.length; i++) o[o.length - 1 - i] *= i / fo;
      return { f: o, sr };
    };
    const clips = new Array(groups.length).fill(null); let next = 0, done = 0, tNara = Date.now();
    // Nara keeps ONE voice in memory: read all lines of one voice first, then switch (at most 3 switches)
    let order = groups.map((_, i) => i); if (anyNara && (rolesOn || castOn)) order.sort((a, b) => String(rv[groups[a].role] || rv.n).localeCompare(String(rv[groups[b].role] || rv.n)) || a - b);
    let naraCur = null; const ensureNara = async v => { if (naraCur === v) return; await NaraTTS.prepare(v, setNaraBusy); naraCur = v; };
    let naraChain = Promise.resolve(); const naraRun = (v, text) => { const job = naraChain.then(async () => { await ensureNara(v); return NaraTTS.synth(text); }); naraChain = job.catch(() => {}); return job; }; // Nara: one voice in memory, one clip at a time (other kinds keep running in parallel)
    const tag = r => CAST_KEYS.includes(r) ? ' · ' + castLabel(r) : r === 'm' ? ' · ♂' : r === 'f' ? ' · ♀' : '';
    async function worker() {
      for (;;) {
        const k = next++; if (k >= order.length || ttsAborted) return; const i = order[k];
        genSet('Generating', done, groups.length, 'Speaking line ' + (i + 1) + tag(groups[i].role));
        try {
          const gv = rv[groups[i].role] || rv.n, isNara = /^nara:/.test(gv);
          const parts = splitChars(gText(groups[i]), chunkOn ? CH : Infinity), pcs = []; let sampleRate = 0;
          for (const part of parts) {
            const r = await (isNara ? naraRun(gv.slice(5), part) : synthesizeChunk(part, gv));
            const i16 = new Int16Array(r.pcmBuffer, 0, r.pcmBuffer.byteLength >> 1), ff = new Float32Array(i16.length);
            for (let j = 0; j < i16.length; j++) ff[j] = i16[j] / 32768; pcs.push(ff); sampleRate = r.sampleRate;
          }
          let f = pcs[0]; if (pcs.length > 1) { f = new Float32Array(pcs.reduce((n, q) => n + q.length, 0)); let o = 0; pcs.forEach(q => { f.set(q, o); o += q.length; }); }
          const fx = castOn && CAST_KEYS.includes(groups[i].role) ? castShift(f, castPitch(groups[i].role)) : f; clips[i] = natural ? prepClip(fx, sampleRate) : { f: fx, sr: sampleRate };
        } catch (e) { log(`အပိုင်း ${i + 1} အသံ မထွက်: ${e.message}`); }
        done++; prog('Step 4 · အသံထုတ်နေသည်', done / groups.length, done + ' / ' + groups.length + ' အပိုင်း');
        genSet('Generating', done, groups.length, done < groups.length ? 'Speaking line ' + (done + 1) + (allNara ? ' · ကျန်ခန့် ' + Math.max(1, Math.round((Date.now() - tNara) / done * (groups.length - done) / 60000)) + ' မိနစ်' : '') : 'Mixing...');
        if (allNara && (done === 1 || done % 5 === 0) && done < groups.length) { const left = (Date.now() - tNara) / done * (groups.length - done) / 60000; log('Nara: ' + done + '/' + groups.length + ' · ကျန်ခန့် ' + (left < 1 ? '<1' : Math.round(left)) + ' မိနစ်'); }
      }
    }
    // Nara က clip တစ်ခုချင်းပဲ ထုတ်နိုင်လို့ (nara.js ထဲမှာ တန်းစီပြီးသား) Workers ကို Nara မှာ "thread အရေအတွက်" အဖြစ် သုံးမယ် — engine မစခင် ထည့်မှ အကျိုးသက်ရောက်၊ site က cross-origin isolated ဖြစ်မှသာ 1 ထက်များမယ်
    if (anyNara) { try { localStorage.setItem('neoyangon_nara_threads', String(clamp(TTS_WORKERS, 1, 8))); } catch (e) { /* storage blocked */ } }
    genSet('Preparing', 0, groups.length, anyNara ? 'Nara voice ပြင်ဆင်နေသည်...' : '');
    if (nara && !rolesOn && !castOn) { await ensureNara(nara); setNaraSt(await naraStatus()); tNara = Date.now(); }
    if (anyNara) { try { log('Nara engine: ' + await NaraTTS.checkEngine(() => {}) + ' · Workers ' + TTS_WORKERS + ' = thread အရေအတွက် (engine ကို ပထမဆုံးဖွင့်ချိန် ယူတာမို့ ပြောင်းရင် page ကို refresh လုပ်ပါ)'); } catch (e) { /* engine not ready */ } }
    prog('Step 4 · အသံထုတ်နေသည်', 0, '0 / ' + groups.length + ' အပိုင်း');
    genSet('Generating', 0, groups.length, 'Speaking line 1');
    if (rolesOn) { const c = { n: 0, m: 0, f: 0 }; groups.forEach(g => { c[g.role]++; }); log('ယောက်ျား/မိန်းမ အသံခွဲ — အပိုင်း: Narrator ' + c.n + ' · ♂ ' + c.m + ' · ♀ ' + c.f); }
    if (castOn) { const c = {}; groups.forEach(g => { c[g.role] = (c[g.role] || 0) + 1; }); log('ဇာတ်ကောင် ၈ မျိုး အသံခွဲ — အပိုင်း: ' + CAST.map(([k, l]) => l + ' ' + (c[k] || 0)).join(' · ') + ' · ပင်မအသံ ' + (c.n || 0) + ' · Pitch: ' + CAST.filter(([k]) => c[k]).map(([k, l]) => l + ' ' + castPitch(k)).join(', ')); }
    log('အသံထုတ်နေသည်... (' + (nara ? 'Nara · ' + $('#rsNara').selectedOptions[0].text : voiceSelect.selectedOptions[0].text) + ') · ' + groups.length + ' အပိုင်း' + (natural ? ' (ဆက်ဖတ်)' : ''));
    const fullOrder = order.slice(), nW = n => Math.min(allNara ? 1 : TTS_WORKERS, n);
    const pool = async list => {   // list = ထုတ်ရမယ့် အပိုင်းနံပါတ်တွေ (RETRY မှာ မထွက်တဲ့ အပိုင်းတွေပဲ)
      order = list; next = 0; done = groups.length - list.length;
      if (typeof setEdgeProsody === 'function') setEdgeProsody(edgeRate, edge ? pitch : 0);
      try { await Promise.all(Array.from({ length: nW(list.length) }, worker)); }
      finally { if (typeof setEdgeProsody === 'function') setEdgeProsody(0, 0); }
    };
    let hasRes = false;
    const finish = async () => {
      const build = { groups: groups.map(g => ({ items: g.items.map(x => ({ t: x.t, tm: x.tm, n: x.n })) })), clips, rate, pause, warm, srt: new Blob([rebuildSrt(subs, { preserveIndex: true })], { type: 'text/plain;charset=utf-8'}) };
      const res = await assembleVoice(build); applyVoice(res, build);
      const made = clips.filter(Boolean).length;
      mark(4); log(`✓ Voice over ပြီး (${made}/${groups.length} အပိုင်း) · ${Math.round(res.length)}s` + (made < groups.length ? ' · မထွက်တာ ' + (groups.length - made) + ' ခု — RETRY နှိပ်ပါ' : ''));
      if (hasRes) voResults.pop();   // RETRY လုပ်ပြီးရင် အရင် မပြည့်စုံတဲ့ result ကို အသစ်နဲ့ အစားထိုး
      voDone((nara ? $('#rsNara').selectedOptions[0].text : (voiceSelect.selectedOptions[0] || {}).text || 'Voice') + (rolesOn ? ' + ကျား/မ' : '') + (castOn ? ' + ဇာတ်ကောင်' : ''), [...fams].map(f => f === 'nara' ? 'Nara' : f === 'edge' ? 'Edge' : 'Gemini').join(' + ') + ' · ' + speed.toFixed(1) + 'x', res, build);
      hasRes = true; keepUI();
    };
    const paintRetry = () => { const miss = fullOrder.filter(i => !clips[i]).length, b = $('#rsVoRetry'); b.hidden = !miss; b.innerHTML = '<i class="fa-solid fa-rotate-right"></i> RETRY (ကျန် ' + miss + ')'; };
    voRetry = { async run() {
      const miss = fullOrder.filter(i => !clips[i]);
      if (!miss.length) { paintRetry(); return log('✓ မထွက်တဲ့ အပိုင်း မကျန်တော့ပါ'); }
      readTtsSettings(); ttsAborted = false; $('#rsVoRetry').hidden = true; $('#rsVo').disabled = true;
      try {
        log('RETRY — မထွက်သေးတဲ့ ' + miss.length + ' အပိုင်းကိုပဲ ပြန်ထုတ်မည် · Workers ' + nW(miss.length));
        genSet('Generating', groups.length - miss.length, groups.length, 'Retry line ' + (miss[0] + 1));
        await pool(miss);
        if (ttsAborted) return log('ရပ်လိုက်သည်');
        await finish();
      } finally { $('#rsVo').disabled = false; paintRetry(); }
    } };
    log('Workers: ' + nW(groups.length) + (allNara ? ' (Nara က clip တစ်ခုချင်းထုတ် — Workers ကို thread အဖြစ်သုံးသည်)' : '') + ' · Chunk Size: ' + (chunkOn ? CH + ' စာလုံး' : 'Auto'));
    await pool(order);
    if (ttsAborted) { paintRetry(); return log('ရပ်လိုက်သည် — RETRY နှိပ်ရင် ကျန်တာကို ဆက်ထုတ်မည်'); }
    await finish(); paintRetry();
  });

  run('#rsVoRetry', async () => { if (!voRetry) return log('⚠ အသံအရင်ထုတ်ပါ (အသံထုတ်မည်)'); await voRetry.run(); });

  /*KEEP-PURE-BEGIN*/
  // WSOLA time-stretch: speech gets faster WITHOUT the pitch going up (rate 1.4 = 1.4x faster).
  function wsolaStretch(x, sr, rate) {
    if (!(rate > 1.001)) return x;
    const outLen = Math.max(1, Math.floor(x.length / rate)), N = Math.round(sr * 0.03) & ~1, H = N >> 1, seek = Math.round(sr * 0.01);
    if (x.length < N * 3) return x.slice(0, outLen);
    const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    const out = new Float32Array(outLen + N), norm = new Float32Array(outLen + N); let prev = 0;
    for (let k = 0; k * H < outLen; k++) {
      let pos = 0;
      if (k) {
        const ideal = Math.round(k * H * rate), ref = prev + H; let best = -Infinity; pos = ideal; // ref = what naturally follows the previous frame
        for (let d = -seek; d <= seek; d += 2) {
          const p = ideal + d; if (p < 0 || p + H > x.length) continue;
          let xy = 0, yy = 1e-9; for (let i = 0; i < H; i += 4) { const a = x[ref + i] || 0, b = x[p + i]; xy += a * b; yy += b * b; }
          const sc = xy / Math.sqrt(yy); if (sc > best) { best = sc; pos = p; }
        }
      }
      pos = Math.max(0, Math.min(pos, x.length - 1));
      const at = k * H; for (let i = 0; i < N && pos + i < x.length; i++) { out[at + i] += x[pos + i] * win[i]; norm[at + i] += win[i]; }
      prev = pos;
    }
    for (let i = 0; i < outLen; i++) if (norm[i] > 1e-3) out[i] /= norm[i];
    return out.slice(0, outLen);
  }
  // items [{want, len}] in time order -> each gets a start and a speed so everything stays inside 0..D without overlap.
  // A line is sped up only when it would run into the next one; null = it cannot fit even at 3x.
  function fitTimeline(items, D, maxRate, gap) {
    const n = items.length, room = D - gap * Math.max(n - 1, 0); if (!(room > 0)) return null;
    let floor = 1, out;
    for (;;) {
      let cur = 0;
      out = items.map((it, i) => {
        const start = Math.max(it.want, cur), avail = (i + 1 < n ? items[i + 1].want - gap : D) - start;
        const rate = Math.max(floor, it.len > avail ? Math.min(maxRate, it.len / Math.max(avail, 0.05)) : 1), dur = it.len / rate;
        cur = start + dur + gap; return { start, rate, dur, want: it.want };
      });
      if (out.reduce((t, o) => t + o.dur, 0) <= room) break;
      if (floor >= 3) return null;
      floor = Math.min(3, floor * 1.03);
    }
    let limit = D; // whatever sticks out past the end moves earlier
    for (let i = n - 1; i >= 0; i--) { const o = out[i]; if (o.start + o.dur > limit) o.start = Math.max(0, limit - o.dur); limit = o.start - gap; }
    return { items: out, sped: out.filter(o => o.rate > 1.02).length, top: out.reduce((m, o) => Math.max(m, o.rate), 1), lag: out.reduce((m, o) => Math.max(m, o.start - o.want), 0) };
  }
  // [[start,end]] of original speech -> padded, sorted, merged (gaps under 0.35 s stay muted so the background does not "pump")
  function speechSpans(times, pad, D) {
    const m = [];
    times.filter(t => t && t[1] > t[0]).map(t => [Math.max(0, t[0] - pad), Math.min(D, t[1] + pad)]).filter(t => t[1] > t[0]).sort((p, q) => p[0] - q[0])
      .forEach(t => { const l = m[m.length - 1]; if (l && t[0] - l[1] < 0.35) l[1] = Math.max(l[1], t[1]); else m.push(t); });
    return m;
  }
  function inSpan(spans, t) { let lo = 0, hi = spans.length - 1; while (lo <= hi) { const k = (lo + hi) >> 1; if (t < spans[k][0]) hi = k - 1; else if (t >= spans[k][1]) lo = k + 1; else return true; } return false; }
  /*KEEP-PURE-END*/
  const speechNow = D => speechSpans(ST.subs.map(s => { const t = srtCueTimes({ timeLine: s.srcTime || s.timeLine }); return t && [t.start, t.end]; }), +S.kPad, D);
  const voSig = () => S.keepLen === '1' ? 'keep' + S.kMax + (S.smart === '1' ? 'smart' + S.smSpd + '/' + S.smMin + '/' + S.kPad : '') : 'free';
  // ---- Step 4 · SMART SPEED RECAP ----
  // Parts of the video where nobody speaks (no Step 2 cue, padded by kPad) play faster (S.smSpd x); speech parts stay 1x.
  // Returns null when it is off or nothing qualifies, else a map between video time (edited timeline) and output time.
  function smartMap(D) {
    if (S.smart !== '1' || !(D > 0)) return null;
    const spd = clamp(+S.smSpd || 2, 1.1, 3), minGap = Math.max(0, +S.smMin || 0), spans = speechNow(D);
    if (!spans.length) return null;
    const segs = []; let o = 0, fastN = 0, fastSec = 0, cur = 0;
    const add = (a, b, quick) => {
      if (!(b - a > 1e-6)) return;
      const r = quick ? spd : 1, ls = segs[segs.length - 1];
      if (ls && ls.r === r && Math.abs(ls.b - a) < 1e-6) { ls.b = b; ls.len = (ls.b - ls.a) / r; } else segs.push({ a, b, o, r, len: (b - a) / r });
      o += (b - a) / r; if (quick) { fastN++; fastSec += b - a; }
    };
    spans.forEach(sp => { const s = Math.max(sp[0], cur), e = Math.min(sp[1], D); if (s > cur) add(cur, s, s - cur >= minGap); if (e > s) { add(s, e, false); cur = e; } });
    if (D > cur) add(cur, D, D - cur >= minGap);
    if (!fastN) return null;
    const out = t => { t = clamp(t, 0, D); let lo = 0, hi = segs.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].a <= t) lo = m; else hi = m - 1; } const s = segs[lo]; return s.o + (Math.min(t, s.b) - s.a) / s.r; };
    const plan = cues => { // video pieces; long pieces are also split at the subtitle lines (>= 1 s apart) like the normal keep-length plan
      const qs = cues.map(q => q.a).sort((p, q) => p - q), res = [];
      segs.forEach(s => {
        const end = s.o + s.len, cuts = [s.o];
        qs.forEach(q => { if (q > s.o && q < end && q - cuts[cuts.length - 1] >= 1 && end - q >= 1) cuts.push(q); });
        cuts.push(end);
        for (let k = 0; k < cuts.length - 1; k++) res.push({ o: cuts[k], len: cuts[k + 1] - cuts[k], va: s.a + (cuts[k] - s.o) * s.r, vb: s.a + (cuts[k + 1] - s.o) * s.r });
      });
      return res;
    };
    return { segs, total: o, out, plan, fastN, fastSec, spd };
  }
  // video time (edited timeline) -> output time through the current plan (identical times when the plan is 1:1)
  const srcToOut = t => { const p = ST.plan.find(x => t >= x.va && t < x.vb); return p ? p.o + (t - p.va) * p.len / Math.max(p.vb - p.va, 1e-6) : t; };

  // clips -> narration track + subtitle cues + video plan
  async function assembleVoice(b) {
    const SR = 24000, cues = [], place = []; let plan = [], keep = S.keepLen === '1', info = null, length = 0, secs = 0;
    const sig = voSig(), live = b.groups.map((g, i) => ({ g, c: b.clips[i] })).filter(x => x.c);
    const addCues = (g, start, dur) => { const tot = g.items.reduce((n, x) => n + x.n, 0); let off = 0; return g.items.map(it => { const len = dur * it.n / tot, a = start + off; off += len; return { it, a, len }; }); };
    if (keep) { // output = the video's own timeline: every line starts where the original line was spoken
      const D0 = edDur() || ST.dur || 0; if (!(D0 > 0)) throw new Error('ဗီဒီယို အရှည် မသိရပါ — Step 1 မှာ ဗီဒီယို ပြန်ရွေးပါ');
      const SM = smartMap(D0), D = SM ? SM.total : D0; // D0 = video length, D = output length (shorter than D0 only when Smart Speed Recap is on)
      let last = 0;
      const items = live.map(x => { const tm = x.g.items[0].tm, want = Math.min(D0, tm ? Math.max(tm.start, 0) : last), e = x.g.items[x.g.items.length - 1].tm; last = e ? e.end : want; return { want, len: x.c.f.length / x.c.sr / b.rate }; });
      if (SM) items.forEach(it => { it.want = SM.out(it.want); }); // lines start where the (sped-up) video reaches the original line
      const fit = fitTimeline(items, D, +S.kMax || 1.5, Math.min(b.pause, 0.08));
      if (!fit) { keep = false; log('⚠ မြန်မာအသံက video ထက် အရမ်းရှည်လွန်းလို့ (3x နဲ့တောင် မဆံ့) မူရင်းအရှည်အတိုင်း မထုတ်နိုင်ပါ — ပုံမှန် mode နဲ့ ထုတ်ထားပါတယ်။ Step 3 စာကို တိုအောင်ပြင်ပြီး Regenerate လုပ်ပါ'); }
      else {
        for (let i = 0; i < live.length; i++) {
          const x = live[i], r = fit.items[i], f = r.rate > 1.001 ? wsolaStretch(x.c.f, x.c.sr, r.rate) : x.c.f;
          place.push({ c: { f, sr: x.c.sr }, start: r.start });
          addCues(x.g, r.start, r.dur).forEach(q => cues.push({ a: q.a, b: Math.min(D, q.a + q.len), text: q.it.t }));
          if (i % 20 === 19) { prog('Step 4 · အချိန် ညှိနေသည်', i / live.length, (i + 1) + ' / ' + live.length); await new Promise(ok => setTimeout(ok)); }
        }
        // the video plays 1:1; it is only split at the lines so "random mirror" and re-syncing keep working
        const cut = [0]; cues.forEach(q => { if (q.a - cut[cut.length - 1] >= 1 && D - q.a >= 1) cut.push(q.a); }); cut.push(D);
        plan = cut.slice(0, -1).map((a, i) => ({ o: a, len: cut[i + 1] - a, va: a, vb: cut[i + 1] }));
        if (SM) plan = SM.plan(cues); // Smart Speed: speech parts 1x, the rest sped up (every piece keeps its own video speed)
        secs = length = D; info = { sped: fit.sped, top: fit.top, lag: fit.lag, lines: live.length };
        if (SM) { info.smart = { from: D0, to: D, fast: SM.fastN, spd: SM.spd }; log('⚡ Smart Speed: စကားမပြောတဲ့ ' + SM.fastN + ' နေရာ (' + fmtT(SM.fastSec) + ') ကို ' + SM.spd + 'x နဲ့ · video ' + fmtT(D0) + ' → ' + fmtT(D)); }
        log('✓ Video အရှည် ' + fmtT(D) + ' အတိုင်း စီပြီး — အမြန်ညှိ ' + fit.sped + '/' + live.length + ' အပိုင်း (အမြင့်ဆုံး ' + fit.top.toFixed(2) + 'x) · အများဆုံး နောက်ကျ ' + fit.lag.toFixed(1) + 's');
        if (fit.top > (+S.kMax || 1.5) + 0.02) log('⚠ စာများလွန်းလို့ သတ်မှတ်ထားတာထက် ပိုမြန်အောင် (' + fit.top.toFixed(2) + 'x) ညှိရပါတယ် — Step 3 စာကို တိုအောင်ပြင်ရင် ပိုကောင်းပါမယ်');
      }
    }
    if (!keep) { // the video follows the narration (length = length of the voice)
      let cursor = 0;
      live.forEach(x => {
        const gLen = x.c.f.length / x.c.sr / b.rate; place.push({ c: x.c, start: cursor });
        addCues(x.g, cursor, gLen).forEach(q => {
          const tm = q.it.tm, prev = plan.length ? plan[plan.length - 1].vb : 0, va = tm ? tm.start : prev, vb = tm ? tm.end : va + q.len;
          cues.push({ a: q.a, b: q.a + q.len, text: q.it.t }); plan.push({ o: q.a, len: q.len, va, vb });
        });
        cursor += gLen + b.pause;
      });
      length = cursor; secs = cursor + 1;
    }
    if (secs > 3600) log('⚠ ၁ နာရီထက် ရှည်ရင် ဖုန်း memory မလောက်နိုင်ပါ');
    const oc = new OfflineAudioContext(1, Math.ceil(secs * SR), SR);
    let tail = oc.destination; // "warm" = a little low-end body, softer digital sibilance, gentle compression
    if (b.warm) {
      const lo = oc.createBiquadFilter(), hi = oc.createBiquadFilter(), cp = oc.createDynamicsCompressor(), mk = oc.createGain();
      lo.type = 'lowshelf'; lo.frequency.value = 180; lo.gain.value = 2.5; hi.type = 'highshelf'; hi.frequency.value = 6500; hi.gain.value = -3;
      cp.threshold.value = -24; cp.ratio.value = 3; cp.attack.value = 0.01; cp.release.value = 0.2; mk.gain.value = 1.25;
      lo.connect(hi); hi.connect(cp); cp.connect(mk); mk.connect(oc.destination); tail = lo;
    }
    place.forEach(({ c, start }) => { const buf = oc.createBuffer(1, c.f.length, c.sr); buf.copyToChannel(c.f, 0); const s = oc.createBufferSource(); s.buffer = buf; s.playbackRate.value = b.rate; s.connect(tail); s.start(start); });
    prog('Step 4 · အသံ ပေါင်းစပ်နေသည်', null, 'ခဏစောင့်ပါ'); const mixed = await oc.startRendering(); prog('Step 4 · Voice Over ✓', 1, Math.round(length) + ' စက္ကန့်');
    const ch = mixed.getChannelData(0), pcm = new Int16Array(ch.length);
    for (let k = 0; k < ch.length; k++) { const v = clamp(ch[k], -1, 1); pcm[k] = v < 0 ? v * 32768 : v * 32767; }
    return { mixed, cues, plan, keep, info, sig, length, wav: createWavBlob(pcm.buffer, SR) };
  }
  function applyVoice(a, b) {
    ST.mixed = a.mixed; ST.cues = a.cues; ST.plan = a.plan; ST.keep = a.keep; ST.keepInfo = a.info; ST.vplanAuto = false; X.undo = [];
    if (ST.voUrl) URL.revokeObjectURL(ST.voUrl); ST.voUrl = URL.createObjectURL(a.wav); const au = $('#rsAudio'); au.src = ST.voUrl; au.hidden = false;
    setVoLinks(a.wav, b.srt);
  }
  // switch flipped (or max speed changed) after the voice exists: re-arrange the same clips, no new TTS calls
  let layoutJob = Promise.resolve();
  function relayout() {
    layoutJob = layoutJob.then(async () => {
      const r = voResults[finalIdx];
      if (!ST.mixed || !r || !r.build || r.sig === voSig() || $('#rsVo').disabled) return keepUI();
      const a = await assembleVoice(r.build);
      if (voResults[finalIdx] !== r || !ST.mixed) return keepUI(); // another project / voice was opened meanwhile
      applyVoice(a, r.build); Object.assign(r, { wav: a.wav, cues: a.cues, plan: a.plan, keep: a.keep, info: a.info, sig: a.sig });
      $('#rsVo').innerHTML = '<i class="fa-solid fa-play"></i> Regenerate'; refreshList(); drawPrev(); if (window.History2) History2.recapDirty();
    }).catch(err => { log('✗ ' + ((err && err.message) || err)); failBar(); });
    return layoutJob;
  }
  function dropVoices() { voRetry = null; { const rb = $('#rsVoRetry'); if (rb) rb.hidden = true; } voResults.length = 0; finalIdx = -1; stopFin(); paintFinal(); $('#rsFinalBox').hidden = true; }

  // original sound during the final render: full volume between the lines, muted (or centre-removed) while someone speaks
  function makeDuck(ac, src, dest, centreCut) {
    const up = ac.createGain(); up.channelCount = 2; up.channelCountMode = 'explicit'; up.channelInterpretation = 'speakers'; src.connect(up); // mono -> L = R
    const full = ac.createGain(); full.gain.value = 0; up.connect(full); full.connect(dest);
    let cut = null;
    if (centreCut) { // dialogue usually sits in the middle of a stereo mix: keep only L−R, plus the deep bass
      const sp = ac.createChannelSplitter(2); up.connect(sp);
      const mix = (l, r) => { const sum = ac.createGain(); sum.channelCount = 1; sum.channelCountMode = 'explicit'; [l, r].forEach((k, ch) => { const g = ac.createGain(); g.gain.value = k; sp.connect(g, ch); g.connect(sum); }); return sum; };
      cut = ac.createGain(); cut.gain.value = 0; mix(0.5, -0.5).connect(cut);
      let low = mix(0.5, 0.5); for (let i = 0; i < 2; i++) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 120; low.connect(f); low = f; }
      low.connect(cut); cut.connect(dest);
    }
    let was = '';
    return (fullV, cutV, instant) => {
      const key = fullV + '/' + cutV; if (key === was) return; was = key;
      [[full, fullV], [cut, cutV]].forEach(([n, v]) => { if (!n) return; if (instant) n.gain.setValueAtTime(v, ac.currentTime); else n.gain.setTargetAtTime(v, ac.currentTime, 0.025); });
    };
  }

  // ---- 5 Render settings + painter (shared by preview and final render) ----
  const noise = document.createElement('canvas'); noise.width = noise.height = 256;
  { const g = noise.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }
  const LOOKS = Object.fromEntries(FILTERS.map(([v, , css]) => [v, css]));
  // ---- LOOK > HDR: an imported HDR.xml becomes one more CSS filter chain (same result in preview, Start render and Fast render) ----
  // ops = the steps in order: t 'b' brightness x / 'c' contrast x / 's' saturation x (1 = unchanged), 'h' hue degrees, 'sp' sepia 0..1, 'g' grayscale 0..1,
  // 'cm' = 4x5 colour matrix (Alight Motion Channel Map); k = how strongly this step counts (the layer opacity, 0..1)
  const HDR_KEY = 'neoyangon_recap_hdr';
  const HDR = { name: '', ops: null, on: true, amt: 100, note: '' };
  const hdrOpsClean = ops => {
    if (!Array.isArray(ops)) return null; const out = [], T = ['b', 'c', 's', 'h', 'sp', 'g', 'cm'];
    for (const p of ops.slice(0, 80)) {
      if (!p || !T.includes(p.t)) continue; const k = Number.isFinite(+p.k) ? clamp(+p.k, 0, 1) : 1;
      if (p.t === 'cm') { if (Array.isArray(p.m) && p.m.length === 20 && p.m.every(n => Number.isFinite(+n))) out.push({ t: 'cm', m: p.m.map(n => clamp(+n, -4, 4)), k }); continue; }
      if (!Number.isFinite(+p.v)) continue;
      out.push({ t: p.t, v: p.t === 'b' ? clamp(+p.v, 0.3, 2.5) : p.t === 'c' ? clamp(+p.v, 0.4, 2.5) : p.t === 's' ? clamp(+p.v, 0, 3) : p.t === 'h' ? clamp(+p.v, -360, 360) : clamp(+p.v, 0, 1), k });
    }
    return out.length ? out : null;
  };
  try {
    const sv = JSON.parse(safeLsGet(HDR_KEY) || 'null'), o = sv && hdrOpsClean(sv.ops);
    if (o) { HDR.ops = o; HDR.name = String(sv.name || '').slice(0, 120); HDR.on = sv.on !== false; HDR.amt = Number.isFinite(+sv.amt) ? clamp(Math.round(+sv.amt), 0, 100) : 100; HDR.note = String(sv.note || '').slice(0, 1500); }
  } catch (e) { /* nothing saved, or it could not be read: start without an HDR look */ }
  // colour-matrix steps (channel map) are SVG filters kept in one hidden <svg>; rebuilt by hdrSync() whenever the HDR look or its strength changes
  const HDR_NS = 'http://www.w3.org/2000/svg'; let hdrSvg = null, hdrCmOk = null;
  const hdrHost = () => document.body || document.documentElement;
  const hdrSync = () => {
    const ops = HDR.on && HDR.ops, q0 = clamp(+HDR.amt || 0, 0, 100) / 100, I = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    if (!hdrSvg) { hdrSvg = document.createElementNS(HDR_NS, 'svg'); hdrSvg.setAttribute('width', '0'); hdrSvg.setAttribute('height', '0'); hdrSvg.setAttribute('aria-hidden', 'true'); hdrSvg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'; hdrHost().appendChild(hdrSvg); }
    while (hdrSvg.firstChild) hdrSvg.removeChild(hdrSvg.firstChild);
    (ops || []).forEach((p, i) => {
      if (p.t !== 'cm') return; const q = q0 * p.k, f = document.createElementNS(HDR_NS, 'filter'), m = document.createElementNS(HDR_NS, 'feColorMatrix');
      f.setAttribute('id', 'rsHdrCm' + i); f.setAttribute('color-interpolation-filters', 'sRGB'); m.setAttribute('type', 'matrix');
      m.setAttribute('values', p.m.map((n, j) => (I[j] + (n - I[j]) * q).toFixed(4)).join(' ')); f.appendChild(m); hdrSvg.appendChild(f);
    });
  };
  // does this browser really draw canvas filters that point at an SVG filter? (checked once with a 4x4 test picture)
  const hdrCmWorks = () => {
    if (hdrCmOk !== null) return hdrCmOk;
    let tmp = null;
    try {
      tmp = document.createElementNS(HDR_NS, 'svg'); tmp.setAttribute('width', '0'); tmp.setAttribute('height', '0'); tmp.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
      const f = document.createElementNS(HDR_NS, 'filter'), m = document.createElementNS(HDR_NS, 'feColorMatrix');
      f.setAttribute('id', 'rsHdrCmT'); f.setAttribute('color-interpolation-filters', 'sRGB'); m.setAttribute('type', 'matrix'); m.setAttribute('values', '0 0 0 0 0  0 0 0 0 0  1 0 0 0 0  0 0 0 1 0'); f.appendChild(m); tmp.appendChild(f); hdrHost().appendChild(tmp);
      const a = document.createElement('canvas'); a.width = a.height = 4; const ga = a.getContext('2d'); ga.fillStyle = 'rgb(200,0,0)'; ga.fillRect(0, 0, 4, 4);
      const b = document.createElement('canvas'); b.width = b.height = 4; const gb = b.getContext('2d'); gb.filter = 'url(#rsHdrCmT)'; gb.drawImage(a, 0, 0);
      const d = gb.getImageData(1, 1, 1, 1).data; hdrCmOk = d[2] > 150 && d[0] < 60;
    } catch (e) { hdrCmOk = false; }
    if (tmp && tmp.parentNode) tmp.parentNode.removeChild(tmp);
    return hdrCmOk;
  };
  const hdrStr = () => {
    const ops = HDR.on && HDR.ops, k = clamp(+HDR.amt || 0, 0, 100) / 100; if (!ops || !ops.length || !k) return '';
    const r = v => Math.round(v * 1000) / 1000, o = [], NAME = { b: 'brightness', c: 'contrast', s: 'saturate' };
    ops.forEach((p, i) => {
      const q = k * p.k; if (q <= 0) return;
      if (p.t === 'b' || p.t === 'c' || p.t === 's') { const v = 1 + (p.v - 1) * q; if (Math.abs(v - 1) > 0.004) o.push(`${NAME[p.t]}(${r(v)})`); }
      else if (p.t === 'h') { if (Math.abs(p.v * q) > 0.2) o.push(`hue-rotate(${r(p.v * q)}deg)`); }
      else if (p.t === 'sp') { if (p.v * q > 0.004) o.push(`sepia(${r(p.v * q)})`); }
      else if (p.t === 'g') { if (p.v * q > 0.004) o.push(`grayscale(${r(p.v * q)})`); }
      else if (p.t === 'cm') { if (hdrCmWorks()) o.push(`url(#rsHdrCm${i})`); }
    });
    return o.join(' ');
  };
  const filterStr = () => [S.hue ? `hue-rotate(${S.hue}deg)` : '', LOOKS[S.look], hdrStr()].filter(Boolean).join(' ');
  const FONT = "Padauk,'Myanmar Text',Inter,sans-serif";
  // Subtitle fonts. Built-in ones are loaded from the fonts/ folder next to index.html, only when picked.
  // Fonts the user adds from the phone are kept in IndexedDB so they are there next time.
  const FONTS = [
    { id: 'def', name: 'Default (Padauk Bold)' },
    { id: 'padauk', name: 'Padauk', url: 'fonts/padauk.ttf', w: 400 },
    { id: 'padauk-book', name: 'Padauk Book', url: 'fonts/padauk-book.ttf', w: 400 },
    { id: 'padauk-book-bold', name: 'Padauk Book Bold', url: 'fonts/padauk-book-bold.ttf', w: 700 },
    { id: 'noto-ui-bold', name: 'Noto Sans Myanmar UI Bold', url: 'fonts/noto-sans-myanmar-ui-bold.ttf', w: 700 },
    { id: 'phantee', name: 'Phantee Hand Written', url: 'fonts/phantee-handwritten.ttf', w: 400 },
    { id: 'z08', name: 'Z08 Strong Medium', url: 'fonts/z08-strong-medium.ttf', w: 400 },
    { id: 'mymyanmar', name: 'MyMyanmar Universal', url: 'fonts/mymyanmar-universal.ttf', w: 400 },
    { id: 'akkhayar', name: 'Akkhayar Robo', url: 'fonts/akkhayar-robo.ttf', w: 400 },
    { id: 'beisaung', name: 'ဘယ်စောင့်', url: 'fonts/%E1%80%98%E1%80%9A%E1%80%BA%E1%80%85%E1%80%B1%E1%80%AC%E1%80%84%E1%80%B7%E1%80%BA.ttf', w: 400 },
    { id: 'njaun', name: 'Myanmar Njaun', url: 'fonts/MyanmarNjaun1.ttf', w: 400 },
    { id: 'phetsot', name: 'Myanmar Phetsot', url: 'fonts/MyanmarPhetsot%202.ttf', w: 400 },
    { id: 'ponenyet', name: 'Myanmar Ponenyet', url: 'fonts/MyanmarPonenyet%203.ttf', w: 400 },
    { id: 'paoh', name: 'Paoh Dragon', url: 'fonts/PaohDragonApp4.ttf', w: 400 }
  ];
  const fontLoads = {}, fontOk = {};
  const fontOf = id => FONTS.find(f => f.id === id);
  function loadFont(id) { // resolves true when the font can be drawn on the canvas
    const f = fontOf(id); if (!f || (!f.url && !f.buf)) return Promise.resolve(true);
    if (!fontLoads[id]) fontLoads[id] = (async () => {
      try { const ff = new FontFace('rsf-' + id, f.buf ? f.buf.slice(0) : `url(${f.url})`, { weight: String(f.w || 400) }); await ff.load(); document.fonts.add(ff); fontOk[id] = true; return true; }
      catch (err) { log('⚠ Font "' + f.name + '" မဖွင့်နိုင်ပါ' + (f.url ? ' — ' + f.url + ' ဖိုင်ကို index.html နားက fonts folder ထဲ တင်ထားပါ' : '')); return false; }
    })();
    return fontLoads[id];
  }
  // font string for the burned-in subtitles; falls back to the default look until the chosen font has loaded
  const fontFor = (id, fs) => { const f = fontOf(id); return f && (f.url || f.buf) && fontOk[f.id] ? `${f.w || 400} ${fs}px "rsf-${f.id}", ${FONT}` : `700 ${fs}px ${FONT}`; };
  const subFont = fs => fontFor(S.subFont, fs);
  const itemFont = (it, fs) => fontFor(it.font || 'def', fs);
  function rrect(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, text, maxW) {
    const lines = []; let cur = ''; const mk = /[\u102B-\u103E]/;
    for (const ch of text) { const t = cur + ch;
      if (g.measureText(t).width > maxW && cur && !mk.test(ch)) { const sp = cur.lastIndexOf(' '); if (sp > 0) { lines.push(cur.slice(0, sp)); cur = cur.slice(sp + 1) + ch; } else { lines.push(cur); cur = ch; } } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  function bounds(it, W, H, g) {
    let w, h;
    if (it.type === 'text' && it.run) { const fs = H * 0.045 * it.size; w = W; h = fs * 1.7; } // running text (ticker): the whole width of the picture
    else if (it.type === 'text') { const fs = H * 0.045 * it.size; g.font = itemFont(it, fs); w = g.measureText(it.text).width; h = fs * 1.3; }
    else if (it.type === 'img') { w = W * 0.25 * it.size; h = it.shape === 'circle' ? w : w * it.img.naturalHeight / (it.img.naturalWidth || 1); }
    else { w = W * (it.bw || 0.6) * it.size; h = H * (it.bh || 0.12) * it.size; } // blur box: bw / bh = free width / height (fractions of the frame); Size slider still scales both
    const bx = it.run ? W / 2 : it.x * W; return { x0: bx - w / 2, y0: it.y * H - h / 2, x1: bx + w / 2, y1: it.y * H + h / 2, w, h };
  }
  // Blur box resize handles (4 corners): positions + on-canvas radius
  const blurCorners = b => [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]];
  const blurHandleR = (W, H) => Math.max(8, Math.min(W, H) * 0.025);
  // Text watermark: glides between random spots (a new target every ~5s, faster with Speed); same path in preview and render
  const wmHash = (k, n) => { const x = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
  const wmPt = k => [0.14 + 0.72 * wmHash(k, 1), 0.12 + 0.76 * wmHash(k, 2)];
  function wmPos(t, ph = 0) {
    const T = 5 / Math.max(0.2, S.wmSpeed / 100), k = Math.floor(t / T) + ph, f = t / T - Math.floor(t / T), e = f * f * (3 - 2 * f), a = wmPt(k), b = wmPt(k + 1);
    return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  }
  // fine film grain: tile the noise and shift it on every painted frame; 'overlay' keeps the picture's brightness
  function drawGrain(g, W, H) {
    const k = Math.max(0.5, Math.min(W, H) / 640), x = Math.floor(Math.random() * 256), y = Math.floor(Math.random() * 256);
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = S.grain / 100 * 0.6; g.scale(k, k); g.translate(-x, -y);
    g.fillStyle = g.createPattern(noise, 'repeat'); g.fillRect(x, y, W / k, H / k); g.restore();
  }
  // ---- Fair Use: random zoom & motion (smooth in/out) + horizontal mirror; Frame border ----
  const h01 = (k, n) => { let x = Math.imul(k + 1, 2654435761) ^ Math.imul(n + 7, 1597334677); x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; return (x >>> 0) / 4294967296; };
  const sstep = f => f * f * (3 - 2 * f);
  // returns the extra zoom (>=1) and pan (fractions of the canvas) at time t
  function fuMotion(t) {
    const none = { z: 1, px: 0, py: 0 };
    if (S.fu !== '1' || S.fuZoom !== '1' || t === undefined || !(S.fuPow > 1)) return none;
    const smart = S.fuSmart === '1', N = smart ? clamp(Math.round(S.fuN), 2, 5) : 1, D = smart ? N * 2 : Math.max(0.5, S.fuDur), cyc = Math.max(S.fuInt, D);
    const k = Math.floor(t / cyc), ph = t - k * cyc; if (ph >= D) return none;
    const key = j => { // keyframe j of event k: zoom factor and pan target
      if (j <= 0 || j >= N) return { z: 1, px: 0, py: 0 };
      const z = 1 + (S.fuPow - 1) * (0.55 + 0.45 * h01(k * 8 + j, 3)), r = (z - 1) * 0.4;
      return { z, px: (h01(k * 8 + j, 1) * 2 - 1) * r, py: (h01(k * 8 + j, 2) * 2 - 1) * r };
    };
    if (!smart) { // one smooth in-out: 0 -> peak -> 0
      const e = Math.sin(Math.PI * ph / D), z = 1 + (S.fuPow - 1) * e, r = (z - 1) * 0.4;
      return { z, px: (h01(k, 1) * 2 - 1) * r, py: (h01(k, 2) * 2 - 1) * r };
    }
    const u = ph / 2, j = Math.floor(u), e = sstep(u - j), a = key(j), b = key(j + 1);
    return { z: a.z + (b.z - a.z) * e, px: a.px + (b.px - a.px) * e, py: a.py + (b.py - a.py) * e };
  }
  // ---- Fair Use: AUTO FREEZE - every `Freeze every` seconds the picture is held still for `Freeze length` seconds (default 1 s) while the narration and subtitles go on,
  // and the held picture zooms in with an "Ease Out" curve (fast start, slow finish) = Freeze + Graphs > Ease Out of CapCut, done by one switch.
  // Time based (t = output time in seconds), so the preview, Start render and Fast render all draw the same picture.
  const fzEase = u => { // CSS "ease-out" curve = cubic-bezier(0, 0, .58, 1)
    if (!(u > 0)) return 0; if (u >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const q = (lo + hi) / 2, x = 1.74 * q * q * (1 - q) + q * q * q; if (x < u) lo = q; else hi = q; }
    const q = (lo + hi) / 2; return 3 * q * q * (1 - q) + q * q * q;
  };
  const fzBez = (x1, y1, x2, y2, u) => { // cubic-bezier(x1, y1, x2, y2) like the CapCut Graphs curves
    if (!(u > 0)) return 0; if (u >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const q = (lo + hi) / 2, x = 3 * q * (1 - q) * (1 - q) * x1 + 3 * q * q * (1 - q) * x2 + q * q * q; if (x < u) lo = q; else hi = q; }
    const q = (lo + hi) / 2; return 3 * q * (1 - q) * (1 - q) * y1 + 3 * q * q * (1 - q) * y2 + q * q * q;
  };
  const fzGraph = u => { // the Graphs choice for the held picture's zoom: Ease Out (default), Ease In, Linear, Quad Out, Cubic Out
    const g = S.fzGr; if (!(u > 0)) return 0; if (u >= 1) return 1;
    if (g === 'linear') return u; if (g === 'in') return fzBez(0.42, 0, 1, 1, u);
    if (g === 'qout') return 1 - (1 - u) * (1 - u); if (g === 'cout') return 1 - Math.pow(1 - u, 3);
    return fzEase(u);
  };
  function fzWin(t) { // the freeze window that holds output time t: { k, d, u (0..1 inside the window) } or null
    if (S.fz !== '1' || t === undefined || !(t >= 0)) return null;
    const every = Math.max(1, +S.fzEvery || 10), d = clamp(+S.fzDur || 1, 0.2, 5), cyc = Math.max(every, d + 0.5);
    if (t < cyc) return null; // the first freeze comes after the first `Freeze every` seconds
    const k = Math.floor(t / cyc), ph = t - k * cyc; if (ph >= d) return null;
    return { k, d, u: ph / d };
  }
  const FZ = { c: null, k: -1, last: -1 };
  function fzSource(v, t) { // { src, z }: the held picture (a canvas that paint() can use like a video) and its Ease Out zoom; null = no freeze now
    const w = fzWin(t); if (!w) { FZ.k = -1; return null; }
    const vw = v && v.videoWidth, vh = v && v.videoHeight; if (!vw || !vh) return null;
    if (!FZ.c) FZ.c = document.createElement('canvas');
    const c = FZ.c;
    if (FZ.k !== w.k || t < FZ.last - 0.001 || t - FZ.last > 1) { // the window just began (or the playhead jumped): keep the picture that is on screen now
      if (c.width !== vw || c.height !== vh) { c.width = vw; c.height = vh; }
      try { c.getContext('2d').drawImage(v, 0, 0, vw, vh); } catch (err) { FZ.k = -1; return null; }
      c.videoWidth = vw; c.videoHeight = vh; FZ.k = w.k;
    }
    FZ.last = t;
    return { src: c, z: 1 + (Math.max(1, +S.fzPow || 1) - 1) * fzGraph(w.u) };
  }
  function fzBlack(t) { // Black Fade: how black the picture is at output time t (0..1) - a dip to black centred on the end of every freeze, like CapCut's Black Fade transition
    if (S.fz !== '1' || S.fzBf !== '1' || t === undefined || !(t >= 0)) return 0;
    const every = Math.max(1, +S.fzEvery || 10), d = clamp(+S.fzDur || 1, 0.2, 5), cyc = Math.max(every, d + 0.5), half = clamp(+S.fzBfLen || 1, 0.1, 1.5) / 2, k = Math.floor(t / cyc);
    let a = 0; for (let j = Math.max(1, k - 1); j <= k + 1; j++) a = Math.max(a, 1 - Math.abs(t - (j * cyc + d)) / half);
    return clamp(a, 0, 1) * clamp(+S.fzBfPow || 1, 0, 1);
  }
  // ---- Fair Use: SUBSCRIBE button (same look + timing as the reference recap: red YouTube-icon box + white SUBSCRIBE box, bottom-left) ----
  // Time based (t = output time in seconds), so the preview, Start render and Fast render all draw the same picture.
  function subBtnAlpha(t) { // 0..1: fades in over ~0.5 s, stays, fades out over ~0.7 s (the whole show lasts `Stay` seconds)
    if (S.fuSub !== '1' || t === undefined || !(t >= 0)) return 0;
    const at = Math.max(0, +S.fuSubAt || 0), stay = Math.max(1, +S.fuSubStay || 4.5), every = Math.max(0, +S.fuSubEvery || 0);
    let ph = t - at; if (ph < 0) return 0;
    if (every > 0) ph %= Math.max(every, stay);
    if (ph >= stay) return 0;
    const fin = Math.min(0.5, stay * 0.4), fout = Math.min(0.7, stay * 0.5);
    return clamp(Math.min(ph / fin, (stay - ph) / fout), 0, 1);
  }
  // TikTok / Facebook styles (own design, not from the reference video): coloured button, darker icon box on the left, white "Follow" on the right
  const TT_PATH = 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z';
  const FB_PATH = 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z';
  let TT_P2 = null, FB_P2 = null;
  function drawSocialBtn(g, st, x, y, bw, bh, rw) {
    const tt = st === 'tt', main = tt ? '#fe2c55' : '#1877f2', dark = tt ? '#d81f47' : '#1160cc';
    let p; try { p = tt ? (TT_P2 = TT_P2 || new Path2D(TT_PATH)) : (FB_P2 = FB_P2 || new Path2D(FB_PATH)); } catch (e) { p = null; }
    const mg = g.createLinearGradient(0, y, 0, y + bh); mg.addColorStop(0, main); mg.addColorStop(0.92, main); mg.addColorStop(1, dark); g.fillStyle = mg; g.fillRect(x, y, bw, bh);
    g.fillStyle = dark; g.fillRect(x, y, rw, bh);
    if (p) { const k = bh * 0.54 / 24; g.save(); g.translate(x + rw / 2 - 12 * k, y + bh / 2 - 12 * k); g.scale(k, k); g.fillStyle = '#ffffff'; g.fill(p); g.restore(); }
    const capH = bh * 0.40, fs = capH / 0.714, ww = bw - rw, tx = x + rw + ww * 0.5;
    g.font = `700 ${fs}px "Helvetica Neue",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff';
    const mw = g.measureText('Follow').width || 1, sx = clamp(ww * 0.7 / mw, 0.45, 1.2);
    g.translate(tx, y + bh / 2 + capH / 2); g.scale(sx, 1); g.fillText('Follow', 0, 0);
  }
  function drawSubBtn(g, W, H, t) {
    const a = subBtnAlpha(t); if (a <= 0) return;
    const base = Math.min(W, H * 16 / 9), bw = base * 0.148 * clamp(+S.fuSubSize || 100, 40, 300) / 100, bh = bw * 44 / 190, rw = bw * 0.253, r = bh * 0.1;
    const px = Number.isFinite(+S.fuSubX) ? +S.fuSubX : 8.7, py = Number.isFinite(+S.fuSubY) ? +S.fuSubY : 92;
    const x = clamp(W * clamp(px, 0, 100) / 100, 0, Math.max(0, W - bw)), y = clamp(H * clamp(py, 0, 100) / 100 - bh / 2, 0, Math.max(0, H - bh));
    g.save(); g.filter = 'none'; g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
    rrect(g, x, y, bw, bh, r); g.clip();
    if (S.fuSubStyle === 'tt' || S.fuSubStyle === 'fb') { drawSocialBtn(g, S.fuSubStyle, x, y, bw, bh, rw); g.restore(); return; }
    const wg = g.createLinearGradient(0, y, 0, y + bh); wg.addColorStop(0, '#ffffff'); wg.addColorStop(0.9, '#ffffff'); wg.addColorStop(1, '#e4e4e4'); g.fillStyle = wg; g.fillRect(x, y, bw, bh); // white box
    const rg = g.createLinearGradient(0, y, 0, y + bh); rg.addColorStop(0, '#ff181b'); rg.addColorStop(0.92, '#fd181b'); rg.addColorStop(1, '#d4181f'); g.fillStyle = rg; g.fillRect(x, y, rw, bh); // red box
    // YouTube play icon: white rounded box with a red triangle, centred in the red box
    const iw = bw * 0.137, ih = bh * 0.39, ix = x + (rw - iw) / 2, iy = y + (bh - ih) / 2, tw = iw * 0.24, th = ih * 0.4, tcx = ix + iw / 2 + iw * 0.02, tcy = iy + ih / 2;
    rrect(g, ix, iy, iw, ih, ih * 0.2); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.moveTo(tcx - tw * 0.4, tcy - th / 2); g.lineTo(tcx - tw * 0.4, tcy + th / 2); g.lineTo(tcx + tw * 0.6, tcy); g.closePath(); g.fillStyle = '#ff181b'; g.fill();
    // "SUBSCRIBE": condensed bold letters, stretched to 83% of the white box whatever font the phone has
    const capH = bh * 0.40, fs = capH / 0.714, ww = bw - rw, tx = x + rw + ww * 0.488;
    g.font = `700 ${fs}px "Roboto Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#0b0b0b';
    const mw = g.measureText('SUBSCRIBE').width || 1, sx = clamp(ww * 0.83 / mw, 0.45, 1.4);
    g.translate(tx, y + bh / 2 + capH / 2); g.scale(sx, 1); g.fillText('SUBSCRIBE', 0, 0);
    g.restore();
  }
  function drawFrameBorder(g, W, H) {
    const m = Math.min(W, H), lw = Math.max(1, m * S.fbW / 100), gap = m * S.fbGap / 100;
    g.save(); g.lineWidth = lw; g.strokeStyle = S.fbColor; g.lineJoin = 'miter';
    g.strokeRect(gap + lw / 2, gap + lw / 2, W - 2 * gap - lw, H - 2 * gap - lw); g.restore();
  }
  // ---- Frame border ANIMATION: neon / glowing frame mp4 loops, painted with 'screen' so their black background disappears ----
  // The two files sit next to index.html. Preview = a looping muted <video>. Start render = its own looping <video> that plays while recording.
  // Fast render = its own <video> that is SEEKED to the output time of every painted picture (the files have a key frame every 5 pictures, so a seek is cheap).
  const FBV = { neon: 'frame-neon-loop.mp4', glow: 'frame-glow-black.mp4', rainbow: 'frame-rainbow-run.mp4', gold: 'frame-gold-pulse.mp4', flame: 'frame-red-flame.mp4', cyber: 'frame-cyber-chase.mp4' };
  // where the frame's own bright line sits inside each video (fractions: left, top, right, bottom) - the Edge Separation Gap is measured from there
  const FBV_BOX = { neon: [27 / 640, 22 / 360, 613 / 640, 337 / 360], glow: [65 / 640, 48 / 360, 582 / 640, 314 / 360], rainbow: [27 / 640, 22 / 360, 613 / 640, 337 / 360], gold: [27 / 640, 22 / 360, 613 / 640, 337 / 360], flame: [27 / 640, 22 / 360, 613 / 640, 337 / 360], cyber: [27 / 640, 22 / 360, 613 / 640, 337 / 360] };
  const fbvMake = kind => { const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = FBV[kind]; return v; };
  const fbvPrev = {};
  function fbPrevVideo() {
    const k = S.fbV; if (!FBV[k]) return null;
    if (!fbvPrev[k]) {
      const nv = fbvMake(k); fbvPrev[k] = nv;
      nv.addEventListener('loadeddata', () => { try { drawPrev(); } catch (err) { /* redraws on the next tick */ } });
      nv.addEventListener('error', () => { if (!nv._warned) { nv._warned = true; log('⚠ ' + FBV[k] + ' ဖွင့်မရပါ — index.html နဲ့ folder တူတူထဲမှာ ထည့်ထားပါ'); } });
    }
    const v = fbvPrev[k]; if (v.paused) v.play().catch(() => {}); return v;
  }
  // loads a private copy for a render (null + a warning in the log when the file cannot be opened)
  async function fbvLoad(kind) {
    if (!FBV[kind]) return null; const v = fbvMake(kind);
    try {
      await new Promise((ok, no) => { const tm = setTimeout(() => no(new Error('load ကြာလွန်းနေပါတယ်')), 15000); v.onloadeddata = () => { clearTimeout(tm); ok(); }; v.onerror = () => { clearTimeout(tm); no(new Error('ဖွင့်မရပါ')); }; });
      return v;
    } catch (err) {
      log('⚠ Animation Frame (' + FBV[kind] + ') ' + ((err && err.message) || err) + ' — ဒီ Animation မပါဘဲ Render လုပ်မည်');
      try { v.removeAttribute('src'); v.load(); } catch (e) { /* gone */ }
      return null;
    }
  }
  function drawFrameVideo(g, W, H, fv) {
    if (!fv || !fv.videoWidth || fv.readyState < 2) return;
    // Edge Separation Gap: the frame's bright line is placed exactly that far from the edges (0 = on the very edge, like the plain border); the glow around it may go past the edge
    const bx = FBV_BOX[S.fbV] || [0, 0, 1, 1], port = H > W, cw = port ? H : W, ch = port ? W : H; // cw x ch = the picture as the 16:9 frame sees it (turned when the picture is upright)
    const gp = Math.min(W, H) * clamp(+S.fbGap || 0, 0, 6) / 100, dw = (cw - 2 * gp) / (bx[2] - bx[0]), dh = (ch - 2 * gp) / (bx[3] - bx[1]), dx = gp - bx[0] * dw, dy = gp - bx[1] * dh;
    g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = clamp((+S.fbVOp || 100) / 100, 0.1, 1);
    if (port) { g.translate(W, 0); g.rotate(Math.PI / 2); } // upright picture: turn the 16:9 frame so its thickness is not squashed
    g.drawImage(fv, dx, dy, dw, dh);
    g.restore();
  }
  // Fast render: show the loop at output time o (not real time, so the video has to be moved to that moment)
  async function fbSeek(fv, o) {
    const d = fv && fv.duration; if (!d || !isFinite(d)) return;
    const want = Math.max(0, Math.min(Math.floor((Math.max(o, 0) % d) * 30) / 30, d - 0.05));
    if (Math.abs(fv.currentTime - want) < 0.02 && !fv.seeking) return;
    await new Promise(ok => { let tm = 0; const done = () => { clearTimeout(tm); fv.removeEventListener('seeked', done); ok(); }; fv.addEventListener('seeked', done); tm = setTimeout(done, 1500); fv.currentTime = want; });
  }
  // ---- Logo animation (Step 5 > Extras): a green screen video whose green is removed picture by picture, shown at the chosen time (and repeated) ----
  // Preview + Start render = the video plays by itself and is moved back when it drifts; Fast render = the video is SEEKED to the exact moment of every picture.
  const LA = { url: '', prev: null, kc: null, kx: null, sig: '' };
  const laMake = url => { const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = url; return v; };
  function laAt(t) { // time inside the animation video for output time t (-1 = the animation is not on screen at that moment)
    const at = +S.laAt || 0, len = Math.max(+S.laLen || 1, 0.5); let per = +S.laEvery || 0;
    if (!(t >= at)) return -1;
    let k = t - at; if (per > 0) { per = Math.max(per, len); k = k % per; }
    return k < len ? (+S.laFrom || 0) + k : -1;
  }
  // loads a private copy for a render (null + a warning in the log when it cannot be opened)
  async function laLoad() {
    if (S.la !== '1' || !S.laFile || !LA.url) return null;
    const v = laMake(LA.url);
    try {
      await new Promise((ok, no) => { const tm = setTimeout(() => no(new Error('load ကြာလွန်းနေပါတယ်')), 15000); v.onloadeddata = () => { clearTimeout(tm); ok(); }; v.onerror = () => { clearTimeout(tm); no(new Error('ဖွင့်မရပါ')); }; });
      v.onloadeddata = null; v.onerror = null; return v;
    } catch (err) {
      log('⚠ Logo animation ' + ((err && err.message) || err) + ' — ဒီ Animation မပါဘဲ Render လုပ်မည်');
      v.onloadeddata = null; v.onerror = null; try { v.removeAttribute('src'); v.load(); } catch (e) { /* gone */ }
      return null;
    }
  }
  async function laSeek(fv, vt) { // Fast render: show the animation at video time vt
    const d = fv && fv.duration; if (!d || !isFinite(d)) return;
    const want = Math.max(0, Math.min(Math.floor(vt * 30) / 30, d - 0.05));
    if (Math.abs(fv.currentTime - want) < 0.03 && !fv.seeking) return;
    await new Promise(ok => { let tm = 0; const done = () => { clearTimeout(tm); fv.removeEventListener('seeked', done); ok(); }; fv.addEventListener('seeked', done); tm = setTimeout(done, 1500); fv.currentTime = want; });
  }
  function drawLogoAnim(g, W, H, fv, o) {
    if (S.la !== '1' || !fv || o.t === undefined) return;
    const vt = laAt(o.t);
    if (vt < 0) { if (!fv.paused) fv.pause(); return; }
    if (o.la !== 'seek') {
      const tv = Math.max(0, Math.min(vt, (fv.duration || 0) - 0.05)), live = o.la === 'live' || (o.la === undefined && (!pv.paused || X.playing));
      if (live) { if (Math.abs(fv.currentTime - tv) > 0.35) fv.currentTime = tv; if (fv.paused) fv.play().catch(() => {}); }
      else { if (!fv.paused) fv.pause(); if (Math.abs(fv.currentTime - tv) > 0.1) fv.currentTime = tv; }
    }
    if (!fv.videoWidth || fv.readyState < 2) return;
    const vw = fv.videoWidth, vh = fv.videoHeight, kw = Math.min(vw, 800), kh = Math.max(1, Math.round(kw * vh / vw));
    if (!LA.kc) { LA.kc = document.createElement('canvas'); LA.kx = LA.kc.getContext('2d', { willReadFrequently: true }); }
    if (LA.kc.width !== kw || LA.kc.height !== kh) { LA.kc.width = kw; LA.kc.height = kh; LA.sig = ''; }
    const sig = Math.round(fv.currentTime * 30) + '|' + S.laKey + '|' + kw; // same picture + same setting = nothing to redo
    if (sig !== LA.sig) {
      const kx = LA.kx; kx.clearRect(0, 0, kw, kh); kx.drawImage(fv, 0, 0, kw, kh);
      const im = kx.getImageData(0, 0, kw, kh), d = im.data, t0 = clamp(80 - 0.8 * (+S.laKey || 50), 5, 75), t1 = t0 + 80, rg = 1 / (t1 - t0);
      for (let i = 0; i < d.length; i += 4) { // green screen key: how much stronger green is than red / blue decides how see-through the pixel gets
        const r = d[i], gr = d[i + 1], b = d[i + 2], m = r > b ? r : b, df = gr - m;
        if (df <= t0) continue;
        if (df >= t1) { d[i + 3] = 0; continue; }
        d[i + 3] = (1 - (df - t0) * rg) * 255; d[i + 1] = m; // edge: take the green spill out
      }
      kx.putImageData(im, 0, 0); LA.sig = sig;
    }
    const dw = W * clamp(+S.laSize || 100, 10, 500) / 100, dh = dw * vh / vw, cx = W * clamp(+S.laX, 0, 100) / 100, cy = H * clamp(+S.laY, 0, 100) / 100;
    g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none'; g.drawImage(LA.kc, cx - dw / 2, cy - dh / 2, dw, dh); g.restore();
  }
  // ---- Step 5 · Overlay: TEXT ANIMATION (15 styles, inspired by the "Top 15 text presets" video) ----
  // Time based (t = output time in seconds), so the preview, Render and Fast render all draw the same picture.
  // An animated text plays its intro (1.3 s) and then stays on screen; it repeats every `animLoop` seconds (0 = only once, at the start).
  const RS_ANIMS = [['none', 'မရှိ (Static)'], ['blur', '1 · Blur Fade'], ['type', '2 · Typewriter'], ['slide', '3 · Slide Up'], ['pop', '4 · Pop'], ['spread', '5 · Letter Spread'],
    ['glow', '6 · Neon Glow'], ['glitch', '7 · Glitch'], ['gold', '8 · Gold 3D'], ['wave', '9 · Wave'], ['zoom', '10 · Zoom Impact'], ['drop', '11 · Letter Drop'],
    ['shake', '12 · Shake'], ['flicker', '13 · Neon Flicker'], ['underline', '14 · Underline'], ['shine', '15 · Shine Sweep']];
  const ANIM_IN = 1.3, ANIM_OUT = 0.4;
  const aEo = x => 1 - Math.pow(1 - x, 3);
  const aOb = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const aBo = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) { x -= 1.5 / d; return n * x * x + 0.75; } if (x < 2.5 / d) { x -= 2.25 / d; return n * x * x + 0.9375; } x -= 2.625 / d; return n * x * x + 0.984375; };
  const aRnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // letter groups for per-letter effects: Myanmar vowel signs / asat / medials / stacked consonants stay glued to their base letter
  const aClusters = txt => {
    const out = [], mk = /[\u102B-\u103E\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082-\u108D\u108F\u109A-\u109D\u200C\u200D]/;
    for (const ch of String(txt)) { if (out.length && (mk.test(ch) || ch === '\u1039' || out[out.length - 1].slice(-1) === '\u1039')) out[out.length - 1] += ch; else out.push(ch); }
    return out;
  };
  // ---- Step 5 · Overlay: TEXT COLOR EFFECT (14 looks from the same video) ----
  // A colour effect only changes HOW the letters are painted (gradient / glow / 3D / per-letter colours), so it works
  // on its own (Static) and together with every Text Animation above. "★" = uses the colour dot you picked.
  const RS_FX = [['none', 'မရှိ (ရွေးထားတဲ့အရောင်)'], ['gold', '1 · Gold 3D ရွှေရောင်'], ['silver', '2 · Silver Chrome ငွေရောင်'], ['neon', '3 · Neon Tube ★'], ['softglow', '4 · Soft Glow ★'],
    ['rainbow', '5 · Rainbow အရောင်စုံ စာလုံး'], ['sunset', '6 · Sunset Gradient'], ['fire', '7 · Fire မီးတောက်'], ['holo', '8 · Hologram (အရောင်ပြောင်း)'], ['ice', '9 · Ice ရေခဲ'],
    ['twotone', '10 · Two-Tone (နောက်ဆုံးစကားလုံး ★)'], ['rgb', '11 · RGB Split ★'], ['outline', '12 · Outline Glow ★'], ['blood', '13 · Blood Red'], ['candy', '14 · Candy Pastel']];
  const FX_RAINBOW = ['#ff3b3b', '#ffb000', '#ffe600', '#3ddc5a', '#22d3ee', '#4d7cff', '#c04dff', '#ff4dc4'];
  function drawTextAnim(g, W, H, it, b, t, still) {
    const fs = H * 0.045 * it.size, cx = it.x * W, by = b.y1 - fs * 0.3, text = String(it.text), k = it.anim || 'none', fx = it.fx || 'none';
    const loop = +it.animLoop || 0, lt = still ? ANIM_IN : (loop > 0 ? t % loop : t), u = clamp(lt / ANIM_IN, 0, 1);
    let fade = 1; if (k !== 'none' && !still && loop > 0 && lt > loop - ANIM_OUT) fade = clamp((loop - lt) / ANIM_OUT, 0, 1);
    const A = (it.op == null ? 1 : it.op) * fade, dark = it.color === '#000000' ? '#fff' : '#000', col = it.color, lw = fs / 5;
    g.save(); g.font = itemFont(it, fs); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const total = g.measureText(text).width, x0 = cx - total / 2, cl = aClusters(text), pre = [0];
    { let acc = ''; cl.forEach(c => { acc += c; pre.push(g.measureText(acc).width); }); }
    // colour effect: index of the first letter of the string being drawn (per-letter animations draw one letter at a time)
    let fxI = 0;
    const lastWord = (() => { const i = text.trimEnd().lastIndexOf(' '); if (i <= 0) return 0; let n = 0, acc = ''; for (const c of cl) { if (acc.length > i) break; acc += c; n++; } return n; })();
    const glowC = col === '#000000' ? '#ffffff' : col;
    function putFx(s, x, y, strokeC, w) {
      const sw = g.measureText(s).width, al = g.textAlign, L = al === 'center' ? x - sw / 2 : al === 'right' || al === 'end' ? x - sw : x;
      const vg = stops => { const gr = g.createLinearGradient(0, y - fs * 0.85, 0, y + fs * 0.12); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
      const hg = stops => { const gr = g.createLinearGradient(L, 0, L + Math.max(sw, 1), 0); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
      // per-letter colours as hard gradient stops (keeps Myanmar letter groups in one colour)
      const letters = colorAt => { const cs = aClusters(s); if (cs.length < 2) return colorAt(fxI); const gr = g.createLinearGradient(L, 0, L + Math.max(sw, 1), 0); let acc = '', a = 0;
        cs.forEach((c, j) => { acc += c; const bnd = clamp(g.measureText(acc).width / Math.max(sw, 1), 0, 1), cc = colorAt(fxI + j); gr.addColorStop(a, cc); gr.addColorStop(bnd, cc); a = bnd; }); return gr; };
      const stroke = (c, wd) => { if (c && wd > 0) { g.lineWidth = wd; g.strokeStyle = c; g.strokeText(s, x, y); } };
      const fill = f => { g.fillStyle = f; g.fillText(s, x, y); };
      const extrude = (c1, c2) => { const d = Math.max(2, Math.round(fs / 9)), st = Math.max(0.6, fs / 40); for (let i = d; i >= 1; i--) { g.fillStyle = i > d / 2 ? c1 : c2; g.fillText(s, x + i * st, y + i * st); } };
      g.save();
      switch (fx) {
        case 'gold': extrude('#5c3b00', '#8a5a00'); stroke('#4a2f00', fs / 22); fill(vg([[0, '#fff6c2'], [0.45, '#ffd34d'], [0.55, '#d99a00'], [1, '#ffe38a']])); break;
        case 'silver': extrude('#23272e', '#4b525c'); stroke('#15181c', fs / 22); fill(vg([[0, '#ffffff'], [0.45, '#dfe4ea'], [0.55, '#848d99'], [1, '#f1f4f8']])); break;
        case 'neon': { const p = 0.85 + 0.15 * Math.sin(t * 3); g.shadowColor = glowC; g.shadowBlur = fs * 0.7 * p; stroke(glowC, fs / 9); g.shadowBlur = fs * 0.35 * p; stroke(glowC, fs / 12); g.shadowBlur = 0; fill('#ffffff'); break; }
        case 'softglow': g.shadowColor = glowC; g.shadowBlur = fs * 0.55; fill(glowC); g.shadowBlur = fs * 0.25; fill(glowC); break;
        case 'rainbow': stroke(strokeC === null ? null : '#000', w > 0 ? w : fs / 8); fill(letters(i => FX_RAINBOW[((i % FX_RAINBOW.length) + FX_RAINBOW.length) % FX_RAINBOW.length])); break;
        case 'sunset': stroke(strokeC === null ? null : '#2a0a00', w > 0 ? w : fs / 8); fill(vg([[0, '#ffe14d'], [0.5, '#ff8a00'], [1, '#ff2d55']])); break;
        case 'fire': { const fl = 0.7 + 0.3 * aRnd(Math.floor(t * 12) + 5); stroke('#3a0a00', fs / 14); g.shadowColor = '#ff5a00'; g.shadowBlur = fs * 0.6 * fl; fill(vg([[0, '#fff7b0'], [0.35, '#ffd000'], [0.7, '#ff7a00'], [1, '#d61f00']])); g.shadowBlur = 0; fill(vg([[0, '#fff7b0'], [0.35, '#ffd000'], [0.7, '#ff7a00'], [1, '#d61f00']])); break; }
        case 'holo': { stroke(strokeC === null ? null : '#000', w > 0 ? w : fs / 8); const st = []; for (let i = 0; i <= 6; i++) st.push([i / 6, 'hsl(' + Math.round((i * 60 + t * 120) % 360) + ',100%,62%)']); g.shadowColor = 'rgba(255,255,255,.6)'; g.shadowBlur = fs * 0.2; fill(hg(st)); break; }
        case 'ice': stroke('#05324a', fs / 14); g.shadowColor = '#4de1ff'; g.shadowBlur = fs * 0.5; fill(vg([[0, '#ffffff'], [0.5, '#bff4ff'], [1, '#3ec9ff']])); break;
        case 'twotone': { const hi = col === '#ffffff' ? '#ffd34d' : col; stroke(strokeC === null ? null : '#000', w > 0 ? w : fs / 8); fill(letters(i => (lastWord && i < lastWord) ? '#ffffff' : hi)); break; }
        case 'rgb': { const d = fs * 0.06; g.globalAlpha *= 0.9; g.fillStyle = '#ff2a55'; g.fillText(s, x - d, y); g.fillStyle = '#22e6ff'; g.fillText(s, x + d, y); g.globalAlpha /= 0.9; stroke('rgba(0,0,0,.6)', fs / 16); fill(glowC); break; }
        case 'outline': g.shadowColor = glowC; g.shadowBlur = fs * 0.35; stroke(glowC, fs / 14); g.shadowBlur = 0; stroke(glowC, fs / 18); break;
        case 'blood': g.shadowColor = '#ff0000'; g.shadowBlur = fs * 0.3; stroke('#2a0000', fs / 7); g.shadowBlur = 0; fill(vg([[0, '#ff7070'], [0.6, '#e00000'], [1, '#7a0000']])); break;
        case 'candy': g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = fs * 0.15; stroke('#ffffff', fs / 7); g.shadowBlur = 0; fill(hg([[0, '#ff6ec7'], [0.5, '#a66bff'], [1, '#4dc3ff']])); break;
        default: stroke(strokeC, w); fill(col);
      }
      g.restore();
    }
    // the text colour goes through the colour effect; fixed colours some animations use (glitch red/blue, gold depth, ...) stay as they are
    const put = (s, x, y, fill, strokeC, w) => { if (fx !== 'none' && fill === col) return putFx(s, x, y, strokeC, w); if (strokeC && w > 0) { g.lineWidth = w; g.strokeStyle = strokeC; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); };
    const each = fn => { g.textAlign = 'left'; cl.forEach((c, i) => { fxI = i; fn(c, i, x0 + pre[i]); }); fxI = 0; g.textAlign = 'center'; };
    switch (k) {
      case 'blur': { const e = aEo(u), px = (1 - e) * fs * 0.35, s = 1 + (1 - e) * 0.1; g.globalAlpha = A * e; if (px > 0.4) g.filter = 'blur(' + px.toFixed(1) + 'px)'; g.translate(cx, by - fs * 0.3); g.scale(s, s); put(text, 0, fs * 0.3, col, dark, lw); break; }
      case 'type': { const n = Math.min(cl.length, Math.ceil(cl.length * u)); g.globalAlpha = A; g.textAlign = 'left'; put(cl.slice(0, n).join(''), x0, by, col, dark, lw); if (n < cl.length && Math.floor(lt * 6) % 2 === 0) put('|', x0 + pre[n], by, col, dark, lw); break; }
      case 'slide': { const e = aEo(u); g.globalAlpha = A * e; put(text, cx, by + (1 - e) * fs * 1.2, col, dark, lw); break; }
      case 'pop': { const s = Math.max(u > 0 ? aOb(u) : 0, 0.001); g.globalAlpha = A * clamp(u * 4, 0, 1); g.translate(cx, by - fs * 0.3); g.scale(s, s); put(text, 0, fs * 0.3, col, dark, lw); break; }
      case 'spread': { const e = aEo(u), sp = 1 + (1 - e) * 1.1; g.globalAlpha = A * clamp(e * 1.4, 0, 1); cl.forEach((c, i) => { const w = pre[i + 1] - pre[i]; fxI = i; put(c, cx + ((pre[i] + w / 2) - total / 2) * sp, by, col, dark, lw); }); fxI = 0; break; }
      case 'glow': { const gc = col === '#000000' ? '#ffffff' : col, pulse = 0.6 + 0.4 * Math.sin(t * 4); g.globalAlpha = A * aEo(u); g.shadowColor = gc; for (let i = 0; i < 3; i++) { g.shadowBlur = fs * (0.35 + 0.45 * pulse) * (1 + i * 0.6); put(text, cx, by, col, i === 0 ? 'rgba(0,0,0,.55)' : null, fs / 14); } break; }
      case 'glitch': {
        const amp = (u < 1 || aRnd(Math.floor(t * 12)) > 0.86) ? (u < 1 ? 1 - u * 0.6 : 0.5) : 0, dx = (aRnd(Math.floor(t * 30) + 1) - 0.5) * fs * 0.35 * amp;
        g.globalAlpha = A * (u < 1 ? clamp(u * 3, 0.15, 1) : 1);
        if (amp > 0) { put(text, cx - dx - fs * 0.04, by, '#ff2a55', null, 0); put(text, cx + dx + fs * 0.04, by, '#22e6ff', null, 0); }
        put(text, cx, by, col, dark, lw);
        if (amp > 0) { const ry = by - fs * (0.2 + 0.7 * aRnd(Math.floor(t * 20) + 7)); g.save(); g.beginPath(); g.rect(x0 - fs, ry, total + fs * 2, fs * 0.28); g.clip(); put(text, cx + dx * 2.2, by, col, dark, lw); g.restore(); }
        break; }
      case 'gold': {
        const e = aEo(u), dx = (1 - e) * -W * 0.18, depth = Math.max(2, Math.round(fs / 9)); g.globalAlpha = A * clamp(e * 1.6, 0, 1);
        for (let i = depth; i >= 1; i--) put(text, cx + dx + i * 0.6, by + i * 0.6, i > depth / 2 ? '#5c3b00' : '#8a5a00', null, 0);
        const gr = g.createLinearGradient(0, by - fs * 0.95, 0, by + fs * 0.1); gr.addColorStop(0, '#fff6c2'); gr.addColorStop(0.45, '#ffd34d'); gr.addColorStop(0.55, '#d99a00'); gr.addColorStop(1, '#ffe38a');
        put(text, cx + dx, by, gr, '#4a2f00', fs / 22); break; }
      case 'wave': { const e = aEo(u); g.globalAlpha = A * clamp(e * 2, 0, 1); each((c, i, x) => put(c, x, by + Math.sin(t * 5 + i * 0.7) * fs * 0.14 * e, col, dark, lw)); break; }
      case 'zoom': { const s = 1 + (1 - aEo(u)) * 2.2; g.globalAlpha = A * clamp(u * 2.5, 0, 1); g.translate(cx, by - fs * 0.3); g.scale(s, s); put(text, 0, fs * 0.3, col, dark, lw); break; }
      case 'drop': { const n = Math.max(cl.length, 1); each((c, i, x) => { const p = clamp((u - (i / n) * 0.55) / 0.45, 0, 1); if (p <= 0) return; g.globalAlpha = A * clamp(p * 3, 0, 1); put(c, x, by - (1 - aBo(p)) * fs * 2.2, col, dark, lw); }); break; }
      case 'shake': {
        const s = 1 + (1 - aEo(u)) * 0.8, amp = (1 - u) * fs * 0.22, dx = (aRnd(Math.floor(t * 40) + 3) - 0.5) * 2 * amp, dy = (aRnd(Math.floor(t * 40) + 9) - 0.5) * 2 * amp;
        g.globalAlpha = A * clamp(u * 4, 0, 1); g.translate(cx + dx, by - fs * 0.3 + dy); g.scale(s, s); put(text, 0, fs * 0.3, col, dark, lw); break; }
      case 'flicker': { const gc = col === '#000000' ? '#ffffff' : col, on = u >= 1 || aRnd(Math.floor(lt * 20)) < 0.45 + u * 0.55; g.globalAlpha = A * (on ? 1 : 0.1); g.shadowColor = gc; g.shadowBlur = fs * 0.7; put(text, cx, by, col, 'rgba(0,0,0,.5)', fs / 14); g.shadowBlur = fs * 0.35; put(text, cx, by, col, null, 0); break; }
      case 'underline': {
        const e = aEo(clamp(u / 0.6, 0, 1)), w = aEo(clamp((u - 0.4) / 0.6, 0, 1)) * total; g.globalAlpha = A * e; put(text, cx, by - (1 - e) * fs * 0.2, col, dark, lw);
        if (w > 0) { const y = by + fs * 0.2; g.globalAlpha = A * clamp(w / Math.max(total, 1) * 4, 0, 1); g.lineCap = 'round'; g.lineWidth = fs * 0.1; g.strokeStyle = dark; g.beginPath(); g.moveTo(cx - w / 2, y); g.lineTo(cx + w / 2, y); g.stroke(); g.lineWidth = fs * 0.05; g.strokeStyle = col; g.stroke(); }
        break; }
      case 'shine': {
        const e = aEo(clamp(u * 2.5, 0, 1)), p = ((t * 0.55) % 1.7) - 0.3, c = col === '#000000' ? '#444444' : col, q = v => clamp(v, 0, 1);
        const gr = g.createLinearGradient(x0, 0, x0 + Math.max(total, 1), 0); gr.addColorStop(0, c); gr.addColorStop(q(p - 0.15), c); gr.addColorStop(q(p), '#ffffff'); gr.addColorStop(q(p + 0.15), c); gr.addColorStop(1, c);
        g.globalAlpha = A * e; put(text, cx, by, gr, dark, lw); break; }
      default: g.globalAlpha = A; put(text, cx, by, col, dark, lw);
    }
    g.restore();
  }
  // ---- Step 5 · Overlay: RUNNING TEXT (ticker) ----
  // A text line that keeps scrolling across the picture (like a news ticker), with an optional background bar behind it.
  // It reuses drawTextAnim() for every letter, so the chosen Text Font and Text Color Effect (gold / neon / fire ...) work on it too.
  // Time based (t = output time in seconds): the preview, Render and Fast render all draw exactly the same position.
  function drawTicker(g, W, H, it, t) {
    const fs = H * 0.045 * it.size, y = it.y * H, bh = fs * 1.7, op = it.op == null ? 1 : it.op;
    if (it.tkBg && it.tkBg !== 'none') { g.save(); g.globalAlpha = op * (it.tkBgOp == null ? 0.7 : it.tkBgOp); g.fillStyle = it.tkBg; g.fillRect(0, y - bh / 2, W, bh); g.restore(); }
    g.save(); g.font = itemFont(it, fs); const tw = Math.max(1, g.measureText(String(it.text)).width); g.restore();
    const spd = W * (+it.runSpeed || 12) / 100, bb = { y1: y + fs * 0.65 }, right = it.runDir === 'r', one = it.runMode !== 'm';
    const draw = L => drawTextAnim(g, W, H, Object.assign({}, it, { x: (L + tw / 2) / W, anim: 'none', run: 0 }), bb, t, false);
    if (one) { // single line: one copy runs edge to edge, then comes in again from the start side
      const period = W + tw, ph = ((t * spd) % period + period) % period; draw(right ? ph - tw : W - ph); return;
    }
    const period = tw + fs * 3, ph = ((t * spd) % period + period) % period, base = right ? ph - period : -ph; // repeat mode: copies follow each other
    for (let L = base; L < W; L += period) { if (L + tw < 0) continue; draw(L); }
  }
  const BLURC = { c: null }; // small scratch canvas for the blurred background
  // ---- soft blur patch (Blur box + subtitle Blur background). str / op / cor / fea are all 0..100 ----
  // The given rectangle stays fully blurred; Feather fades outwards from it, so what it covers never shows through at the edges.
  const BP = { src: document.createElement('canvas'), blur: document.createElement('canvas'), out: document.createElement('canvas'), pad: document.createElement('canvas'), half: [document.createElement('canvas'), document.createElement('canvas')], masks: new Map() };
  const BP_FILTER = 'filter' in CanvasRenderingContext2D.prototype; // without it, shrinking further does the blurring
  const bpSize = (c, w, h) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.clearRect(0, 0, w, h); return x; };
  function bpMask(rw, rh, x, y, w, h, rad, f) { // cached: the shape only changes when the box or a slider changes
    const key = [rw, rh, x, y, w, h, rad, f].map(n => Math.round(n * 2)).join();
    let c = BP.masks.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = rw; c.height = rh;
    const m = c.getContext('2d'), e = f / 2, far = f >= 1 ? rw + w + f * 4 : 0; // the soft edge is made with a shadow (works on every browser)
    if (far) { m.shadowColor = '#000'; m.shadowBlur = e; m.shadowOffsetX = far; }
    m.fillStyle = '#000'; m.beginPath(); rrect(m, x - e - far, y - e, w + e * 2, h + e * 2, rad + e); m.fill();
    if (BP.masks.size >= 24) BP.masks.clear();
    BP.masks.set(key, c); return c;
  }
  function blurPatch(g, W, H, x, y, w, h, o) {
    const str = clamp(o.str, 0, 100) / 100, op = clamp(o.op, 0, 100) / 100;
    if (str <= 0 || op <= 0 || w < 1 || h < 1) return;
    const short = Math.min(w, h), r = W * str / 16, f = short * 0.6 * clamp(o.fea, 0, 100) / 100, rad = short / 2 * clamp(o.cor, 0, 100) / 100;
    const x0 = Math.max(0, Math.floor(x - f)), y0 = Math.max(0, Math.floor(y - f)), rw = Math.min(W, Math.ceil(x + w + f)) - x0, rh = Math.min(H, Math.ceil(y + h + f)) - y0;
    if (rw < 1 || rh < 1) return;
    // blur at a small size and stretch back: same look, much faster while rendering
    const pad = Math.ceil(r * 2), sx = Math.max(0, x0 - pad), sy = Math.max(0, y0 - pad), sw = Math.min(W, x0 + rw + pad) - sx, sh = Math.min(H, y0 + rh + pad) - sy;
    const k = clamp(4 / Math.max(r, 0.01), 1 / 32, 1) / (BP_FILTER ? 1 : 3), bw = Math.max(2, Math.round(sw * k)), bh = Math.max(2, Math.round(sh * k)), kx = bw / sw, ky = bh / sh;
    // shrink by halves: one big jump would skip pixels and leave traces of the letters
    let src = g.canvas, ux = sx, uy = sy, uw = sw, uh = sh, n = 0;
    while (uw > bw * 2 || uh > bh * 2) { const nw = Math.max(bw, Math.ceil(uw / 2)), nh = Math.max(bh, Math.ceil(uh / 2)), t = BP.half[n++ & 1]; bpSize(t, nw, nh).drawImage(src, ux, uy, uw, uh, 0, 0, nw, nh); src = t; ux = 0; uy = 0; uw = nw; uh = nh; }
    bpSize(BP.src, bw, bh).drawImage(src, ux, uy, uw, uh, 0, 0, bw, bh);
    // stretch the border pixels outwards, so the blur stays full strength right up to the edge of the video
    const e = Math.ceil(r * kx * 3), p = bpSize(BP.pad, bw + e * 2, bh + e * 2);
    [[0, bw, e, bw], [0, 1, 0, e], [bw - 1, 1, e + bw, e]].forEach(([ax, aw, dx, dw]) => {
      [[0, bh, e, bh], [0, 1, 0, e], [bh - 1, 1, e + bh, e]].forEach(([ay, ah, dy, dh]) => { if (dw && dh) p.drawImage(BP.src, ax, ay, aw, ah, dx, dy, dw, dh); });
    });
    const bl = bpSize(BP.blur, bw + e * 2, bh + e * 2); bl.filter = `blur(${(r * kx).toFixed(2)}px)`; bl.drawImage(BP.pad, 0, 0); bl.filter = 'none';
    const c = bpSize(BP.out, rw, rh); c.drawImage(BP.blur, e + (x0 - sx) * kx, e + (y0 - sy) * ky, rw * kx, rh * ky, 0, 0, rw, rh);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(bpMask(rw, rh, x - x0, y - y0, w, h, rad, f), 0, 0); c.globalCompositeOperation = 'source-over';
    g.save(); g.filter = 'none'; g.globalAlpha = op; g.drawImage(BP.out, x0, y0); g.restore();
  }
  // Blur box settings. Boxes saved before these sliders existed keep their old look (75 = the old strength, square, sharp edge).
  const itemBlur = it => ({ str: it.str == null ? 75 : it.str, op: (it.op == null ? 1 : it.op) * 100, cor: it.cor || 0, fea: it.fea || 0 });
  function paint(g, W, H, v, o) {
    const fz = fzSource(v, o.t); if (fz) v = fz.src; // Auto Freeze: during a freeze the held picture is drawn instead of the moving video
    const vw = v.videoWidth, vh = v.videoHeight; if (!vw) return;
    // ROTATE: quarter turns swap the picture's width/height for fitting; the total angle (quarter + fine) is applied around the centre
    const q = ((Math.round((+S.rot || 0) / 90) % 4) + 4) % 4, sw = q % 2 ? vh : vw, sh = q % 2 ? vw : vh, ang = ((+S.rot || 0) + (+S.rotf || 0)) * Math.PI / 180;
    const putRot = (cx, cy, k) => { g.save(); g.translate(cx, cy); if (ang) g.rotate(ang); g.drawImage(v, -vw * k / 2, -vh * k / 2, vw * k, vh * k); g.restore(); };
    g.canvas._subBox = null; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const f = filterStr();
    // the picture is worked out first: when it covers the whole canvas the blurred / image background is completely hidden, so it is not drawn at all (same result, much faster)
    const fm = fuMotion(o.t), s2 = (S.fill === 'crop' ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) * S.zoom / 100 * fm.z * (fz ? fz.z : 1);
    const fcx = W / 2 + S.mx / 100 * W + fm.px * W, fcy = H / 2 + S.my / 100 * H + fm.py * H, fw = vw * s2, fh = vh * s2;
    const covered = !ang && fw >= W - 0.01 && fh >= H - 0.01 && Math.abs(fcx - W / 2) <= (fw - W) / 2 + 0.01 && Math.abs(fcy - H / 2) <= (fh - H) / 2 + 0.01;
    if (S.fill === 'blur' && !covered) { g.fillStyle = /^#[0-9a-f]{6}$/i.test(S.fillBg) ? S.fillBg : '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; const br = W * (Number.isFinite(+S.fillBlur) ? clamp(+S.fillBlur, 1, 100) : 50) / 600, s = Math.max(W / sw, H / sh) * (1 + Math.abs(+S.rotf || 0) / 60) * (1 + 6 * br / Math.min(W, H)); const bop = Number.isFinite(+S.fillOp) ? clamp(+S.fillOp, 0, 100) / 100 : 1, kb = clamp(4 / Math.max(br, 0.01), 0.125, 1);
      if (kb < 1) { // a strong blur hides the detail anyway: the picture is blurred at a small size and stretched back (same look, a fraction of the time)
        const bw = Math.max(8, Math.round(W * kb)), bh = Math.max(8, Math.round(H * kb)), bk = bw / W, bc = BLURC.c || (BLURC.c = document.createElement('canvas'));
        if (bc.width !== bw || bc.height !== bh) { bc.width = bw; bc.height = bh; }
        const b2 = bc.getContext('2d'); b2.setTransform(1, 0, 0, 1, 0, 0); b2.globalAlpha = 1; b2.filter = 'none'; b2.clearRect(0, 0, bw, bh);
        b2.filter = (f ? f + ' ' : '') + `blur(${(br * bk).toFixed(2)}px)`; b2.translate(bw / 2, bh / 2); if (ang) b2.rotate(ang); b2.drawImage(v, -vw * s * bk / 2, -vh * s * bk / 2, vw * s * bk, vh * s * bk); b2.filter = 'none'; b2.setTransform(1, 0, 0, 1, 0, 0);
        g.filter = 'none'; g.globalAlpha = bop; g.drawImage(bc, 0, 0, bw, bh, 0, 0, W, H); g.globalAlpha = 1;
      } else { g.filter = (f ? f + ' ' : '') + `blur(${br.toFixed(1)}px)`; g.globalAlpha = bop; putRot(W / 2, H / 2, s); g.globalAlpha = 1; } }
    else if (S.fill === 'image' && !covered && S.fillImg && S.fillImg.naturalWidth) { const im = S.fillImg, iw = im.naturalWidth, ih = im.naturalHeight, ik = Math.max(W / iw, H / ih); g.filter = f || 'none'; g.drawImage(im, (W - iw * ik) / 2, (H - ih * ik) / 2, iw * ik, ih * ik); }
    g.filter = f || 'none';
    const flip = o.mirror || (S.fu === '1' && S.fuMir === '1');
    g.save(); if (flip) { g.translate(W, 0); g.scale(-1, 1); } putRot(fcx, fcy, s2); g.restore(); g.filter = 'none';
    const bfa = fzBlack(o.t); if (bfa > 0) { g.save(); g.globalAlpha = bfa; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore(); } // Black Fade
    if (S.grain > 0) drawGrain(g, W, H);
    if (S.fb === '1') drawFrameBorder(g, W, H);
    if (S.fbV !== 'none') drawFrameVideo(g, W, H, 'fv' in o ? o.fv : fbPrevVideo());
    S.items.forEach(it => { if (it.type !== 'blur') return; const b = bounds(it, W, H, g); blurPatch(g, W, H, b.x0, b.y0, b.w, b.h, itemBlur(it)); });
    g.textAlign = 'center'; g.lineJoin = 'round';
    S.items.forEach(it => {
      if (it.type === 'blur') return; g.globalAlpha = it.op; const b = bounds(it, W, H, g);
      if (it.type === 'img') {
        const iw = it.img.naturalWidth, ih = it.img.naturalHeight;
        g.save();
        if (it.shape === 'circle') { g.beginPath(); g.ellipse(b.x0 + b.w / 2, b.y0 + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2); g.clip(); const m = Math.min(iw, ih); g.drawImage(it.img, (iw - m) / 2, (ih - m) / 2, m, m, b.x0, b.y0, b.w, b.h); }
        else if (it.shape === 'rounded') { rrect(g, b.x0, b.y0, b.w, b.h, Math.min(b.w, b.h) * 0.18); g.clip(); g.drawImage(it.img, b.x0, b.y0, b.w, b.h); }
        else g.drawImage(it.img, b.x0, b.y0, b.w, b.h);
        g.restore();
      }
      else if (it.run) drawTicker(g, W, H, it, o.t || 0);
      else if ((it.anim && it.anim !== 'none') || (it.fx && it.fx !== 'none')) drawTextAnim(g, W, H, it, b, o.t || 0, !!o.sel && pv.paused && S.items[S.sel] === it);
      else { const fs = H * 0.045 * it.size; g.font = itemFont(it, fs); g.lineWidth = fs / 5; g.strokeStyle = it.color === '#000000' ? '#fff' : '#000'; g.fillStyle = it.color; g.strokeText(it.text, it.x * W, b.y1 - fs * 0.3); g.fillText(it.text, it.x * W, b.y1 - fs * 0.3); }
      g.globalAlpha = 1;
    });
    if (S.wm === '1' && S.wmText && o.t !== undefined) {
      const fs = H * 0.05 * S.wmSize / 100, [px, py] = wmPos(o.t);
      g.save(); g.globalAlpha = S.wmOp / 100; g.font = `700 ${fs}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round';
      const hw = g.measureText(S.wmText).width / 2 + 8, x = clamp(px * W, hw, W - hw), y = clamp(py * H, fs, H - fs * 0.4);
      g.lineWidth = fs / 10; g.strokeStyle = 'rgba(0,0,0,.65)'; g.fillStyle = '#fff'; g.strokeText(S.wmText, x, y); g.fillText(S.wmText, x, y); g.restore();
    }
    if (S.wmLogo === '1' && S.wmLogoImg && o.t !== undefined) {
      const im = S.wmLogoImg, lw = W * 0.16 * S.wmSize / 100, lh = lw * im.naturalHeight / (im.naturalWidth || 1), [qx, qy] = wmPos(o.t, 7);
      g.save(); g.globalAlpha = S.wmOp / 100; g.drawImage(im, clamp(qx * W - lw / 2, 4, W - lw - 4), clamp(qy * H - lh / 2, 4, H - lh - 4), lw, lh); g.restore();
    }
    if (S.la === '1') drawLogoAnim(g, W, H, 'lav' in o ? o.lav : LA.prev, o);
    drawSubBtn(g, W, H, o.t);
    if (o.sel && S.sel >= 0 && S.items[S.sel]) { const b = bounds(S.items[S.sel], W, H, g); g.save(); g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = '#ff7a2f'; g.strokeRect(b.x0, b.y0, b.w, b.h);
      if (S.items[S.sel].type === 'blur') { g.setLineDash([]); g.lineWidth = 2; g.strokeStyle = '#ff7a2f'; g.fillStyle = '#fff'; const hr = blurHandleR(W, H); blurCorners(b).forEach(c => { g.beginPath(); g.arc(c[0], c[1], hr, 0, Math.PI * 2); g.fill(); g.stroke(); }); } // 4 corner handles: drag to resize freely
      g.restore(); }
    if (o.text) drawSubtitle(g, W, H, o.text, o.p);
  }
  // ---- Karaoke Word Highlight: the whole subtitle keeps the text colour, only the word being spoken turns the highlight colour ----
  // Words come from the browser's own Myanmar word splitter (Intl.Segmenter). Each word's share of the spoken time is estimated from its syllable count.
  const KW_SEG = (() => { try { return new Intl.Segmenter('my', { granularity: 'word' }); } catch (e) { return null; } })(), KW_CACHE = new Map(), KW_SYL = /(?<= )|(?=(?<!္)[က-အဣ-ဪဿ၌-၏](?!့?[်္]))/;
  function kwSplit(line) { // the pieces joined back together are exactly `line`, so every x position measured from the pieces is right
    if (KW_CACHE.has(line)) return KW_CACHE.get(line);
    const out = [], add = (t, isNew) => { if (isNew || !out.length) out.push(t); else out[out.length - 1] += t; };
    if (KW_SEG) { for (const q of KW_SEG.segment(line)) add(q.segment, q.isWordLike); } else (line.match(/\S+\s*/g) || [line]).forEach(w => add(w, true));
    let words = [];
    out.forEach(w => { // a long run with no break inside (this phone has no word dictionary) → groups of about 2 syllables
      if ((w.match(/[က-အ]/g) || []).length <= 6) return words.push(w);
      const syl = w.split(KW_SYL).filter(Boolean); for (let i = 0; i < syl.length; i += 2) words.push(syl.slice(i, i + 2).join(''));
    });
    if (words.join('') !== line) words = [line];
    if (KW_CACHE.size > 400) KW_CACHE.clear();
    KW_CACHE.set(line, words); return words;
  }
  const kwWeight = w => Math.max(1, (w.match(/(?<!\u1039)[\u1000-\u1021\u1023-\u102A](?![\u103A\u1039])/g) || []).length + Math.ceil((w.match(/[A-Za-z0-9]/g) || []).length / 3));
  function kwPick(toks, prog) { // toks = the words of every line → { li, wi } of the word being spoken when `prog` (0..1) of the subtitle has been said
    const flat = []; let tot = 0;
    toks.forEach((ws, li) => ws.forEach((w, wi) => { tot += kwWeight(w); flat.push({ li, wi, end: tot }); }));
    const at = clamp(prog, 0, 1) * tot;
    return flat.find(x => at < x.end) || flat[flat.length - 1] || null;
  }
  function drawSubtitle(g, W, H, text, prog) {
    const bg = S.subBg, fs = Math.round(H * (H > W ? 0.03 : 0.042) * S.subSize / 100), lh = fs * (bg === 'none' ? 1.35 : 1.6);
    g.save(); g.textAlign = 'center'; g.font = subFont(fs); g.lineJoin = 'round'; g.lineWidth = fs * S.subStrokeW / 20; g.strokeStyle = S.subStroke;
    const lines = wrap(g, text, W * (bg === 'none' ? 0.9 : 0.86)); let y = H * S.subY / 100 - (lines.length - 1) * lh;
    // room for tall Myanmar marks above and stacked letters below the baseline
    const m = lines.map(l => { const t = g.measureText(l); return { w: t.width, up: Math.max(t.actualBoundingBoxAscent || 0, fs * 0.95), down: Math.max(t.actualBoundingBoxDescent || 0, fs * 0.4) }; });
    const px = fs * 0.45, py = fs * 0.14, edge = fs * 0.15, wide = Math.min(W, Math.max(...m.map(q => q.w)) + px * 2), last = m.length - 1;
    // wherever it is dragged, the subtitle is never cut off at an edge
    y += Math.max(0, m[0].up + py + edge - y);
    y -= Math.max(0, y + last * lh + m[last].down + py + edge - H);
    const cx = clamp(W * S.subX / 100, wide / 2, W - wide / 2), top = y - m[0].up - py, bottom = y + last * lh + m[last].down + py;
    g.canvas._subBox = { x0: cx - wide / 2, x1: cx + wide / 2, y0: top, y1: bottom, cx, base: y + last * lh };
    if (bg === 'blur') blurPatch(g, W, H, cx - wide / 2, top, wide, bottom - top, { str: S.subBlurStr, op: S.subBlurOp, cor: S.subBlurCor, fea: S.subBlurFea });
    else if (bg !== 'none') {
      // all shapes go into one path and are filled once, so overlapping lines do not get darker
      g.beginPath();
      const shape = (x, yy, w, h, r) => { g.moveTo(x + r, yy); g.arcTo(x + w, yy, x + w, yy + h, r); g.arcTo(x + w, yy + h, x, yy + h, r); g.arcTo(x, yy + h, x, yy, r); g.arcTo(x, yy, x + w, yy, r); g.closePath(); };
      if (bg === 'line') m.forEach((q, i) => { const w = Math.min(W, q.w + px * 2); shape(clamp(cx - w / 2, 0, W - w), y + i * lh - q.up - py, w, q.up + q.down + py * 2, fs * 0.25); });
      else if (bg === 'box') shape(cx - wide / 2, top, wide, bottom - top, fs * 0.35);
      else g.rect(0, top, W, bottom - top);
      g.globalAlpha = S.subBgOp / 100; g.fillStyle = S.subBgColor; g.fill(); g.globalAlpha = 1;
    }
    g.fillStyle = S.subColor;
    const kar = S.subKaraoke === '1' && Number.isFinite(prog) ? (() => { const toks = lines.map(kwSplit), hit = kwPick(toks, prog); return hit ? { toks, li: hit.li, wi: hit.wi } : null; })() : null;
    lines.forEach((l, li) => {
      if (S.subStrokeW > 0) g.strokeText(l, cx, y);
      if (kar && kar.li === li) { // text colour for the line, highlight colour for the spoken word; pieces are placed by measured width so the line looks the same as without Karaoke
        const ws = kar.toks[li], pre = ws.slice(0, kar.wi).join(''), cur = ws[kar.wi], post = ws.slice(kar.wi + 1).join(''), x0 = cx - g.measureText(l).width / 2, xw = x0 + g.measureText(pre).width, xp = x0 + g.measureText(pre + cur).width;
        g.textAlign = 'left'; g.fillText(pre, x0, y); g.fillText(post, xp, y); g.fillStyle = S.subHi; g.fillText(cur, xw, y); g.fillStyle = S.subColor; g.textAlign = 'center';
      } else g.fillText(l, cx, y);
      y += lh;
    });
    g.restore();
  }
  const rnd = k => ((k * 2654435761) >>> 0) % 100 < 45;
  const mirrorAt = k => S.mirror === 'full' || (S.mirror === 'random' && rnd(k));
  function dims(L) {
    const [rw, rh] = S.ratio === 'orig' ? (Math.round((+S.rot || 0) / 90) % 2 ? [ST.h || 9, ST.w || 16] : [ST.w || 16, ST.h || 9]) : S.ratio.split(':').map(Number);
    return [(rw >= rh ? L : Math.round(L * rw / rh)) & ~1, (rw >= rh ? Math.round(L * rh / rw) : L) & ~1];
  }

  // ---- custom thumbnail: an image from the phone, shown at the very start of the rendered video ----
  const CV_BG = { dark: 'rgba(0,0,0,.65)', red: '#e5322d', white: 'rgba(255,255,255,.92)' };
  // break points: after a space, or before a new Myanmar syllable (never between a consonant and its asat / stacked letter)
  const CV_BREAK = /(?<= )|(?=(?<!္)[က-အဣ-ဪဿ၌-၏](?!့?[်္]))/;
  function cvLayout(g, it, W, H) {
    const fs = Math.min(W, H) * 0.11 * it.size / 100, lh = fs * 1.6, max = W * 0.92, lines = [];
    g.font = fontFor(it.font, fs);
    it.text.trim().split('\n').forEach(row => {
      let cur = '';
      row.split(CV_BREAK).forEach(unit => {
        if (cur && g.measureText((cur + unit).trimEnd()).width > max) { lines.push(cur.trimEnd()); cur = ''; }
        cur += unit;
        while (g.measureText(cur.trimEnd()).width > max && [...cur].length > 1) { // one very long word
          const ch = [...cur]; let n = ch.length - 1; while (n > 1 && g.measureText(ch.slice(0, n).join('')).width > max) n--;
          lines.push(ch.slice(0, n).join('')); cur = ch.slice(n).join('');
        }
      });
      lines.push(cur.trimEnd());
    });
    const w = Math.max(...lines.map(l => g.measureText(l).width)) + fs * 0.6, h = lines.length * lh + fs * 0.2;
    return { fs, lh, lines, w, h, x0: it.x * W - w / 2, y0: it.y * H - h / 2 };
  }
  function drawCoverTexts(g, W, H, showSel) {
    S.coverTexts.forEach((it, i) => {
      if (!it.text.trim()) return;
      const b = cvLayout(g, it, W, H), cx = it.x * W, ly = n => b.y0 + b.fs * 0.1 + b.lh * (n + 0.5);
      g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (CV_BG[it.bg]) { g.fillStyle = CV_BG[it.bg]; rrect(g, b.x0, b.y0, b.w, b.h, b.fs * 0.3); g.fill(); }
      if (it.strokeW > 0) { g.lineWidth = b.fs * it.strokeW / 30; g.strokeStyle = it.stroke; b.lines.forEach((l, n) => g.strokeText(l, cx, ly(n))); }
      g.fillStyle = it.color; b.lines.forEach((l, n) => g.fillText(l, cx, ly(n)));
      if (showSel && i === S.cvSel) { g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = '#ff7a2f'; g.strokeRect(b.x0, b.y0, b.w, b.h); }
      g.restore();
    });
  }
  function cvPanel() { // keep the editor controls in step with the selected text
    const it = S.coverTexts[S.cvSel], src = it || S.cvStyle;
    $('#rsCvEdit').hidden = !it; $('#rsCvNew').hidden = !it;
    if ($('#rsCvText').value !== (it ? it.text : '')) $('#rsCvText').value = it ? it.text : '';
    $$('.cv-cd').forEach(box => { const k = box.dataset.k; box.querySelectorAll('span').forEach(x => x.classList.toggle('on', x.dataset.c === src[k])); box.querySelector('input').value = src[k]; });
    $$('[data-cv]').forEach(i => { const k = i.dataset.cv; i.value = src[k]; $('[data-cvo="' + k + '"]').textContent = src[k] + (k === 'size' ? '%' : ''); });
    $('#rsCvBg').value = src.bg; $('#rsCvFont').value = fontOf(src.font) ? src.font : 'def';
  }
  function cvSelect(i) { // texts left empty are dropped when the selection moves away
    const next = S.coverTexts[i];
    S.coverTexts = S.coverTexts.filter(t => t === next || t.text.trim()); S.cvSel = next ? S.coverTexts.indexOf(next) : -1; cvPanel(); drawPrev();
  }
  const cvApply = (k, val) => { const it = S.coverTexts[S.cvSel]; if (!it) return; it[k] = val; S.cvStyle[k] = val; cvPanel(); drawPrev(); dirty(); };
  const coverOnScreen = () => !!S.cover && pv.paused && !$('.rs-panel[data-t="thumb"]').hidden;
  $('#rsCvText').addEventListener('input', e => {
    const val = e.target.value; let it = S.coverTexts[S.cvSel];
    if (!it) { if (!val.trim()) return; const y = [0.8, 0.2, 0.5][S.coverTexts.length % 3]; it = { ...S.cvStyle, text: val, x: 0.5, y }; S.coverTexts.push(it); S.cvSel = S.coverTexts.length - 1; }
    it.text = val; pv.pause(); cvPanel(); drawPrev(); dirty(); loadFont(it.font).then(drawPrev);
  });
  $('#rsCvNew').addEventListener('click', () => { cvSelect(-1); $('#rsCvText').focus(); });
  $('#rsCvDel').addEventListener('click', () => { if (S.coverTexts[S.cvSel]) { S.coverTexts.splice(S.cvSel, 1); S.cvSel = -1; cvPanel(); drawPrev(); dirty(); } });
  $$('.cv-cd').forEach(box => {
    box.querySelectorAll('span').forEach(x => click(x, () => cvApply(box.dataset.k, x.dataset.c)));
    box.querySelector('input').addEventListener('input', e => cvApply(box.dataset.k, e.target.value));
  });
  $$('[data-cv]').forEach(i => i.addEventListener('input', () => cvApply(i.dataset.cv, +i.value)));
  $('#rsCvBg').addEventListener('change', e => cvApply('bg', e.target.value));
  $('#rsCvFont').addEventListener('change', async e => { const id = e.target.value; cvApply('font', id); await loadFont(id); drawPrev(); });
  function drawCover(g, W, H, showSel) {
    const im = S.cover, iw = im.naturalWidth, ih = im.naturalHeight;
    const put = k => g.drawImage(im, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    g.save(); g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (S.coverFit === 'fit') { g.filter = `blur(${Math.round(W / 40)}px) brightness(.65)`; put(Math.max(W / iw, H / ih)); g.filter = 'none'; put(Math.min(W / iw, H / ih)); }
    else put(Math.max(W / iw, H / ih));
    g.restore();
    drawCoverTexts(g, W, H, showSel);
  }
  const coverCanvas = L => { const [W, H] = dims(L), c = document.createElement('canvas'); c.width = W; c.height = H; drawCover(c.getContext('2d'), W, H); return c; };
  function clearCover() { S.cover = null; S.coverTexts = []; S.cvSel = -1; cvPanel(); ST.coverBlob = null; $('#rsCover').value = ''; $('#rsCoverBox').hidden = true; }
  function setCover(blob) {
    return new Promise(done => {
      const u = URL.createObjectURL(blob), img = new Image();
      img.onload = () => { URL.revokeObjectURL(u); S.cover = img; ST.coverBlob = blob; $('#rsCoverBox').hidden = false; drawPrev(); done(true); };
      img.onerror = () => { URL.revokeObjectURL(u); $('#rsCover').value = ''; log('✗ ဒီပုံကို ဖွင့်မရပါ — JPG / PNG / WEBP ပုံ ရွေးပါ'); done(false); };
      img.src = u;
    });
  }
  const dirty = () => { if (window.History2) window.History2.recapDirty(); };
  $('#rsCover').addEventListener('change', async e => { const f = e.target.files[0]; if (f && await setCover(f)) { log('✓ Thumbnail ထည့်ပြီး — Start render နှိပ်ရင် ဗီဒီယိုထဲ ပါသွားမယ်'); dirty(); } });
  $('#rsCoverDel').addEventListener('click', () => { clearCover(); drawPrev(); dirty(); });
  $('#rsCoverDl').addEventListener('click', () => { if (S.cover) coverCanvas({ 480: 854, 720: 1280, 1080: 1920, 1440: 2560, 2160: 3840 }[S.size]).toBlob(b => { if (b) saveBlob(b, 'thumbnail.jpg'); else log('✗ Thumbnail ဖိုင် မထုတ်နိုင်ပါ'); }, 'image/jpeg', 0.92); });

  // ---- live preview (drag overlays with a finger / mouse) ----
  const pv = document.createElement('video'); pv.playsInline = true; pv.muted = true; pv.preload = 'auto';
  const pc = $('#rsPrev'), pg = pc.getContext('2d'); let praf = 0, seeking = false, drag = null;
  const subTabOpen = () => !$('.rs-panel[data-t="sub"]').hidden;
  function drawSubGuides() {
    const b = pc._subBox, moving = !!(drag && drag.sub); if (!b || !(moving || (subTabOpen() && pv.paused))) return;
    pg.save(); pg.lineWidth = 2; pg.strokeStyle = '#ff7a2f'; pg.setLineDash([8, 6]); pg.strokeRect(b.x0 + 1, b.y0, b.x1 - b.x0 - 2, b.y1 - b.y0);
    if (moving && S.subX === 50) { pg.strokeStyle = '#22d3ee'; pg.beginPath(); pg.moveTo(pc.width / 2, 0); pg.lineTo(pc.width / 2, pc.height); pg.stroke(); }
    pg.restore();
  }
  // set a position through its slider, so the number, the saved style and the preview all follow
  const setSubPos = (k, val) => { const i = $('input[data-k="' + k + '"]'); i.value = Math.round(val); i.dispatchEvent(new Event('input')); };
  function grabSubtitle(e, px, py) {
    const b = pc._subBox; if (!b) return false;
    const pad = 12 * pc.width / (shownW() || pc.width); // easier to catch with a finger
    if (px < b.x0 - pad || px > b.x1 + pad || py < b.y0 - pad || py > b.y1 + pad) return false;
    drag = { sub: true, dx: px - b.cx, dy: py - b.base }; select(-1); pc.setPointerCapture(e.pointerId); drawPrev(); return true;
  }
  function drawPrev() {
    if (!pv.videoWidth || $('#rsPage').hidden) return;
    const [W, H] = dims(640); if (pc.width !== W || pc.height !== H) { pc.width = W; pc.height = H; }
    const t = s2e(pv.currentTime), k = S.sub === '1' ? ST.plan.findIndex(x => t >= x.va && t < x.vb) : -1;
    const to = ST.keep ? srcToOut(t) : t; // output time of this video frame (= t unless Smart Speed Recap sped parts up)
    const smp = S.sub === '1' && pv.paused && !$('.rs-panel[data-t="sub"]').hidden ? 'စာတန်းထိုး နမူနာ စာသား' : '';
    const byTime = noVo() || ST.keep, cuV = S.sub === '1' && byTime ? ST.cues.find(q => to >= q.a && to < q.b) : null;
    // Karaoke: how far (0..1) the subtitle on screen has been spoken (editor playhead / output time / video clip position)
    const kc = X.on ? ST.cues.find(q => X.t >= q.a && X.t < q.b) : null, pl = ST.plan[k], kp = X.on ? (kc ? (X.t - kc.a) / Math.max(kc.b - kc.a, 1e-6) : 0.5) : byTime ? (cuV ? (to - cuV.a) / Math.max(cuV.b - cuV.a, 1e-6) : 0.5) : pl ? (t - pl.va) / Math.max(pl.vb - pl.va, 1e-6) : 0.5;
    if (coverOnScreen()) drawCover(pg, W, H, true); else paint(pg, W, H, pv, { mirror: mirrorAt(Math.max(X.on ? X.pi : k, 0)), text: X.on ? xText() || ($('.rs-panel[data-t="sub"]').offsetParent ? smp : '') : byTime ? (cuV ? cuV.text : smp) : k >= 0 && ST.cues[k] ? ST.cues[k].text : smp, sel: !X.playing, t: to, p: kp });
    if (!coverOnScreen()) drawSubGuides();
    const d = edDur() || pv.duration || 1; if (!seeking) $('#rsSeek').value = Math.round(t / d * 1000); $('#rsT').textContent = fmtT(t) + ' / ' + fmtT(d);
  }
  const ploop = () => { if (!pv.paused && !gapFix(pv)) pv.pause(); drawPrev(); praf = pv.paused ? 0 : requestAnimationFrame(ploop); };
  const ico = n => { $('#rsPP').innerHTML = '<i class="fa-solid fa-' + n + '"></i>'; };
  pv.addEventListener('loadeddata', () => { pv.currentTime = e2s(Math.min(1, (edDur() || pv.duration || 1) / 10)); });
  pv.addEventListener('seeked', () => { seeking = false; drawPrev(); });
  pv.addEventListener('play', () => { ico('pause'); if (!praf) ploop(); }); pv.addEventListener('pause', () => ico('play'));
  pv.addEventListener('play', () => { const o = $('#rsOut video'); if (o && !o.paused) o.pause(); }); // Output player ကို တစ်ပြိုင်နက် မပြေးစေဘူး
  $('#rsPP').addEventListener('click', () => { if (!pv.videoWidth) return log('⚠ ဗီဒီယို အရင်ရွေးပါ'); pv.paused ? pv.play() : pv.pause(); });
  // the animated frame keeps moving while the preview is paused (about 10 pictures a second; not while a render is running)
  setInterval(() => {
    try {
      if (S.la !== '1' && LA.prev && !LA.prev.paused) LA.prev.pause();
      if (S.fbV === 'none') { for (const k in fbvPrev) if (!fbvPrev[k].paused) fbvPrev[k].pause(); return; }
      if (!pv.paused || pv.seeking || document.hidden || $('#rsPage').hidden || !$('#rsStopR').disabled) return;
      drawPrev();
    } catch (err) { /* next tick */ }
  }, 100);
  // ---- Music preview: the chosen background music plays (looped, at the Music volume) while the Step 5 preview or the SRT Edit player is playing ----
  // It starts at the same place of the music as the render would use (output time, looped), follows the Music volume slider live and stops with the player.
  const mus = { a: null, url: '', file: null, was: false };
  function musSync() {
    try {
      const inp = $('#rsMusic'), f = inp && inp.files[0], sec5 = $('#rsPage section[data-p="5"]');
      const want = !!f && !!sec5 && !sec5.hidden && !$('#rsPage').hidden && !document.hidden && $('#rsStopR').disabled && (X.on ? X.playing : !pv.paused);
      if (!want) { if (mus.a && !mus.a.paused) mus.a.pause(); mus.was = false; return; }
      if (!mus.a) { mus.a = new Audio(); mus.a.loop = true; mus.a.preload = 'auto'; }
      if (mus.file !== f) { if (mus.url) URL.revokeObjectURL(mus.url); mus.url = URL.createObjectURL(f); mus.file = f; mus.a.src = mus.url; mus.was = false; }
      mus.a.volume = clamp(+S.musicVol || 0, 0, 1);
      if (!mus.was) { const d = mus.a.duration, ot = Math.max(X.on ? X.t : s2e(pv.currentTime), 0); if (isFinite(d) && d > 0) { try { mus.a.currentTime = ot % d; } catch (e) { /* not ready yet */ } } }
      if (mus.a.paused) mus.a.play().catch(() => {});
      mus.was = true;
    } catch (err) { /* next tick */ }
  }
  setInterval(musSync, 150);
  $('#rsSeek').addEventListener('input', () => { seeking = true; pv.currentTime = e2s($('#rsSeek').value / 1000 * (edDur() || pv.duration || 0)); });
  // <rsfs>
  // Full-screen preview (like the reference app): a landscape view that is turned by CSS, so the phone does NOT have to be rotated.
  // The round "rotate" button flips it between turning left and turning right. In a landscape window (or on desktop) it fills the window as is.
  // Works from both the Render page (#rsFS) and the SRT Edit play row (#xFS). The player is moved to <body> while it is open.
  {
    const css = document.createElement('style');
    css.textContent = '#rsFs{position:fixed;left:0;top:0;z-index:2147483000;background:#000;overflow:hidden;color:#fff;font-family:inherit}' +
      '#rsFs .rs-prev{position:absolute;inset:0;margin:0;padding:0;background:#000}' +
      '#rsFs .rs-prev canvas{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;object-fit:contain;border-radius:0;background:#000;display:block;touch-action:none}' +
      '#rsFs .rs-prev canvas{height:calc(100% - 70px)}#rsFs .rs-pc,#rsFs.xmode .x-bar{padding:8px 18px 10px}' + // the buttons never cover the picture, so Blur / text near the bottom can be dragged
      '#rsFs .rs-pc,#rsFs.xmode .x-bar{position:absolute;left:0;right:0;bottom:0;margin:0;padding:36px 18px 16px;display:flex;align-items:center;gap:12px;background:linear-gradient(to top,rgba(0,0,0,.82),rgba(0,0,0,0))}' +
      '#rsFs.xmode .rs-pc,#rsFs:not(.xmode) .x-bar{display:none!important}' +
      '#rsFs .rs-pc input[type=range]{flex:1;min-width:0;width:auto;margin:0}' +
      '#rsFs .rs-pc span,#rsFs .x-bar b{color:#fff;font-size:13px;white-space:nowrap}' +
      '#rsFs #xZo,#rsFs #xZi{display:none}' +
      '#rsFs .rs-ic,#rsFs .x-ic.g{display:grid;place-items:center;width:46px;height:46px;min-height:46px;padding:0;border-radius:50%;border:1.5px solid #ff8a4c;background:rgba(0,0,0,.5);color:#ff8a4c;font-size:16px;flex:none;cursor:pointer}' +
      '#rsFs #xPlay{width:46px;height:46px}' +
      '.rsfs-only{display:none!important}#rsFs .rsfs-only{display:grid!important}';
    document.head.appendChild(css);
    const prev = pc.parentElement;
    let ph = null, isOpen = false, pushed = false, portDir = 1, landFlip = false, tallTurn = false;
    const setIcons = cls => document.querySelectorAll('#rsFS i, #xFS i').forEach(i => { i.className = 'fa-solid ' + cls; });
    const layout = () => {
      if (!fsBox) return; const w = window.innerWidth, h = window.innerHeight, st = fsBox.style; st.transformOrigin = '0 0';
      if (w > h) { st.width = w + 'px'; st.height = h + 'px'; st.transform = landFlip ? `translate(${w}px,${h}px) rotate(180deg)` : 'none'; }
      else if (pc.height >= pc.width && !tallTurn) { st.width = w + 'px'; st.height = h + 'px'; st.transform = 'none'; } // 9:16 / 1:1 stays upright
      else { st.width = h + 'px'; st.height = w + 'px'; st.transform = portDir === 1 ? `translateX(${w}px) rotate(90deg)` : `translateY(${h}px) rotate(-90deg)`; }
    };
    const openFs = () => {
      if (isOpen) return; if (!pv.videoWidth) return log('⚠ ဗီဒီယို အရင်ရွေးပါ');
      isOpen = true; ph = document.createComment('rsfs'); prev.replaceWith(ph);
      fsBox = document.createElement('div'); fsBox.id = 'rsFs'; fsBox.classList.toggle('xmode', !!X.on); fsBox.appendChild(prev); document.body.appendChild(fsBox);
      setIcons('fa-compress'); layout();
      try { history.pushState({ rsfs: 1 }, ''); pushed = true; } catch (e) { pushed = false; }
      drawPrev();
    };
    const closeFs = fromPop => {
      if (!isOpen) return; isOpen = false;
      if (ph && ph.parentNode) ph.parentNode.replaceChild(prev, ph); ph = null;
      if (fsBox) fsBox.remove(); fsBox = null;
      setIcons('fa-expand');
      if (pushed && !fromPop) { pushed = false; try { history.back(); } catch (e) { /* ignore */ } } else pushed = false;
      drawPrev();
    };
    document.addEventListener('click', e => {
      const t = e.target; if (!t || !t.closest) return;
      if (t.closest('#rsFS, #xFS')) return isOpen ? closeFs() : openFs();
      if (t.closest('#rsFsRot, #xFsRot')) { if (window.innerWidth > window.innerHeight) landFlip = !landFlip; else if (pc.height >= pc.width) tallTurn = !tallTurn; else portDir = -portDir; return layout(); }
      if (isOpen && fsBox && fsBox.contains(t) && !t.closest('.rs-pc, .x-bar')) { if (t === pc && pc.fsGrabbed) { pc.fsGrabbed = false; return; } const b = $(X.on ? '#xPlay' : '#rsPP'); if (b) b.click(); } // tap the picture = play / pause
    });
    window.addEventListener('resize', layout); window.addEventListener('orientationchange', () => setTimeout(layout, 200));
    window.addEventListener('popstate', () => { if (isOpen) { pushed = false; closeFs(true); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen) closeFs(); });
  }
  // </rsfs>
  const itemBlurUi = it => { // Blur box: its own 4 sliders replace the plain Opacity slider
    const on = it.type === 'blur'; $('#rsItBlur').hidden = !on; $('#rsItOpWrap').hidden = on; if (!on) return;
    const v = itemBlur(it); BLUR_ROWS.forEach(([k]) => { const n = Math.round(v[k.toLowerCase()]); $('#rsBlur' + k).value = n; $('#rsBlur' + k + 'V').textContent = n + '%'; });
  };
  const select = i => { S.sel = i; const it = S.items[i]; $('#rsSelBox').hidden = !it; if (it) { $('#rsSelName').textContent = it.type === 'text' ? (it.run ? 'ပြေးစာ ▶ ' : '') + '“' + it.text + '”' : it.type === 'img' ? 'Photo' : 'Blur box'; $('#rsItSize').value = it.size; $('#rsItOp').value = it.op; $('#rsItOp').disabled = false; itemBlurUi(it); if (it.type === 'text') { txtFontSel.value = it.font || 'def'; $('#rsAnim').value = it.anim || 'none'; $('#rsFx').value = it.fx || 'none'; $('#rsAnimLoop').value = String(it.animLoop == null ? 4 : it.animLoop); tkSync(it); } if (it.type === 'img') $('#rsShape').value = it.shape || 'rect'; } drawPrev(); };
  const fsFit = () => Math.min(pc.offsetWidth / pc.width, pc.offsetHeight / pc.height); // full screen: screen px per canvas px
  const shownW = () => pc.closest('#rsFs') ? pc.width * fsFit() : pc.getBoundingClientRect().width;
  const pos = e => {
    if (pc.closest('#rsFs')) { const k = fsFit(); return [(e.offsetX - (pc.offsetWidth - pc.width * k) / 2) / k, (e.offsetY - (pc.offsetHeight - pc.height * k) / 2) / k]; }
    const r = pc.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * pc.width, (e.clientY - r.top) / r.height * pc.height];
  };
  pc.addEventListener('pointerdown', e => {
    if (coverOnScreen()) { // drag the thumbnail texts
      const [px, py] = pos(e);
      for (let i = S.coverTexts.length - 1; i >= 0; i--) {
        const it = S.coverTexts[i]; if (!it.text.trim()) continue; const b = cvLayout(pg, it, pc.width, pc.height);
        if (px >= b.x0 && px <= b.x0 + b.w && py >= b.y0 && py <= b.y0 + b.h) { drag = { cover: it, dx: px - it.x * pc.width, dy: py - it.y * pc.height }; pc.setPointerCapture(e.pointerId); cvSelect(i); return; }
      }
      return cvSelect(-1);
    }
    const [px, py] = pos(e), overlayFirst = !$('.rs-panel[data-t="overlay"]').hidden;
    { // selected Blur box: grab one of its 4 corner handles to resize it freely (opposite corner stays fixed)
      const sIt = S.sel >= 0 ? S.items[S.sel] : null;
      if (sIt && sIt.type === 'blur') {
        const cs = blurCorners(bounds(sIt, pc.width, pc.height, pg)), rr = Math.max(blurHandleR(pc.width, pc.height) * 2.2, 22 * pc.width / (shownW() || pc.width));
        let hit = -1, best = 1e9; cs.forEach((c, k) => { const d = Math.hypot(px - c[0], py - c[1]); if (d <= rr && d < best) { best = d; hit = k; } });
        if (hit >= 0) { const oc = cs[3 - hit]; drag = { rs: true, ax: oc[0], ay: oc[1] }; pc.setPointerCapture(e.pointerId); return; }
      }
    }
    if (!overlayFirst && grabSubtitle(e, px, py)) return;
    for (let i = S.items.length - 1; i >= 0; i--) { const b = bounds(S.items[i], pc.width, pc.height, pg);
      if (px >= b.x0 && px <= b.x1 && py >= b.y0 && py <= b.y1) { select(i); drag = { dx: px - S.items[i].x * pc.width, dy: py - S.items[i].y * pc.height }; pc.setPointerCapture(e.pointerId); return; } }
    if (overlayFirst && grabSubtitle(e, px, py)) return;
    select(-1);
  });
  pc.addEventListener('pointermove', e => { if (drag && drag.sub) { const [mx, my] = pos(e), x = (mx - drag.dx) / pc.width * 100; setSubPos('subY', (my - drag.dy) / pc.height * 100); setSubPos('subX', Math.abs(x - 50) < 3 ? 50 : x); return; } if (drag && drag.cover) { const [mx, my] = pos(e); drag.cover.x = clamp((mx - drag.dx) / pc.width, 0, 1); drag.cover.y = clamp((my - drag.dy) / pc.height, 0, 1); return drawPrev(); } if (drag && drag.rs) { const it = S.items[S.sel]; if (!it) return; const [mx, my] = pos(e), W = pc.width, H = pc.height, nx = clamp(mx, 0, W), ny = clamp(my, 0, H), minW = W * 0.05, minH = H * 0.03; let x0, x1, y0, y1; if (nx >= drag.ax) { x0 = drag.ax; x1 = Math.max(nx, drag.ax + minW); } else { x1 = drag.ax; x0 = Math.min(nx, drag.ax - minW); } if (ny >= drag.ay) { y0 = drag.ay; y1 = Math.max(ny, drag.ay + minH); } else { y1 = drag.ay; y0 = Math.min(ny, drag.ay - minH); } it.x = (x0 + x1) / 2 / W; it.y = (y0 + y1) / 2 / H; it.bw = (x1 - x0) / (W * it.size); it.bh = (y1 - y0) / (H * it.size); return drawPrev(); } if (!drag || S.sel < 0) return; const [px, py] = pos(e), it = S.items[S.sel]; it.x = clamp((px - drag.dx) / pc.width, 0, 1); it.y = clamp((py - drag.dy) / pc.height, 0, 1); drawPrev(); });
  ['pointerup', 'pointercancel'].forEach(n => pc.addEventListener(n, () => { if (drag && drag.cover) dirty(); const wasSub = drag && drag.sub; drag = null; if (wasSub) drawPrev(); }));

  pc.addEventListener('pointerdown', () => { pc.fsGrabbed = !!drag; }); // full screen: a tap that grabbed something must not play / pause

  // ---- settings tabs / tiles / sliders ----
  const subBgUi = () => { $('#rsSubBgOpt').hidden = S.subBg === 'none' || S.subBg === 'blur'; $('#rsSubBlurOpt').hidden = S.subBg !== 'blur'; };
  $$('.rs-tab').forEach(t => click(t, () => { $$('.rs-tab').forEach(x => x.classList.toggle('on', x === t)); $$('.rs-panel').forEach(p => { p.hidden = p.dataset.t !== t.dataset.t; }); drawPrev(); }));
  $('.rs-tab').classList.add('on');
  $$('.rs-tiles').forEach(box => { const k = box.dataset.k, paintOn = () => box.querySelectorAll('.rs-tile').forEach(x => x.classList.toggle('on', x.dataset.v === S[k]));
    box._paint = paintOn; box.querySelectorAll('.rs-tile').forEach(x => click(x, () => { S[k] = x.dataset.v; paintOn(); if (k === 'subBg') { subBgUi(); saveStyle(); } if (k === 'subKaraoke') { $('#rsKaraokeOpt').hidden = S.subKaraoke !== '1'; saveStyle(); } drawPrev(); if (k === 'quality') { safeLsSet('neoyangon_recap_quality', S.quality); const cq = $('#rsQualCustom'); if (cq) cq.value = ''; } if (k === 'fastBoost') { safeLsSet('neoyangon_recap_fastboost', S.fastBoost); const cb = $('#rsBoostCustom'); if (cb) cb.value = ''; showFpsInfo(); } if (k === 'fastFps') { safeLsSet('neoyangon_recap_fastfps', S.fastFps); const cu = $('#rsFpsCustom'); if (cu) cu.value = ''; showFpsInfo(); } if (k === 'fastSr') safeLsSet('neoyangon_recap_fastsr', S.fastSr); if (k === 'quality' || k === 'size' || k === 'ratio') showQEst(); })); paintOn(); });
  { // QUALITY: your own video bitrate (Mbps) in the box; an empty box = Balanced
    const cq = $('#rsQualCustom'), qb = $('.rs-tiles[data-k="quality"]'), isCustom = v => /^c:/.test(v);
    if (cq) {
      if (isCustom(S.quality)) cq.value = S.quality.slice(2);
      cq.addEventListener('input', () => {
        const raw = cq.value.trim(), n = Math.round(parseFloat(raw) * 10) / 10;
        if (raw === '') S.quality = 'balanced'; else if (n >= 0.3 && n <= 30) S.quality = 'c:' + n; else return; // still typing: keep the last good value
        safeLsSet('neoyangon_recap_quality', S.quality); if (qb && qb._paint) qb._paint(); showQEst();
      });
      cq.addEventListener('change', () => { cq.value = isCustom(S.quality) ? S.quality.slice(2) : ''; });
    }
  }
  { // Fast render SPEED: your own number in the box (1 - 16, the browser's limit for playbackRate); an empty box keeps the chosen tile
    const cb = $('#rsBoostCustom'), bb = $('.rs-tiles[data-k="fastBoost"]'), presets = ['2', '3', '4', '6', '8', '10'], isCustom = v => !presets.includes(v);
    if (cb) {
      if (isCustom(S.fastBoost)) cb.value = S.fastBoost;
      cb.addEventListener('input', () => {
        const raw = cb.value.trim(), n = Math.round(+raw * 2) / 2; // steps of 0.5
        if (raw === '') { S.fastBoost = '3'; } else if (n >= 1 && n <= 16) S.fastBoost = String(n); else return; // still typing: keep the last good value
        safeLsSet('neoyangon_recap_fastboost', S.fastBoost); if (bb && bb._paint) bb._paint(); showFpsInfo();
      });
      cb.addEventListener('change', () => { cb.value = isCustom(S.fastBoost) ? S.fastBoost : (presets.includes(S.fastBoost) && cb.value.trim() !== '' ? S.fastBoost : ''); });
    }
  }
  { // Fast render FPS: your own number in the box (5 - 120); an empty box = Auto
    const cu = $('#rsFpsCustom'), fb = $('.rs-tiles[data-k="fastFps"]'), presets = ['auto', '24', '25', '30', '50', '60'], isCustom = v => !presets.includes(v);
    if (cu) {
      if (isCustom(S.fastFps)) cu.value = S.fastFps;
      cu.addEventListener('input', () => {
        const raw = cu.value.trim(), n = Math.round(+raw);
        if (raw === '') S.fastFps = 'auto'; else if (n >= 5 && n <= 120) S.fastFps = String(n); else return; // still typing (for example the "2" of "20"): keep the last good value
        safeLsSet('neoyangon_recap_fastfps', S.fastFps); if (fb && fb._paint) fb._paint(); showFpsInfo();
      });
      cu.addEventListener('change', () => { cu.value = (S.fastFps === 'auto') ? '' : S.fastFps; }); // a number outside 5-120 goes back to the value that is really used
    }
  }
  showQEst();
  // ---- Frame border + Fair Use: show/hide sub options, remember on this phone ----
  const FX_KEYS = ['fb', 'fbColor', 'fbW', 'fbGap', 'fbV', 'fbVOp', 'fu', 'fuMir', 'fuZoom', 'fuSmart', 'fuN', 'fuInt', 'fuDur', 'fuPow', 'fuSub', 'fuSubStyle', 'fuSubAt', 'fuSubStay', 'fuSubEvery', 'fuSubSize', 'fuSubX', 'fuSubY', 'fz', 'fzEvery', 'fzDur', 'fzPow', 'fzGr', 'fzBf', 'fzBfLen', 'fzBfPow', 'fillOp', 'fillBlur', 'fillBg'], FX_KEY = 'neoyangon_recap_fx';
  let fxBoot = true;
  const fuUI = () => {
    const on = S.fu === '1', z = on && S.fuZoom === '1', sm = z && S.fuSmart === '1';
    $('#rsFuBox').hidden = !on; $('#rsFuZ').hidden = !z; $('#rsFuN').hidden = !sm; $('#rsFuDurW').hidden = sm; $('#rsFuSubBox').hidden = S.fuSub !== '1'; $('#rsFzBox').hidden = S.fz !== '1'; $('#rsFzBfBox').hidden = S.fz !== '1' || S.fzBf !== '1';
    $('#rsFuInfo').textContent = 'Smart: ' + S.fuN + ' step × 2s = ' + S.fuN * 2 + 's (Duration အလိုအလျောက်)';
    drawPrev();
  };
  const saveFx = () => { if (!fxBoot) safeLsSet(FX_KEY, JSON.stringify(Object.fromEntries(FX_KEYS.map(k => [k, S[k]])))); };
  $$('.rs-panel[data-t="frame"], .rs-panel[data-t="fairuse"], .rs-panel[data-t="fill"]').forEach(p => ['click', 'input', 'keydown'].forEach(ev => p.addEventListener(ev, () => setTimeout(() => { fuUI(); saveFx(); }, 0))));
  $$('input[data-k]').forEach(i => { const k = i.dataset.k, lab = $('[data-o="' + k + '"]'), show = () => { if (lab) lab.textContent = i.value + i.dataset.u; };
    i.addEventListener('input', () => { S[k] = +i.value; show(); drawPrev(); }); show(); });
  $$('select[data-k]').forEach(s => s.addEventListener('change', () => { S[s.dataset.k] = s.value; drawPrev(); }));
  // ---- Step 4: "keep the original video length" switch + its settings (remembered on this phone) ----
  const KEEP_KEY = 'neoyangon_recap_keep', KEEP_KEYS = ['keepLen', 'kMode', 'kBg', 'kPad', 'kMax', 'smart', 'smSpd', 'smMin'], KEEP_NOTE = $('#rsRNote').textContent;
  const keepSave = () => safeLsSet(KEEP_KEY, JSON.stringify(Object.fromEntries(KEEP_KEYS.map(k => [k, S[k]]))));
  function keepPaint() {
    const on = S.keepLen === '1', kept = !!(ST.mixed && ST.keep), D = ST.subs.length ? (edDur() || ST.dur || 0) : 0, out = [];
    $('#rsKeepOn').checked = on; $('#rsKeepBox').hidden = !on;
    $('#rsKeepModeNote').textContent = S.kMode === 'cut' ? 'Stereo ဗီဒီယိုမှာ အလယ်က အသံကို ဖယ်ပြီး ဘေးက တေးသံ/Effect ကို ချန်ကြည့်ပါတယ်။ စကားသံ အနည်းငယ် ကျန်နိုင်ပြီး Mono ဗီဒီယိုမှာတော့ bass ပဲ ကျန်ပါမယ်။' : 'စကားပြောနေတဲ့ အချိန်အတွင်း မူရင်းအသံ တစ်ခုလုံး (အဲဒီအချိန်က နောက်ခံတေးသံ အပါအဝင်) ပိတ်ပါမယ်။';
    if (ST.mixed && !!ST.keep !== on) out.push('⚠ အခုရှိတဲ့ အသံက ' + (ST.keep ? 'ON' : 'OFF') + ' mode နဲ့ ထုတ်ထားတာပါ — Step 4 မှာ Regenerate နှိပ်မှ ' + (on ? 'ON' : 'OFF') + ' ဖြစ်ပါမယ်');
    else if (kept && ST.keepInfo) out.push('✓ အသံ ' + fmtT(ST.mixed.duration) + ' = video အရှည် · အမြန်ညှိ ' + ST.keepInfo.sped + '/' + ST.keepInfo.lines + ' အပိုင်း (အမြင့်ဆုံး ' + ST.keepInfo.top.toFixed(2) + 'x) · အများဆုံး နောက်ကျ ' + ST.keepInfo.lag.toFixed(1) + 's');
    if (on && D > 0) { const sp = speechNow(D).reduce((n, x) => n + x[1] - x[0], 0); out.push('စကားပြောချိန် ' + fmtT(sp) + ' (' + Math.round(sp / D * 100) + '%) မှာ မူရင်းအသံ ဖယ်မယ် · ကျန် ' + fmtT(Math.max(0, D - sp)) + ' မှာ နောက်ခံအသံ ထားမယ်'); }
    if (on) out.push('ဒီ mode မှာ Step 5 ရဲ့ “မူရင်းအသံ” / Master အစား အပေါ်က နောက်ခံအသံ ပမာဏကို သုံးပါတယ် (clip volume က ဆက်သက်ရောက်ပါတယ်)။');
    $('#rsKeepSt').textContent = out.join('\n');
    $('#rsRNote').textContent = kept ? 'ဗီဒီယိုက မူရင်းအရှည် (' + fmtT(ST.mixed.duration) + ') အတိုင်း ထွက်ပါမယ်။ စကားပြောချိန်မှာ မူရင်းအသံ ဖယ်ပြီး ကျန်ချိန်မှာ နောက်ခံအသံ ထားပါမယ်။ Render ပြီးတဲ့အထိ ဒီစာမျက်နှာကို ဖွင့်ထားပါ။' : (SUBS() ? SUBS_NOTE : KEEP_NOTE);
    { // Smart Speed Recap status
      const smOn = on && S.smart === '1', ki = kept && ST.keepInfo && ST.keepInfo.smart;
      $('#rsSmartOn').checked = S.smart === '1'; $('#rsSmartBox').hidden = S.smart !== '1';
      if (smOn) {
        const SM = D > 0 ? smartMap(D) : null, st = [$('#rsKeepSt').textContent];
        if (SM) st.push('⚡ စကားမပြောတဲ့ ' + SM.fastN + ' နေရာ (' + fmtT(SM.fastSec) + ') ကို ' + SM.spd + 'x နဲ့ ကြည့်မယ် · video ' + fmtT(D) + ' → ' + fmtT(SM.total));
        else if (D > 0) st.push('ℹ အမြန်ကြည့်စရာ စကားမပြောတဲ့အပိုင်း မတွေ့ပါ (သို့) “ဒီအရှည်ထက် ကြာမှ မြန်မယ်” တန်ဖိုး များနေပါတယ် — မူရင်းအရှည်အတိုင်း ထွက်ပါမယ်');
        $('#rsKeepSt').textContent = st.filter(Boolean).join('\n');
      }
      if (kept && ki) {
        $('#rsKeepSt').textContent = $('#rsKeepSt').textContent.replace(/= video [^·]*/, '= Smart Speed ထွက်အရှည် ');
        $('#rsRNote').textContent = 'Smart Speed Recap — video ' + fmtT(ki.from) + ' → ' + fmtT(ST.mixed.duration) + ' (စကားမပြောတဲ့အပိုင်း ' + ki.spd + 'x · စကားပြောတဲ့အပိုင်း 1x)။ စကားပြောချိန်မှာ မူရင်းအသံ ဖယ်ပြီး မြန်မာ Recap အသံ ထည့်ပါမယ်။ Render ပြီးတဲ့အထိ ဒီစာမျက်နှာကို ဖွင့်ထားပါ။';
      }
    }
  }
  {
    let saved = {}; try { saved = JSON.parse(safeLsGet(KEEP_KEY) || '{}') || {}; } catch (e) { /* defaults */ }
    if (saved.keepLen === '1' || saved.keepLen === '0') S.keepLen = saved.keepLen;
    if (saved.kMode === 'mute' || saved.kMode === 'cut') S.kMode = saved.kMode;
    $('.rs-tiles[data-k="kMode"]')._paint();
    ['kBg', 'kPad'].forEach(k => { const i = $('input[data-k="' + k + '"]'); if (Number.isFinite(saved[k])) i.value = saved[k]; i.dispatchEvent(new Event('input')); });
    const mx = $('select[data-k="kMax"]'); if (['1.3', '1.5', '1.75', '2'].includes(saved.kMax)) S.kMax = saved.kMax; mx.value = S.kMax;
    if (saved.smart === '1' || saved.smart === '0') S.smart = saved.smart;
    ['smSpd', 'smMin'].forEach(k => { const i = $('input[data-k="' + k + '"]'); if (Number.isFinite(saved[k])) i.value = saved[k]; i.dispatchEvent(new Event('input')); });
    // re-arranging replaces the subtitle cues, so ask first when they were hand-edited in SRT Edit
    const mayRearrange = () => { const r = voResults[finalIdx]; return !X.undo.length || !(ST.mixed && r && r.build) || confirm('SRT Edit မှာ ပြင်ထားတဲ့ စာတန်းအချိန်/စာတွေ ပြန်စီလိုက်ရင် ပျောက်ပါမယ်။ ဆက်လုပ်မလား?'); };
    $('#rsKeepOn').addEventListener('change', e => { if (!mayRearrange()) { e.target.checked = S.keepLen === '1'; return; } S.keepLen = e.target.checked ? '1' : '0'; keepSave(); keepPaint(); relayout(); });
    // Smart Speed Recap: switch + its two sliders (+ the padding slider, because it moves the speech edges) re-arrange the same clips, no new TTS calls
    $('#rsSmartOn').addEventListener('change', e => { if (!mayRearrange()) { e.target.checked = S.smart === '1'; return; } S.smart = e.target.checked ? '1' : '0'; keepSave(); keepPaint(); relayout(); });
    ['smSpd', 'smMin', 'kPad'].forEach(k => $('input[data-k="' + k + '"]').addEventListener('change', () => { if (S.smart !== '1' || !mayRearrange()) return; keepSave(); keepPaint(); relayout(); }));
    let lastMax = S.kMax;
    mx.addEventListener('change', () => { if (!mayRearrange()) { mx.value = S.kMax = lastMax; return; } lastMax = S.kMax; keepSave(); relayout(); });
    ['click', 'input', 'keydown'].forEach(ev => $('#rsKeepBox').addEventListener(ev, () => setTimeout(() => { keepSave(); keepPaint(); }, 0)));
    keepUI = keepPaint; keepUI();
  }
  $('#rsRotReset').addEventListener('click', () => { S.rot = '0'; $('.rs-tiles[data-k="rot"]')._paint(); const i = $('input[data-k="rotf"]'); i.value = 0; i.dispatchEvent(new Event('input')); drawPrev(); });
  $$('[data-reset]').forEach(b => b.addEventListener('click', () => b.dataset.reset.split(',').forEach(k => { const i = $('input[data-k="' + k + '"]'); i.value = k === 'zoom' ? 100 : 0; i.dispatchEvent(new Event('input')); })));
  (() => { // restore Frame border + Fair Use settings
    let saved = {}; try { saved = JSON.parse(safeLsGet(FX_KEY) || '{}') || {}; } catch (err) { /* ignore */ }
    ['fb', 'fu', 'fuMir', 'fuZoom', 'fuSmart', 'fuSub', 'fz', 'fzBf'].forEach(k => { if (saved[k] === '0' || saved[k] === '1') S[k] = saved[k]; $('.rs-tiles[data-k="' + k + '"]')._paint(); });
    if (saved.fbV === 'none' || FBV[saved.fbV]) S.fbV = saved.fbV; $('.rs-tiles[data-k="fbV"]')._paint();
    if (['yt', 'tt', 'fb'].includes(saved.fuSubStyle)) S.fuSubStyle = saved.fuSubStyle; $('.rs-tiles[data-k="fuSubStyle"]')._paint();
    if (['out', 'in', 'linear', 'qout', 'cout'].includes(saved.fzGr)) S.fzGr = saved.fzGr; $('.rs-tiles[data-k="fzGr"]')._paint();
    if (typeof saved.fbColor === 'string' && /^#[0-9a-f]{6}$/i.test(saved.fbColor)) S.fbColor = saved.fbColor; // the colour dots are painted by the .rs-cd block further down
    if (typeof saved.fillBg === 'string' && /^#[0-9a-f]{6}$/i.test(saved.fillBg)) S.fillBg = saved.fillBg;
    ['fbW', 'fbGap', 'fbVOp', 'fuN', 'fuInt', 'fuDur', 'fuPow', 'fuSubAt', 'fuSubStay', 'fuSubEvery', 'fuSubSize', 'fuSubX', 'fuSubY', 'fzEvery', 'fzDur', 'fzPow', 'fzBfLen', 'fzBfPow', 'fillOp', 'fillBlur'].forEach(k => { const i = $('input[data-k="' + k + '"]'); if (saved[k] !== undefined && Number.isFinite(+saved[k])) { i.value = saved[k]; i.dispatchEvent(new Event('input')); } });
    fxBoot = false; fuUI();
  })();
  // ---- FILL: Blur Opacity (Blur only) + My Photo (own picture from the phone as the background) ----
  const fillUI = () => { $('#rsFillBlur').hidden = S.fill !== 'blur'; $('#rsFillImg').hidden = S.fill !== 'image'; };
  ['click', 'keydown'].forEach(ev => $('.rs-panel[data-t="fill"]').addEventListener(ev, () => setTimeout(fillUI, 0)));
  $('#rsFillFile').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return; const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { if (S.fillUrl) URL.revokeObjectURL(S.fillUrl); S.fillUrl = url; S.fillImg = img; S.fill = 'image'; $('.rs-tiles[data-k="fill"]')._paint(); $('#rsFillHint').textContent = f.name; fillUI(); drawPrev(); };
    img.onerror = () => { URL.revokeObjectURL(url); $('#rsFillHint').textContent = 'ဒီပုံကို ဖတ်လို့မရပါ။ တခြားပုံ ရွေးကြည့်ပါ။'; };
    img.src = url;
  });
  fillUI();
  // ---- LOOK: Grain / Hue / Filter ----
  let lkTab = 'grain';
  const lkText = k => k === 'grain' ? String(S.grain) : (S.hue > 0 ? '+' : S.hue < 0 ? '−' : '') + Math.abs(S.hue) + '°';
  const lkSet = (k, val) => { const i = $('[data-lkr="' + k + '"]'); S[k] = clamp(Math.round(+val), +i.min, +i.max); i.value = S[k]; $('[data-num="' + k + '"]').textContent = lkText(k); drawPrev(); };
  const lkMark = () => $$('.lk-f').forEach(b => { const on = b.dataset.f === S.look; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  // thumbnails show the current frame of the user's own video with each filter applied
  function lkThumbs() {
    if (lkTab === 'hdr') { hdrThumb(); return; }
    if (lkTab !== 'filter') return;
    $$('.lk-f').forEach(b => {
      const c = b.querySelector('canvas'), g = c.getContext('2d'), W = c.width, H = c.height;
      g.filter = LOOKS[b.dataset.f] || 'none';
      if (pv.videoWidth && pv.readyState >= 2) { const k = Math.max(W / pv.videoWidth, H / pv.videoHeight), w = pv.videoWidth * k, h = pv.videoHeight * k; g.drawImage(pv, (W - w) / 2, (H - h) / 2, w, h); }
      else { const gr = g.createLinearGradient(0, 0, W, H); ['#1d4e89', '#7fb3d5', '#e8b98a', '#a4452f', '#26331f'].forEach((col, i) => gr.addColorStop(i / 4, col)); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      g.filter = 'none';
    });
  }
  $$('.lk-sg').forEach(b => b.addEventListener('click', () => {
    lkTab = b.dataset.lk; $$('.lk-sg').forEach(x => x.classList.toggle('on', x === b)); $$('.lk-view').forEach(v => { v.hidden = v.dataset.view !== lkTab; }); $('.lk').scrollTop = 0; lkThumbs();
  }));
  $$('[data-lkr]').forEach(i => { i.addEventListener('input', () => lkSet(i.dataset.lkr, i.value)); lkSet(i.dataset.lkr, 0); });
  $$('.lk-step').forEach(b => b.addEventListener('click', () => lkSet(b.dataset.for, S[b.dataset.for] + +b.dataset.step)));
  $$('.lk-f').forEach(b => b.addEventListener('click', () => { S.look = b.dataset.f; lkMark(); drawPrev(); }));
  $('.lk-reset').addEventListener('click', () => { if (lkTab === 'filter') { S.look = 'none'; lkMark(); drawPrev(); } else if (lkTab === 'hdr') hdrClear(); else lkSet(lkTab, 0); });
  click($('.rs-tab[data-t="look"]'), lkThumbs);
  pv.addEventListener('seeked', lkThumbs);
  lkMark();
  // ---- LOOK > HDR: read an HDR.xml. Two kinds are understood: (1) an Alight Motion project (.xml with <scene>): the effects of its adjustment layers are replayed in order,
  // (2) any other XML that carries brightness / contrast / saturation / exposure ... numbers. CSS filters cannot do a real per-pixel HDR tone-map, so a few settings are approximations. ----
  const HDR_MAP = {
    brightness: 'b', bright: 'b', luminance: 'b', luma: 'b', lightness: 'b',
    exposure: 'e', expo: 'e', ev: 'e', exposurebias: 'e', exposurecompensation: 'e',
    contrast: 'c', saturation: 's', saturate: 's', sat: 's', colorsaturation: 's', vibrance: 'v', vibrancy: 'v', vividness: 'v',
    hue: 'h', huerotate: 'h', hueshift: 'h', huerotation: 'h', sepia: 'sp', sepiatone: 'sp',
    grayscale: 'g', greyscale: 'g', gray: 'g', grey: 'g', bw: 'g', blackandwhite: 'g', monochrome: 'g', desaturate: 'g',
    highlights: 'hi', highlight: 'hi', whites: 'wh', white: 'wh', shadows: 'sh', shadow: 'sh', blacks: 'bk', black: 'bk',
    clarity: 'cl', structure: 'cl', texture: 'cl', localcontrast: 'cl', microcontrast: 'cl', dehaze: 'dh',
    temperature: 'tp', temp: 'tp', warmth: 'tp', colortemperature: 'tp', kelvin: 'tp', gamma: 'gm'
  };
  const HDR_NAME_ATTR = ['name', 'key', 'id', 'type', 'param', 'parameter', 'property', 'prop', 'attr', 'label', 'effect'];
  const HDR_VAL_ATTR = ['value', 'val', 'v', 'amount', 'level', 'strength', 'intensity', 'number', 'data', 'default', 'current'];
  const HDR_GENERIC = /^(value|val|v|amount|level|strength|intensity|number|data|default|current|setting|param|parameter)$/;
  const hdrCanon = k => String(k || '').toLowerCase().replace(/[^a-z]/g, '').replace(/^(adjustment|adjust)/, '').replace(/(adjustment|adjust|amount|level|value|factor|strength|intensity|percent|pct)$/, '');
  const hdrNum = v => { const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+))\s*(%|[a-zA-Z°]*)\s*$/.exec(String(v)); return m ? { n: parseFloat(m[1]), pct: m[2] === '%', signed: /^[+-]/.test(m[1]) } : null; };
  // neutral = 1 values: 1.2 = x1.2 · +20 / -20 = 20% more / less · 120% = 120% of normal · 0 = unchanged
  const hdrMul = x => {
    const { n, pct, signed } = x;
    if (n === 0) return 1;
    if (pct) return signed || n < 0 ? 1 + n / 100 : n / 100;
    if (!signed && n > 0 && n <= 3) return n;
    if (Math.abs(n) <= 1) return 1 + n;
    if (Math.abs(n) <= 100) return 1 + n / 100;
    if (n > 100 && n <= 400) return n / 100;
    return n > 0 ? 4 : 0;
  };
  const hdrSigned = x => x.pct ? clamp(x.n / 100, -1, 1) : Math.abs(x.n) <= 1 ? x.n : clamp(x.n / 100, -1, 1); // -1..1 (or -100..100 / -100%..100%)
  const hdrUnit = x => x.pct || x.n > 1 ? clamp(x.n / 100, 0, 1) : clamp(x.n, 0, 1); // 0..1 (or 0..100)
  function hdrPairs(doc) {
    const out = [], push = (k, v) => { if (k != null && v != null && String(k).trim() && String(v).trim()) out.push([String(k).trim(), String(v).trim()]); };
    const attrOf = (e, names) => { for (const n of names) { const v = e.getAttribute(n); if (v != null && v !== '') return [n, v]; } return null; };
    for (const e of doc.querySelectorAll('*')) {
      const ln = e.localName || e.nodeName;
      for (const a of [...e.attributes]) push(a.localName || a.name, a.value);
      const nm = attrOf(e, HDR_NAME_ATTR), vl = attrOf(e, HDR_VAL_ATTR), text = e.children.length === 0 ? (e.textContent || '').trim() : '';
      if (nm && vl) push(nm[1], vl[1]); // <param name="contrast" value="1.2"/>
      else if (nm && text) push(nm[1], text); // <param name="contrast">1.2</param>
      else if (!nm && vl) push(ln, vl[1]); // <Contrast value="1.2"/>
      if (!nm && text) { if (HDR_GENERIC.test(ln.toLowerCase()) && e.parentElement) push(e.parentElement.localName || e.parentElement.nodeName, text); else push(ln, text); } // <Contrast>1.2</Contrast> / <Contrast><Value>1.2</Value></Contrast>
    }
    return out;
  }
  // pairs of [key, value] -> { ops, used, skipped }; throws when nothing usable is in there
  function hdrFromPairs(pairs) {
    const found = {}, skipped = [];
    for (const [key, val] of pairs) {
      const x = hdrNum(val); if (!x) continue;
      const code = HDR_MAP[hdrCanon(key)];
      if (code) found[code] = { key, val, x };
      else if (!HDR_GENERIC.test(key.toLowerCase()) && !HDR_NAME_ATTR.includes(key.toLowerCase()) && !skipped.includes(key)) skipped.push(key);
    }
    const A = { b: 1, c: 1, s: 1, h: 0, sp: 0, g: 0 }, used = [];
    const put = (code, fn) => { const f = found[code]; if (!f) return; fn(f.x); used.push(f.key + '=' + f.val); };
    put('b', x => { A.b *= hdrMul(x); });
    put('e', x => { const ev = x.pct || Math.abs(x.n) > 6 ? hdrSigned(x) * 2 : clamp(x.n, -5, 5); A.b *= Math.pow(2, ev * 0.5); });
    put('c', x => { A.c *= hdrMul(x); });
    put('s', x => { A.s *= hdrMul(x); });
    put('v', x => { A.s *= 1 + 0.5 * hdrSigned(x); });
    put('h', x => { A.h += x.pct ? x.n * 3.6 : x.n; });
    put('sp', x => { A.sp = Math.max(A.sp, hdrUnit(x)); });
    put('g', x => { A.g = Math.max(A.g, hdrUnit(x)); });
    put('hi', x => { const v = hdrSigned(x); A.b *= 1 + 0.10 * v; A.c *= 1 - 0.06 * v; });
    put('sh', x => { const v = hdrSigned(x); A.b *= 1 + 0.14 * v; A.c *= 1 - 0.10 * v; });
    put('wh', x => { const v = hdrSigned(x); A.b *= 1 + 0.06 * v; A.c *= 1 + 0.05 * v; });
    put('bk', x => { const v = hdrSigned(x); A.b *= 1 + 0.06 * v; A.c *= 1 - 0.06 * v; });
    put('cl', x => { A.c *= 1 + 0.2 * hdrSigned(x); });
    put('dh', x => { const v = hdrSigned(x); A.c *= 1 + 0.15 * v; A.s *= 1 + 0.1 * v; });
    put('tp', x => { const w = Math.abs(x.n) > 1000 ? clamp((x.n - 5500) / 3000, -1, 1) : hdrSigned(x); if (w > 0) A.sp = Math.max(A.sp, 0.3 * w); else if (w < 0) { A.sp = Math.max(A.sp, 0.25 * -w); A.h += 165 * -w; } });
    put('gm', x => { A.b *= Math.pow(clamp(hdrMul(x), 0.2, 4), 0.5); });
    const ops = hdrOpsClean([['b', A.b, 1], ['c', A.c, 1], ['s', A.s, 1], ['sp', A.sp, 0], ['h', A.h, 0], ['g', A.g, 0]].filter(z => Math.abs(z[1] - z[2]) > 1e-6).map(z => ({ t: z[0], v: z[1], k: 1 })));
    if (!used.length || !ops) throw new Error('ဒီ XML ထဲမှာ brightness / contrast / saturation / exposure / hue စတဲ့ သုံးလို့ရတဲ့ တန်ဖိုး မတွေ့ပါ');
    return { ops, used, skipped, am: false, blends: [] };
  }
  // Alight Motion project: every <shape> that has the "lift" effect (= an adjustment layer) or that is the video itself passes its effects on to the picture, in file order,
  // each one as strong as the layer's opacity. Layout (scale / crop), blur, sharpen and flicker are not colour looks and are listed as skipped.
  function hdrFromAlight(doc) {
    const ops = [], used = [], skipped = [], blends = [];
    const kids = (e, n) => [...e.children].filter(c => (c.localName || c.nodeName) === n);
    const prop = (fx, n, d) => { const p = kids(fx, 'property').find(x => x.getAttribute('name') === n), v = p ? parseFloat(p.getAttribute('value')) : NaN; return Number.isFinite(v) ? v : d; };
    const sk = t => { if (!skipped.includes(t)) skipped.push(t); };
    for (const sh of doc.querySelectorAll('shape')) {
      const fx = kids(sh, 'effect'); if (!fx.length) continue;
      const label = sh.getAttribute('label') || 'layer', ids = fx.map(e => (e.getAttribute('id') || '').split('.').pop());
      if (!ids.includes('lift') && sh.getAttribute('fillType') !== 'media') { sk(label + ' (adjustment layer မဟုတ်)'); continue; }
      const tr = kids(sh, 'transform')[0], op = tr && kids(tr, 'opacity')[0], ov = op ? parseFloat(op.getAttribute('value')) : NaN, k = Number.isFinite(ov) ? clamp(ov, 0, 1) : 1;
      const bl = sh.getAttribute('blending'); if (bl && bl !== 'normal' && !blends.includes(bl)) blends.push(bl);
      const tag = label + (k < 0.995 ? ' ×' + k.toFixed(2) : '');
      fx.forEach((e, j) => {
        const id = ids[j];
        if (id === 'lift') return;
        if (id === 'exposure') { const ev = prop(e, 'exposure', 0), gm = prop(e, 'gamma', 1), off = prop(e, 'offset', 0); ops.push({ t: 'b', v: Math.pow(2, ev / 2.2) * Math.pow(clamp(gm, 0.2, 4), 0.5) * (1 + off), k }); used.push(tag + ': exposure ' + ev + (gm !== 1 ? ', gamma ' + gm : '') + (off ? ', offset ' + off : '')); }
        else if (id === 'hueshift') { const h = prop(e, 'hue', 0); ops.push({ t: 'h', v: ((h + 180) % 360 + 360) % 360 - 180, k }); used.push(tag + ': hue ' + h + '°'); }
        else if (id === 'satvib') { const sa = prop(e, 'saturation', 1), vi = prop(e, 'vib', 1); ops.push({ t: 's', v: sa * (1 + 0.5 * (vi - 1)), k }); used.push(tag + ': saturation ' + sa + ', vibrance ' + vi); }
        else if (id === 'brightcont2' || id === 'brightcont') { const br = prop(e, 'brightness', 0), co = prop(e, 'contrast', 0); ops.push({ t: 'b', v: 1 + br, k }, { t: 'c', v: 1 + co, k }); used.push(tag + ': brightness ' + br + ', contrast ' + co); }
        else if (id === 'channelmap') {
          const ch = ['red', 'green', 'blue', 'alpha'].map((n, i) => clamp(Math.round(prop(e, n, i)), 0, 3)), m = [];
          if (ch.some((c, i) => c !== i)) { for (let r = 0; r < 4; r++) { for (let c = 0; c < 4; c++) m.push(ch[r] === c ? 1 : 0); m.push(0); } ops.push({ t: 'cm', m, k }); used.push(tag + ': channel map R←' + 'RGBA'[ch[0]] + ' G←' + 'RGBA'[ch[1]] + ' B←' + 'RGBA'[ch[2]]); }
        }
        else sk(id);
      });
    }
    const clean = hdrOpsClean(ops);
    if (!clean) throw new Error('Alight Motion XML ထဲမှာ သုံးလို့ရတဲ့ effect (exposure / hueshift / satvib / brightcont2 / channelmap) မတွေ့ပါ');
    return { ops: clean, used, skipped, am: true, blends };
  }
  function hdrParse(text) {
    const doc = new DOMParser().parseFromString(String(text).replace(/^\uFEFF/, ''), 'application/xml');
    if (!doc.documentElement || doc.getElementsByTagName('parsererror').length) throw new Error('ဒီဖိုင်ကို XML အဖြစ် ဖတ်လို့မရပါ');
    if ((doc.documentElement.localName || doc.documentElement.nodeName) === 'scene' && doc.querySelector('effect[id^="com.alightcreative"]')) return hdrFromAlight(doc);
    return hdrFromPairs(hdrPairs(doc));
  }
  const hdrSave = () => safeLsSet(HDR_KEY, HDR.ops ? JSON.stringify({ name: HDR.name, ops: HDR.ops, on: HDR.on, amt: HDR.amt, note: HDR.note }) : '');
  function hdrThumb() {
    const c = $('#rsHdrPrev'); if (!c) return; const g = c.getContext('2d'), W = c.width, H = c.height;
    g.filter = hdrStr() || 'none';
    if (pv.videoWidth && pv.readyState >= 2) { const k = Math.max(W / pv.videoWidth, H / pv.videoHeight), w = pv.videoWidth * k, h = pv.videoHeight * k; g.drawImage(pv, (W - w) / 2, (H - h) / 2, w, h); }
    else { const gr = g.createLinearGradient(0, 0, W, H); ['#1d4e89', '#7fb3d5', '#e8b98a', '#a4452f', '#26331f'].forEach((col, i) => gr.addColorStop(i / 4, col)); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    g.filter = 'none';
  }
  function hdrUi() {
    const has = !!HDR.ops; hdrSync();
    $('#rsHdrToggle').disabled = !has; $('#rsHdrClear').disabled = !has; $('#rsHdrAmt').disabled = !has;
    $('#rsHdrToggle').textContent = 'HDR: ' + (HDR.on ? 'ON' : 'OFF'); $('#rsHdrAmt').value = HDR.amt; $('#rsHdrNum').textContent = HDR.amt + '%';
    $('#rsHdrInfo').textContent = has ? (HDR.name ? HDR.name + ' — ' : '') + HDR.note + (hdrStr() ? '\nFilter: ' + hdrStr() : '') : 'HDR.xml ကို ရွေးပါ — Alight Motion XML (exposure / hueshift / satvib / brightcont2 / channelmap) ဒါမှမဟုတ် brightness / contrast / saturation / exposure / hue စတဲ့ တန်ဖိုးပါတဲ့ XML ကို Preview ရော Start render ရော Fast render မှာပါ သုံးပါမယ်။';
    hdrThumb();
  }
  function hdrClear() { HDR.ops = null; HDR.name = ''; HDR.on = true; HDR.amt = 100; HDR.note = ''; hdrSave(); hdrUi(); drawPrev(); }
  $('#rsHdrFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      if (f.size > 2 * 1048576) throw new Error('ဖိုင်က ကြီးလွန်းတယ် (2 MB အောက် XML ပဲ ရပါတယ်)');
      const r = hdrParse(await f.text());
      HDR.ops = r.ops; HDR.name = f.name; HDR.on = true; HDR.amt = 100;
      HDR.note = (r.am ? 'Alight Motion · ' : '') + 'တွေ့တဲ့ ' + r.used.length + ' ခု: ' + r.used.slice(0, 12).join(' · ') + (r.used.length > 12 ? ' …' : '')
        + (r.blends.length ? ' · blending (' + r.blends.join(', ') + ') ကို normal အဖြစ် ယူထားသည်' : '')
        + (r.skipped.length ? ' · မသုံးတဲ့ ' + (r.am ? 'effect/layer' : 'key') + ': ' + r.skipped.slice(0, 8).join(', ') + (r.skipped.length > 8 ? ' …' : '') : '')
        + (r.ops.some(p => p.t === 'cm') && !hdrCmWorks() ? ' · ⚠ Channel Map ကို ဒီ browser မလုပ်နိုင်လို့ ကျော်ထားသည်' : '');
      hdrSave(); hdrUi(); drawPrev(); log('✓ HDR.xml ထည့်ပြီး — ' + f.name + ' (' + r.used.length + ' ခု သုံးထားသည်)');
    } catch (err) { $('#rsHdrInfo').textContent = '✗ ' + ((err && err.message) || err); log('✗ HDR.xml: ' + ((err && err.message) || err)); }
  });
  $('#rsHdrToggle').addEventListener('click', () => { if (!HDR.ops) return; HDR.on = !HDR.on; hdrSave(); hdrUi(); drawPrev(); });
  $('#rsHdrClear').addEventListener('click', hdrClear);
  $('#rsHdrAmt').addEventListener('input', () => { HDR.amt = clamp(Math.round(+$('#rsHdrAmt').value) || 0, 0, 100); $('#rsHdrNum').textContent = HDR.amt + '%'; hdrSync(); hdrSave(); hdrThumb(); drawPrev(); });
  hdrUi();
  $('#rsSubPosReset').addEventListener('click', () => { setSubPos('subY', 92); setSubPos('subX', 50); });
  $$('.rs-dot').forEach(d => d.addEventListener('click', () => { S.color = d.dataset.c; const it = S.items[S.sel]; if (it && it.type === 'text') { it.color = S.color; drawPrev(); } }));
  // ---- subtitle style: font + colours (saved on this phone) ----
  const STYLE_KEY = 'neoyangon_recap_substyle', STYLE_KEYS = ['subFont', 'subColor', 'subStroke', 'subStrokeW', 'subSize', 'subY', 'subBg', 'subBgColor', 'subBgOp', 'subX', 'subKaraoke', 'subHi', 'subBlurStr', 'subBlurOp', 'subBlurCor', 'subBlurFea', 'subBlurDef'];
  let booting = true; // do not overwrite the saved style while it is still being restored
  const saveStyle = () => { if (!booting) safeLsSet(STYLE_KEY, JSON.stringify(Object.fromEntries(STYLE_KEYS.map(k => [k, S[k]])))); };
  const fontSel = $('#rsFont'), txtFontSel = $('#rsTxtFont');
  const buildFontSel = () => {
    fontSel.innerHTML = ''; txtFontSel.innerHTML = ''; $('#rsCvFont').innerHTML = '';
    FONTS.forEach(f => { const label = f.name + (f.user ? ' (ကိုယ်ပိုင်)' : ''); [fontSel, txtFontSel, $('#rsCvFont')].forEach(s => { const o = document.createElement('option'); o.value = f.id; o.textContent = label; s.appendChild(o); }); });
    if (!fontOf(S.subFont)) S.subFont = 'def'; fontSel.value = S.subFont; $('#rsFontDel').hidden = !(fontOf(S.subFont) || {}).user;
    if (!fontOf(S.txtFont)) S.txtFont = 'def'; const cur = S.items[S.sel]; txtFontSel.value = cur && cur.type === 'text' && fontOf(cur.font) ? cur.font : S.txtFont;
    const ct = S.coverTexts[S.cvSel] || S.cvStyle; $('#rsCvFont').value = fontOf(ct.font) ? ct.font : 'def';
  };
  txtFontSel.addEventListener('change', async () => {
    S.txtFont = txtFontSel.value; const it = S.items[S.sel]; if (it && it.type === 'text') it.font = S.txtFont;
    drawPrev(); await loadFont(S.txtFont); drawPrev();
  });
  $('#rsShape').addEventListener('change', e => { S.imgShape = e.target.value; const it = S.items[S.sel]; if (it && it.type === 'img') it.shape = S.imgShape; drawPrev(); });
  const pickFont = async id => { S.subFont = id; buildFontSel(); drawPrev(); await loadFont(id); drawPrev(); saveStyle(); };
  fontSel.addEventListener('change', () => pickFont(fontSel.value));

  const fdb = () => new Promise((res, rej) => { const r = indexedDB.open('neoyangon_recap', 1); r.onupgradeneeded = () => r.result.createObjectStore('fonts', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const fdo = async (mode, fn) => { const db = await fdb(); return new Promise((res, rej) => { const tx = db.transaction('fonts', mode), rq = fn(tx.objectStore('fonts')); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => rej(tx.error); }); };
  $('#rsFontFile').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const buf = await file.arrayBuffer(), id = 'u' + Date.now().toString(36), name = file.name.replace(/\.[^.]+$/, '').slice(0, 40);
      await new FontFace('rsf-test', buf.slice(0)).load(); // throws when it is not a real font file
      FONTS.push({ id, name, buf, w: 400, user: true });
      try { await fdo('readwrite', st => st.put({ id, name, buf })); } catch (err) { log('⚠ Font ကို ဖုန်းထဲ မသိမ်းနိုင်ပါ (ဒီတစ်ခါပဲ သုံးလို့ရမယ်)'); }
      await pickFont(id); log('✓ Font ထည့်ပြီး: ' + name);
    } catch (err) { log('✗ Font ဖိုင် မမှန်ပါ — .ttf / .otf / .woff ဖိုင်ကို ရွေးပါ'); }
  });
  click($('#rsFontDel'), async () => {
    const f = fontOf(S.subFont); if (!f || !f.user) return;
    FONTS.splice(FONTS.indexOf(f), 1); try { await fdo('readwrite', st => st.delete(f.id)); } catch (err) { /* ignore */ }
    await pickFont('def'); log('Font ဖျက်ပြီး: ' + f.name);
  });

  $$('.rs-cd:not(.cv-cd)').forEach(box => {
    const k = box.dataset.k, inp = box.querySelector('input'), paint = () => { box.querySelectorAll('span').forEach(x => x.classList.toggle('on', x.dataset.c === S[k])); inp.value = S[k]; };
    const setC = c => { S[k] = c; paint(); drawPrev(); saveStyle(); };
    box.querySelectorAll('span').forEach(x => click(x, () => setC(x.dataset.c)));
    inp.addEventListener('input', () => setC(inp.value)); box._paint = paint; paint();
  });
  ['subStrokeW', 'subSize', 'subY', 'subBgOp', 'subX', 'subBlurStr', 'subBlurOp', 'subBlurCor', 'subBlurFea'].forEach(k => $('input[data-k="' + k + '"]').addEventListener('input', saveStyle));
  (() => { // restore the saved style
    let saved = {}; try { saved = JSON.parse(safeLsGet(STYLE_KEY) || '{}') || {}; } catch (err) { /* ignore */ }
    if (saved.subBlurDef !== 2) ['subBlurStr', 'subBlurCor', 'subBlurFea'].forEach(k => { delete saved[k]; });
    if (['line', 'box', 'bar', 'blur'].includes(saved.subBg)) S.subBg = saved.subBg;
    if (saved.subKaraoke === '0' || saved.subKaraoke === '1') S.subKaraoke = saved.subKaraoke; $('.rs-tiles[data-k="subKaraoke"]')._paint(); $('#rsKaraokeOpt').hidden = S.subKaraoke !== '1';
    $('.rs-tiles[data-k="subBg"]')._paint(); subBgUi();
    ['subColor', 'subStroke', 'subBgColor', 'subHi'].forEach(k => { if (typeof saved[k] === 'string') S[k] = saved[k]; });
    const wantFont = typeof saved.subFont === 'string' ? saved.subFont : 'def';
    ['subStrokeW', 'subSize', 'subY', 'subBgOp', 'subX', 'subBlurStr', 'subBlurOp', 'subBlurCor', 'subBlurFea'].forEach(k => { const i = $('input[data-k="' + k + '"]'); if (saved[k] !== undefined && Number.isFinite(+saved[k])) { i.value = saved[k]; i.dispatchEvent(new Event('input')); } });
    $$('.rs-cd:not(.cv-cd)').forEach(b => b._paint());
    const boot = list => {
      if (!booting) return; (list || []).forEach(r => { if (!fontOf(r.id)) FONTS.push({ id: r.id, name: r.name, buf: r.buf, w: 400, user: true }); });
      if (fontOf(wantFont)) S.subFont = wantFont; booting = false; buildFontSel(); if (S.subFont !== 'def') pickFont(S.subFont);
    };
    fdo('readonly', st => st.getAll()).then(boot).catch(() => boot([])); setTimeout(() => boot([]), 2500);
  })();
  buildFontSel();

  const add = it => { S.items.push(Object.assign({ x: 0.5, y: 0.5, size: 1, op: 1 }, it)); select(S.items.length - 1); };
  $('#rsWmText').addEventListener('input', e => { S.wmText = e.target.value; wmSum(); drawPrev(); });
  const sheetEl = $('#rsWmSheet'), wmSum = () => { const a = []; if (S.wm === '1') a.push('Text' + (S.wmText ? ' “' + S.wmText + '”' : '')); if (S.wmLogo === '1') a.push('Logo'); $('#rsWmSum').textContent = a.length ? a.join(' · ') : 'Off'; };
  const wmShow = on => { sheetEl.hidden = !on; if (!on) wmSum(); };
  click($('#rsWmOpen'), () => wmShow(true)); click($('#rsWmX'), () => wmShow(false)); $('#rsWmDone').addEventListener('click', () => wmShow(false));
  sheetEl.addEventListener('click', e => { if (e.target === sheetEl) wmShow(false); });
  $('#rsWmOn').addEventListener('change', e => { S.wm = e.target.checked ? '1' : '0'; wmSum(); drawPrev(); });
  $('#rsLgOn').disabled = true;
  $('#rsLgOn').addEventListener('change', e => { S.wmLogo = e.target.checked ? '1' : '0'; wmSum(); drawPrev(); });
  $('#rsLgFile').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return; const img = new Image();
    img.onload = () => { S.wmLogoImg = img; $('#rsLgOn').disabled = false; $('#rsLgOn').checked = true; S.wmLogo = '1'; $('#rsLgHint').textContent = f.name; wmSum(); drawPrev(); };
    img.src = URL.createObjectURL(f);
  });
  // ---- Logo animation sheet (Extras) ----
  const laEl = $('#rsLaSheet'), laSum = () => { $('#rsLaSum').textContent = S.la === '1' && S.laFile ? 'On \xb7 ' + S.laFile.name : 'Off'; };
  const laShow = on => { laEl.hidden = !on; if (!on) laSum(); };
  click($('#rsLaOpen'), () => laShow(true)); click($('#rsLaX'), () => laShow(false)); $('#rsLaDone').addEventListener('click', () => laShow(false));
  laEl.addEventListener('click', e => { if (e.target === laEl) laShow(false); });
  $('#rsLaOn').disabled = true;
  $('#rsLaOn').addEventListener('change', e => { S.la = e.target.checked ? '1' : '0'; laSum(); drawPrev(); });
  $('#rsLaFile').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    if (LA.prev) { LA.prev._dead = true; try { LA.prev.pause(); LA.prev.removeAttribute('src'); LA.prev.load(); } catch (err) { /* gone */ } }
    if (LA.url) URL.revokeObjectURL(LA.url);
    LA.url = URL.createObjectURL(f); LA.sig = ''; const v = laMake(LA.url); LA.prev = v;
    v.addEventListener('loadedmetadata', () => {
      if (v._dead) return;
      const d = isFinite(v.duration) ? v.duration : 0, fr = $('input[data-k="laFrom"]'); S.laFile = f;
      fr.max = String(Math.max(1, Math.floor(d * 2) / 2)); if (S.laFrom > +fr.max) { S.laFrom = 0; fr.value = '0'; fr.dispatchEvent(new Event('input')); }
      $('#rsLaHint').textContent = f.name + ' \xb7 ' + Math.round(d) + 's'; $('#rsLaOn').disabled = false; $('#rsLaOn').checked = true; S.la = '1'; laSum(); drawPrev();
    });
    v.addEventListener('error', () => { if (v._dead) return; $('#rsLaHint').textContent = '⚠ ဒီဗီဒီယိုကို ဖွင့်မရပါ'; log('⚠ Logo animation ဗီဒီယို ဖွင့်မရပါ'); });
    v.addEventListener('seeked', () => { if (!v._dead) { try { drawPrev(); } catch (err) { /* next time */ } } });
    v.addEventListener('loadeddata', () => { if (!v._dead) { try { drawPrev(); } catch (err) { /* next time */ } } });
  });
  $('#rsAddTxt').addEventListener('click', async () => { const t = $('#rsTxt').value.trim(); if (t) { add({ type: 'text', text: t, color: S.color, y: 0.1, font: S.txtFont, anim: S.anim || 'none', fx: S.fx || 'none', animLoop: S.animLoop == null ? 4 : S.animLoop }); $('#rsTxt').value = ''; await loadFont(S.txtFont); drawPrev(); } });
  $('#rsAddBlur').addEventListener('click', () => add({ type: 'blur', y: 0.9, str: 100, cor: 25, fea: 0 }));
  // ---- Step 5 · Overlay: RUNNING TEXT controls (changes the selected running text; new ones start with the last chosen look) ----
  Object.assign(S, { tkBg: 'none', tkBgOp: 70, tkSpeed: 12, tkDir: 'l', tkMode: 's' });
  (() => { const st = document.createElement('style'); st.textContent = '.tk-cd{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:6px 0}.tk-cd span{width:30px;height:30px;border-radius:50%;border:2px solid var(--line,#555);cursor:pointer;box-sizing:border-box}.tk-cd span[data-c="none"]{background:repeating-linear-gradient(45deg,#9aa 0 4px,#445 4px 8px)}.tk-cd span.on{outline:3px solid var(--b2,#4da3ff);outline-offset:2px}.tk-cd input[type=color]{width:38px;height:34px;padding:0;border:1px solid var(--line,#555);border-radius:10px;background:none;cursor:pointer}'; document.head.appendChild(st); })();
  const tkItem = () => { const it = S.items[S.sel]; return it && it.type === 'text' && it.run ? it : null; };
  function tkUi(bg, op, spd, dir, mode) {
    $$('#rsTkBg span').forEach(x => x.classList.toggle('on', x.dataset.c === bg)); if (/^#[0-9a-f]{6}$/i.test(bg)) $('#rsTkBg input').value = bg;
    $('#rsTkBgOp').value = op; $('#rsTkBgOpV').textContent = op + '%'; $('#rsTkSpeed').value = spd; $('#rsTkSpeedV').textContent = spd; $('#rsTkDir').value = dir; $('#rsTkMode').value = mode;
  }
  function tkSync(it) { if (it && it.run) tkUi(it.tkBg || 'none', Math.round((it.tkBgOp == null ? 0.7 : it.tkBgOp) * 100), it.runSpeed || 12, it.runDir || 'l', it.runMode || 's'); else tkUi(S.tkBg, S.tkBgOp, S.tkSpeed, S.tkDir, S.tkMode); }
  tkSync(null);
  $('#rsAddTicker').addEventListener('click', async () => {
    const t = $('#rsTxt').value.trim(); if (!t) { log('ပြေးစာ — စာသားကို အပေါ်က Enter text အကွက်မှာ အရင်ရိုက်ပါ'); return; }
    add({ type: 'text', run: 1, text: t, color: S.color, y: 0.955, font: S.txtFont, anim: 'none', fx: S.fx || 'none', animLoop: 4, tkBg: S.tkBg, tkBgOp: S.tkBgOp / 100, runSpeed: S.tkSpeed, runDir: S.tkDir, runMode: S.tkMode });
    $('#rsTxt').value = ''; await loadFont(S.txtFont); drawPrev();
  });
  const tkSetBg = c => { S.tkBg = c; const it = tkItem(); if (it) it.tkBg = c; tkSync(it); drawPrev(); };
  $$('#rsTkBg span').forEach(x => click(x, () => tkSetBg(x.dataset.c)));
  $('#rsTkBg input').addEventListener('input', e => tkSetBg(e.target.value));
  $('#rsTkBgOp').addEventListener('input', e => { S.tkBgOp = +e.target.value; const it = tkItem(); if (it) it.tkBgOp = S.tkBgOp / 100; tkSync(it); drawPrev(); });
  $('#rsTkSpeed').addEventListener('input', e => { S.tkSpeed = +e.target.value; const it = tkItem(); if (it) it.runSpeed = S.tkSpeed; tkSync(it); drawPrev(); });
  $('#rsTkDir').addEventListener('change', e => { S.tkDir = e.target.value; const it = tkItem(); if (it) it.runDir = S.tkDir; drawPrev(); });
  $('#rsTkMode').addEventListener('change', e => { S.tkMode = e.target.value; const it = tkItem(); if (it) it.runMode = S.tkMode; drawPrev(); });
  $('#rsImg').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => add({ type: 'img', img, size: 0.8, shape: S.imgShape }); img.src = URL.createObjectURL(f); });
  $('#rsItSize').addEventListener('input', e => { if (S.items[S.sel]) { S.items[S.sel].size = +e.target.value; drawPrev(); } });
  $('#rsItOp').addEventListener('input', e => { if (S.items[S.sel]) { S.items[S.sel].op = +e.target.value; drawPrev(); } });
  BLUR_ROWS.forEach(([k]) => $('#rsBlur' + k).addEventListener('input', e => {
    const it = S.items[S.sel]; if (!it || it.type !== 'blur') return; const n = +e.target.value;
    if (k === 'Op') it.op = n / 100; else it[k.toLowerCase()] = n;
    $('#rsBlur' + k + 'V').textContent = n + '%'; drawPrev();
  }));
  // Text animation (Step 5 > Overlay): changes the selected text; new texts start with the last chosen style
  $('#rsAnim').innerHTML = RS_ANIMS.map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join(''); $('#rsAnim').value = S.anim || 'none'; $('#rsAnimLoop').value = String(S.animLoop == null ? 4 : S.animLoop);
  // Text color effect (Step 5 > Overlay): same rule as the animation — changes the selected text, new texts use the last chosen one
  $('#rsFx').innerHTML = RS_FX.map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join(''); $('#rsFx').value = S.fx || 'none';
  $('#rsFx').addEventListener('change', e => { S.fx = e.target.value; const it = S.items[S.sel]; if (it && it.type === 'text') it.fx = S.fx; drawPrev(); });
  $('#rsAnim').addEventListener('change', e => { S.anim = e.target.value; const it = S.items[S.sel]; if (it && it.type === 'text') it.anim = S.anim; drawPrev(); });
  $('#rsAnimLoop').addEventListener('change', e => { S.animLoop = +e.target.value; const it = S.items[S.sel]; if (it && it.type === 'text') it.animLoop = S.animLoop; drawPrev(); });
  $('#rsItDel').addEventListener('click', () => { if (S.sel >= 0) { S.items.splice(S.sel, 1); select(-1); } });

  // ---- 5b SRT / Timeline editor: second tab of Step 5 (VN / CapCut style: playhead in the middle, the timeline scrolls) ----
  (() => {
    const sec = $('section[data-p="5"]'), prevBox = sec.querySelector('.rs-prev'); if (!sec || !prevBox) return;
    const st = document.createElement('style');
    st.textContent = `.x-seg{display:flex;gap:6px;margin:8px 0}.x-seg>div{flex:1;text-align:center;padding:10px 6px;border-radius:14px;font-weight:700;font-size:13.5px;background:var(--card);border:1px solid var(--line);color:var(--mute);cursor:pointer}.x-seg>div.on{background:var(--grad);color:#fff;border-color:transparent}
#rs5E{display:flex;flex-direction:column;gap:10px}.x-bar{display:flex;align-items:center;gap:8px}.x-bar b{font-size:13px;color:var(--ink)}
.x-ic{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--grad);color:#fff;cursor:pointer}.x-ic.g{background:var(--card);color:var(--ink);border:1px solid var(--line)}
.x-tlw{position:relative;border:1px solid var(--line);border-radius:14px;background:var(--tint);overflow:hidden}.x-tl{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;scrollbar-width:none}.x-tl::-webkit-scrollbar{display:none}
.x-row{display:flex;width:max-content}.x-sp{flex:none;height:1px}.x-c{position:relative;flex:none;padding-bottom:6px}
.x-rul{position:relative;height:22px}.x-rul span{position:absolute;top:0;height:22px;padding-left:3px;border-left:1px solid var(--line);font-size:10px;color:var(--mute);line-height:22px}
.x-lbl{font-size:10px;color:var(--mute);margin:2px 0 0 6px;position:sticky;left:6px}.x-trk{position:relative;height:46px;margin:2px 0}.x-trk.v{height:20px}
.x-cue{position:absolute;top:2px;bottom:2px;box-sizing:border-box;border-radius:8px;background:rgba(255,122,47,.22);border:1px solid var(--b2);overflow:hidden;font-size:11px;line-height:1.25;color:var(--ink);padding:3px 5px;white-space:nowrap}
.x-cue.on{background:var(--grad);color:#fff;border-color:transparent}
.x-h{position:absolute;top:0;bottom:0;width:22px;touch-action:none;z-index:3}.x-h::after{content:'';position:absolute;top:9px;bottom:9px;left:9px;width:4px;border-radius:2px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.45)}
.x-vid{position:absolute;top:3px;bottom:3px;box-sizing:border-box;border-radius:5px;background:rgba(77,163,255,.28);border:1px solid rgba(77,163,255,.75)}
.x-wave{display:block;height:36px}.x-head{position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.45);z-index:5;pointer-events:none}
.x-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.x-tools>div{display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 2px;border-radius:12px;background:var(--card);border:1px solid var(--line);font-size:11.5px;font-weight:600;color:var(--ink);cursor:pointer;text-align:center}.x-tools>div i{font-size:15px;color:var(--b1)}.x-tools>div.dg i{color:#e5322d}
.x-list{max-height:34vh;overflow:auto;display:flex;flex-direction:column;gap:6px}.x-li{display:flex;gap:8px;padding:8px;border-radius:12px;background:var(--tint);border:1px solid var(--line);font-size:13px;color:var(--ink);cursor:pointer}.x-li.on{border-color:var(--b2);box-shadow:0 0 0 1px var(--b2)}.x-li b{flex:none;min-width:64px;color:var(--mute);font-size:11.5px}
#xRawD summary{cursor:pointer;font-weight:700;font-size:13px;color:var(--ink);padding:6px 0}#xRaw{font:12px/1.5 ui-monospace,monospace}`;
    document.head.appendChild(st);
    const wrap = document.createElement('div'); wrap.id = 'rs5R';
    while (prevBox.nextSibling) wrap.appendChild(prevBox.nextSibling);
    sec.appendChild(wrap);
    const seg = document.createElement('div'); seg.className = 'x-seg';
    seg.innerHTML = '<div data-x="r" class="on" tabindex="0"><i class="fa-solid fa-sliders"></i> Render</div><div data-x="e" tabindex="0"><i class="fa-solid fa-scissors"></i> SRT Edit</div>';
    sec.insertBefore(seg, wrap);
    const ed = document.createElement('div'); ed.id = 'rs5E'; ed.hidden = true;
    ed.innerHTML = `
      <div class="x-bar"><div class="x-ic" id="xPlay" tabindex="0" aria-label="Play"><i class="fa-solid fa-play"></i></div><b id="xTime">0:00 / 0:00</b><span style="flex:1"></span>
        <div class="x-ic g" id="xZo" tabindex="0" aria-label="Zoom out"><i class="fa-solid fa-magnifying-glass-minus"></i></div><div class="x-ic g" id="xZi" tabindex="0" aria-label="Zoom in"><i class="fa-solid fa-magnifying-glass-plus"></i></div><div class="x-ic g rsfs-only" id="xFsRot" tabindex="0" aria-label="Rotate screen"><i class="fa-solid fa-rotate"></i></div><div class="x-ic g" id="xFS" tabindex="0" aria-label="Fullscreen"><i class="fa-solid fa-expand"></i></div></div>
      <div class="x-tlw"><div class="x-head"></div><div class="x-tl" id="xTl"><div class="x-row"><i class="x-sp" id="xSpL"></i>
        <div class="x-c" id="xC"><div class="x-rul" id="xRul"></div><div class="x-lbl">SRT</div><div class="x-trk" id="xSub"></div><div class="x-lbl">VIDEO</div><div class="x-trk v" id="xVid"></div><div class="x-lbl">VOICE</div><canvas class="x-wave" id="xWave" height="36"></canvas></div>
        <i class="x-sp" id="xSpR"></i></div></div></div>
      <div class="x-tools"><div id="xSplit" tabindex="0"><i class="fa-solid fa-scissors"></i>Split</div><div id="xMerge" tabindex="0"><i class="fa-solid fa-link"></i>Merge</div><div id="xDel" class="dg" tabindex="0"><i class="fa-solid fa-trash"></i>Delete</div><div id="xAdd" tabindex="0"><i class="fa-solid fa-plus"></i>Add</div></div>
      <div class="x-tools"><div id="xUndo" tabindex="0"><i class="fa-solid fa-rotate-left"></i>Undo</div><div id="xDl" tabindex="0"><i class="fa-solid fa-download"></i>SRT save</div><div id="xUp" tabindex="0"><i class="fa-solid fa-file-import"></i>SRT import</div><div id="xVid1" tabindex="0"><i class="fa-solid fa-film"></i>Video import</div></div>
      <div id="xSel" hidden>
        <label>စာတန်း စာသား<textarea id="xTxt" class="rs-in" rows="2" aria-label="စာတန်း စာသား"></textarea></label>
        <div class="rs-row"><label>Start (s)<input id="xA" class="rs-in" type="number" step="0.1" inputmode="decimal"></label><label>End (s)<input id="xB" class="rs-in" type="number" step="0.1" inputmode="decimal"></label></div>
        <div class="x-tools"><div id="xAm" tabindex="0">Start −0.1</div><div id="xAp" tabindex="0">Start +0.1</div><div id="xBm" tabindex="0">End −0.1</div><div id="xBp" tabindex="0">End +0.1</div></div>
        <div class="x-tools" style="grid-template-columns:1fr 1fr"><div id="xMm" tabindex="0">◀ ရွှေ့ −0.1</div><div id="xMp" tabindex="0">ရွှေ့ +0.1 ▶</div></div>
      </div>
      <p class="rs-note" id="xMode" hidden></p><p class="rs-note" id="xMsg"></p>
      <div class="x-list" id="xList"></div>
      <details id="xRawD"><summary aria-label="SRT text edit"><i class="fa-solid fa-pen-to-square"></i></summary><textarea id="xRaw" class="rs-in" rows="9" spellcheck="false" aria-label="SRT စာသား"></textarea><div class="x-tools" style="grid-template-columns:1fr 1fr"><div id="xRawOk" tabindex="0"><i class="fa-solid fa-check"></i>Apply</div><div id="xRawRe" tabindex="0"><i class="fa-solid fa-arrows-rotate"></i>ပြန်ယူ</div></div></details>
      <input id="xImp" type="file" accept=".srt,.txt,text/plain" hidden>`;
    const rh = document.createElement('h4'); rh.className = 'rs-h4'; rh.id = 'xRH'; rh.hidden = true; rh.style.display = 'none';
    sec.insertBefore(ed, wrap); sec.insertBefore(rh, wrap);
    // YouTube-style player: video + play row + Render | SRT Edit stay at the top; everything below scrolls under them
    const dock = document.createElement('div'); dock.className = 'rs-dock';
    sec.insertBefore(dock, prevBox); dock.append(prevBox, seg);
    const xbar = ed.querySelector('.x-bar'); xbar.hidden = true; prevBox.appendChild(xbar); // the editor's play row sits right under the video too
    // the settings panel fills the rest of the screen: it needs the real height of the player and the icon bar
    const ibar = sec.querySelector('.rs-ibar');
    if (window.ResizeObserver && ibar) { const fit = () => { if (dock.offsetHeight) sec.style.setProperty('--dockh', dock.offsetHeight + 'px'); if (ibar.offsetHeight) sec.style.setProperty('--tabh', ibar.offsetHeight + 'px'); }; const ro = new ResizeObserver(fit); ro.observe(dock); ro.observe(ibar); }
    // move the page so that "node" starts just below the pinned player
    const underDock = node => window.scrollBy({ top: node.getBoundingClientRect().top - dock.offsetHeight - 8, behavior: 'smooth' }); // offsetHeight: where the player ends once it is pinned
    // a settings icon was tapped: if the top of its panel is hidden behind the player, bring it into view
    sec.querySelectorAll('.rs-ibar .rs-tab').forEach(t => click(t, () => requestAnimationFrame(() => {
      if (window.innerWidth < 1024 && dock.getBoundingClientRect().top > 1) { window.scrollBy({ top: dock.getBoundingClientRect().top, behavior: 'smooth' }); return; } // use the whole screen: slide the page title away
      const pn = sec.querySelector('.rs-panel:not([hidden])'); if (pn && pn.getBoundingClientRect().top < dock.getBoundingClientRect().bottom) underDock(pn);
    })));
    // while typing on a phone the keyboard takes half the screen: shrink the player and keep the text box right below it
    const isField = n => !!n && sec.contains(n) && n.matches('textarea, input[type=text], input[type=number]') && !n.readOnly;
    const coarse = window.matchMedia('(pointer: coarse)'), vv = window.visualViewport; let fitT = 0, kbSeen = false;
    const fitField = () => {
      const n = document.activeElement; if (!isField(n) || !sec.classList.contains('rs-typing')) return;
      const r = n.getBoundingClientRect(), top = dock.getBoundingClientRect().bottom, bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      if (r.top < top + 4 || r.bottom > bottom - 4) window.scrollBy(0, r.top - dock.offsetHeight - 8);
    };
    const fitSoon = ms => { clearTimeout(fitT); fitT = setTimeout(fitField, ms); };
    sec.addEventListener('focusin', e => { if (coarse.matches && isField(e.target)) { sec.classList.add('rs-typing'); fitSoon(350); } });
    sec.addEventListener('focusout', () => setTimeout(() => { if (!isField(document.activeElement)) { sec.classList.remove('rs-typing'); kbSeen = false; } }, 250));
    if (vv) vv.addEventListener('resize', () => {
      if (!sec.classList.contains('rs-typing')) return;
      if (vv.height < window.screen.height * 0.6) { kbSeen = true; fitSoon(80); } else if (kbSeen && vv.height > window.screen.height * 0.72) { kbSeen = false; sec.classList.remove('rs-typing'); } // keyboard closed
    });
    sec.addEventListener('pointerup', e => { if (coarse.matches && isField(e.target) && document.activeElement === e.target && !sec.classList.contains('rs-typing')) { sec.classList.add('rs-typing'); fitSoon(350); } }); // tapped again after closing the keyboard

    const tl = $('#xTl'), C = $('#xC'), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const total = () => { vplan(); const P = ST.plan[ST.plan.length - 1], Q = ST.cues[ST.cues.length - 1]; return Math.max(ST.mixed ? ST.mixed.duration : 0, Q ? Q.b : 0, P ? P.o + P.len : 0, 1); };
    const half = () => Math.max(40, Math.round(tl.clientWidth / 2));
    const msg = t => { $('#xMsg').textContent = t || ''; };
    const dirty = () => { if (window.History2) History2.recapDirty(); };
    const push = () => { X.undo.push(JSON.stringify(ST.cues)); if (X.undo.length > 60) X.undo.shift(); };
    const cueAt = t => ST.cues.findIndex(c => t >= c.a && t < c.b);
    const f1 = t => fmtT(t) + '.' + Math.floor((t % 1) * 10);
    const setIc = n => { $('#xPlay').innerHTML = '<i class="fa-solid fa-' + n + '"></i>'; };
    const xTime = () => { $('#xTime').textContent = f1(X.t) + ' / ' + fmtT(total()); };
    let ign = 0; const scrollTo = t => { ign = performance.now() + 150; tl.scrollLeft = t * X.zoom; };

    // output time -> which video piece is on screen (plan) -> source time of the video
    const planIdx = t => { const P = ST.plan; for (let i = 0; i < P.length; i++) if (t >= P[i].o && t < P[i].o + P[i].len) return i; return -1; };
    const srcAt = (i, t) => { const p = ST.plan[i]; return e2s(p.va + clamp((t - p.o) / Math.max(p.len, 1e-6), 0, 1) * (p.vb - p.va)); };
    function seekPrev(t) {
      X.t = t; let i = planIdx(t);
      if (i < 0) for (let k = ST.plan.length - 1; k >= 0; k--) if (ST.plan[k].o <= t) { i = k; t = ST.plan[k].o + ST.plan[k].len - 0.001; break; }
      if (i >= 0) { X.pi = i; const sv = srcAt(i, t); if (Math.abs(pv.currentTime - sv) > 0.02) { pv.currentTime = sv; return; } }
      drawPrev();
    }

    // ---- drawing the timeline ----
    function wave(W) {
      const cv = $('#xWave'), g = cv.getContext('2d'), cw = Math.min(W, 6000), h = 36; cv.width = cw; cv.height = h; cv.style.width = W + 'px'; g.clearRect(0, 0, cw, h);
      if (!ST.mixed) return; const d = ST.mixed.getChannelData(0), per = d.length / cw; g.fillStyle = '#ff7a2f';
      for (let x = 0; x < cw; x++) { const a = Math.floor(x * per), b = Math.min(d.length, Math.floor((x + 1) * per)), step = Math.max(1, Math.floor((b - a) / 40)); let m = 0; for (let i = a; i < b; i += step) { const v = Math.abs(d[i]); if (v > m) m = v; } const hh = Math.max(1, m * h * 0.9); g.fillRect(x, (h - hh) / 2, 1, hh); }
    }
    function handles() {
      C.querySelectorAll('.x-h').forEach(n => n.remove()); const c = ST.cues[X.sel]; if (!c) return;
      [['a', c.a], ['b', c.b]].forEach(([k, v]) => { const h = document.createElement('div'); h.className = 'x-h'; h.dataset.e = k; h.style.left = (v * X.zoom - 11) + 'px'; $('#xSub').appendChild(h); });
    }
    function placeSel() {
      const c = ST.cues[X.sel], n = C.querySelector('.x-cue.on'); if (!c || !n) return;
      n.style.left = c.a * X.zoom + 'px'; n.style.width = Math.max(2, (c.b - c.a) * X.zoom) + 'px'; const hs = C.querySelectorAll('.x-h');
      if (hs[0]) hs[0].style.left = (c.a * X.zoom - 11) + 'px'; if (hs[1]) hs[1].style.left = (c.b * X.zoom - 11) + 'px'; fields();
    }
    function fields() { const c = ST.cues[X.sel]; if (!c) return; if (document.activeElement !== $('#xA')) $('#xA').value = c.a.toFixed(2); if (document.activeElement !== $('#xB')) $('#xB').value = c.b.toFixed(2); }
    function list() {
      $('#xList').innerHTML = ST.cues.length ? ST.cues.map((c, i) => `<div class="x-li${i === X.sel ? ' on' : ''}" data-i="${i}"><b>${f1(c.a)}</b><span>${esc(c.text)}</span></div>`).join('') : '';
    }
    function draw() {
      const T = total(), z = X.zoom, W = Math.ceil(T * z); C.style.width = W + 'px'; $('#xSpL').style.width = $('#xSpR').style.width = half() + 'px';
      const stp = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find(s => s * z >= 70) || 600; let h = ''; for (let t = 0; t <= T; t += stp) h += `<span style="left:${t * z}px">${fmtT(t)}</span>`; $('#xRul').innerHTML = h;
      $('#xSub').innerHTML = ST.cues.map((c, i) => `<div class="x-cue${i === X.sel ? ' on' : ''}" data-i="${i}" style="left:${c.a * z}px;width:${Math.max(2, (c.b - c.a) * z)}px">${esc(c.text)}</div>`).join('');
      $('#xVid').innerHTML = ST.plan.map((p, i) => { const im = window.RS5 && RS5.thumb ? RS5.thumb(srcAt(i, p.o + p.len / 2)) : ''; return `<div class="x-vid" style="left:${p.o * z}px;width:${Math.max(2, p.len * z)}px${im ? `;background-image:url(${im})` : ''}"></div>`; }).join('');
      wave(W); handles(); list(); xTime();
    }
    function select(i, jump) {
      X.sel = i; const c = ST.cues[i]; $('#xSel').hidden = !c;
      C.querySelectorAll('.x-cue').forEach(n => n.classList.toggle('on', +n.dataset.i === i)); handles(); $('#xList').querySelectorAll('.x-li').forEach(n => n.classList.toggle('on', +n.dataset.i === i));
      if (c) { if (document.activeElement !== $('#xTxt')) $('#xTxt').value = c.text; fields(); const L = $('#xList'), row = L.querySelector('.x-li.on'); if (row && !X.playing) { const a = L.getBoundingClientRect(), b = row.getBoundingClientRect(); if (b.top < a.top) L.scrollTop -= a.top - b.top; else if (b.bottom > a.bottom) L.scrollTop += b.bottom - a.bottom; } }
      if (c && jump) { X.t = c.a + 0.01; scrollTo(X.t); xTime(); seekPrev(X.t); }
    }
    const redo = i => { ST.cues.sort((p, q) => p.a - q.a); draw(); select(i, false); seekPrev(X.t); dirty(); };

    // ---- scrolling = scrubbing ----
    tl.addEventListener('scroll', () => {
      if (performance.now() < ign || X.drag) return; const t = clamp(tl.scrollLeft / X.zoom, 0, total()); if (X.playing) stop();
      X.t = t; xTime(); const i = cueAt(t); if (i >= 0 && i !== X.sel) select(i, false); seekPrev(t);
    });
    C.addEventListener('click', e => { const n = e.target.closest('.x-cue'); if (n) select(+n.dataset.i, true); });
    $('#xList').addEventListener('click', e => {
      const n = e.target.closest('.x-li'); if (!n) return; if (X.playing) stop(); select(+n.dataset.i, true);
      requestAnimationFrame(() => { const r = $('#xSel').getBoundingClientRect(); if (r.top < dock.getBoundingClientRect().bottom || r.bottom > window.innerHeight - 100) underDock($('#xSel')); });
    });

    // ---- drag the two handles of the selected subtitle ----
    tl.addEventListener('pointerdown', e => { const h = e.target.closest('.x-h'); const c = ST.cues[X.sel]; if (!h || !c) return; e.preventDefault(); h.setPointerCapture(e.pointerId); X.drag = { k: h.dataset.e, x0: e.clientX, v0: c[h.dataset.e], pushed: false }; });
    tl.addEventListener('pointermove', e => {
      const d = X.drag, c = ST.cues[X.sel]; if (!d || !c) return; const dx = (e.clientX - d.x0) / X.zoom; if (!d.pushed && Math.abs(dx) > 0.02) { push(); d.pushed = true; }
      const pb = X.sel > 0 ? ST.cues[X.sel - 1].b : 0, na = X.sel < ST.cues.length - 1 ? ST.cues[X.sel + 1].a : total();
      c[d.k] = d.k === 'a' ? clamp(d.v0 + dx, pb, c.b - 0.2) : clamp(d.v0 + dx, c.a + 0.2, na); placeSel(); X.t = c[d.k] + (d.k === 'a' ? 0.01 : -0.01); xTime();
    });
    ['pointerup', 'pointercancel'].forEach(n => tl.addEventListener(n, () => { if (X.drag) { X.drag = null; dirty(); seekPrev(X.t); } }));

    // ---- edit buttons ----
    const splitText = (s, r) => {
      const u = s.includes(' ') ? s.split(/(?<= )/) : (typeof CV_BREAK !== 'undefined' ? s.split(CV_BREAK) : [...s]); if (u.length < 2) return [s, ''];
      const tg = s.length * r; let best = 1, bd = 1e9, acc = 0; for (let k = 1; k < u.length; k++) { acc += u[k - 1].length; const d = Math.abs(acc - tg); if (d < bd) { bd = d; best = k; } }
      return [u.slice(0, best).join('').trim(), u.slice(best).join('').trim()];
    };
    click($('#xSplit'), () => {
      const i = cueAt(X.t), c = ST.cues[i]; if (!c) return msg('⚠ Playhead ကို စာတန်းတစ်ခုပေါ် ထားပါ');
      if (X.t - c.a < 0.2 || c.b - X.t < 0.2) return msg('⚠ အစ/အဆုံးနဲ့ နီးလွန်းလို့ မခွဲနိုင်ပါ');
      push(); const [s1, s2] = splitText(c.text, (X.t - c.a) / (c.b - c.a)), t = X.t; ST.cues.splice(i, 1, { a: c.a, b: t, text: s1 }, { a: t, b: c.b, text: s2 }); redo(i + 1); msg(s2 ? '✓ Split လုပ်ပြီး' : '✓ Split လုပ်ပြီး — ဒုတိယအပိုင်းကို စာရိုက်ထည့်ပါ');
    });
    click($('#xMerge'), () => {
      const i = X.sel >= 0 ? X.sel : cueAt(X.t), c = ST.cues[i], n = ST.cues[i + 1]; if (!c || !n) return msg('⚠ ပေါင်းဖို့ နောက်စာတန်း မရှိပါ');
      push(); c.b = n.b; c.text = (c.text + ' ' + n.text).trim(); ST.cues.splice(i + 1, 1); redo(i); msg('✓ နောက်စာတန်းနဲ့ ပေါင်းပြီး');
    });
    click($('#xDel'), () => {
      const i = X.sel >= 0 ? X.sel : cueAt(X.t); if (!ST.cues[i]) return msg('⚠ ဖျက်မယ့် စာတန်း ရွေးပါ'); push(); ST.cues.splice(i, 1); redo(ST.cues.length ? Math.min(i, ST.cues.length - 1) : -1); msg('✓ ဖျက်ပြီး');
    });
    click($('#xAdd'), () => {
      const t = X.t; if (cueAt(t) >= 0) return msg('⚠ ဒီနေရာမှာ စာတန်းရှိပြီးသား — Split သုံးပါ'); const nx = ST.cues.find(c => c.a > t), end = Math.min(t + 2, nx ? nx.a : total());
      if (end - t < 0.3) return msg('⚠ နေရာ မလောက်ပါ'); push(); ST.cues.push({ a: t, b: end, text: 'စာသား' }); ST.cues.sort((p, q) => p.a - q.a); redo(ST.cues.findIndex(c => c.a === t)); $('#xTxt').focus(); $('#xTxt').select(); msg('✓ စာတန်းအသစ် ထည့်ပြီး');
    });
    click($('#xUndo'), () => { const p = X.undo.pop(); if (!p) return msg('Undo လုပ်စရာ မရှိပါ'); ST.cues.length = 0; ST.cues.push(...JSON.parse(p)); X.sel = Math.min(X.sel, ST.cues.length - 1); redo(X.sel); msg('✓ Undo'); });
    $('#xTxt').addEventListener('focus', () => { X.tp = false; });
    $('#xTxt').addEventListener('input', e => {
      const c = ST.cues[X.sel]; if (!c) return; if (!X.tp) { push(); X.tp = true; } c.text = e.target.value;
      const n = C.querySelector('.x-cue.on'); if (n) n.textContent = c.text; const r = $('#xList').querySelector('.x-li.on span'); if (r) r.textContent = c.text; drawPrev(); dirty();
    });
    const setAB = (k, v) => {
      const c = ST.cues[X.sel]; if (!c || !Number.isFinite(v)) return; const pb = X.sel > 0 ? ST.cues[X.sel - 1].b : 0, na = X.sel < ST.cues.length - 1 ? ST.cues[X.sel + 1].a : total();
      push(); c[k] = k === 'a' ? clamp(v, pb, c.b - 0.2) : clamp(v, c.a + 0.2, na); placeSel(); dirty(); seekPrev(clamp(X.t, c.a, c.b - 0.001));
    };
    $('#xA').addEventListener('change', e => setAB('a', parseFloat(e.target.value))); $('#xB').addEventListener('change', e => setAB('b', parseFloat(e.target.value)));
    const nudge = (k, d) => { const c = ST.cues[X.sel]; if (c) setAB(k, c[k] + d); };
    click($('#xAm'), () => nudge('a', -0.1)); click($('#xAp'), () => nudge('a', 0.1)); click($('#xBm'), () => nudge('b', -0.1)); click($('#xBp'), () => nudge('b', 0.1));
    const move = d => { const c = ST.cues[X.sel]; if (!c) return; const pb = X.sel > 0 ? ST.cues[X.sel - 1].b : 0, na = X.sel < ST.cues.length - 1 ? ST.cues[X.sel + 1].a : total(), len = c.b - c.a, a = clamp(c.a + d, pb, na - len); push(); c.a = a; c.b = a + len; placeSel(); dirty(); seekPrev(clamp(X.t, c.a, c.b - 0.001)); };
    click($('#xMm'), () => move(-0.1)); click($('#xMp'), () => move(0.1));

    // ---- SRT file: save / import / edit as text ----
    const save = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 60000); };
    const tSec = s => { const m = String(s).trim().match(/^(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000 : NaN; };
    const parse = txt => {
      const out = []; String(txt).replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n\s*\n/).forEach(b => {
        const L = b.split('\n').map(x => x.trim()).filter(Boolean), i = L.findIndex(l => l.includes('-->')); if (i < 0) return;
        const [x, y] = L[i].split('-->'), a = tSec(x), bb = tSec(y), text = L.slice(i + 1).join(' ').trim(); if (Number.isFinite(a) && Number.isFinite(bb) && bb > a && text) out.push({ a, b: bb, text });
      }); return out.sort((p, q) => p.a - q.a);
    };
    const applyCues = (arr, label) => { if (!arr.length) return msg('⚠ SRT ဖတ်မရပါ (အချိန် 00:00:01,000 --> 00:00:03,000 ပုံစံ ရှိရမယ်)'); push(); ST.cues.length = 0; ST.cues.push(...arr); redo(-1); $('#xRaw').value = x_toSrt(ST.cues); msg('✓ ' + label + ' — စာတန်း ' + arr.length + ' ခု'); };
    click($('#xDl'), () => { if (!ST.cues.length) return msg('⚠ စာတန်း မရှိပါ'); save(new Blob([x_toSrt(ST.cues)], { type: 'text/plain;charset=utf-8' }), 'subtitles-video-time.srt'); });
    click($('#xUp'), () => $('#xImp').click());
    $('#xImp').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { applyCues(parse(await f.text()), 'SRT ထည့်ပြီး'); } catch (err) { msg('⚠ ဖိုင်ဖတ်မရပါ: ' + err.message); } });
    $('#xRawD').addEventListener('toggle', () => { if ($('#xRawD').open) $('#xRaw').value = x_toSrt(ST.cues); });
    click($('#xRawRe'), () => { $('#xRaw').value = x_toSrt(ST.cues); });
    click($('#xRawOk'), () => applyCues(parse($('#xRaw').value), 'Apply လုပ်ပြီး'));
    click($('#xVid1'), () => { stop(); $('#rsFile').click(); });

    // ---- play: the voice-over drives the clock, the video follows the plan (like the final render) ----
    function stop() { X.playing = false; cancelAnimationFrame(X.raf); if (X.A) X.A.pause(); if (!pv.paused) pv.pause(); pv.muted = true; setIc('play'); }
    function loopV() {
      if (!X.playing) return; if (!gapFix(pv)) return stop();
      const t = clamp(s2e(pv.currentTime), 0, total()); X.t = t; scrollTo(t); xTime(); const c = cueAt(t); if (c >= 0 && c !== X.sel) select(c, false);
      drawPrev(); if (pv.ended || t >= total() - 0.02) return stop(); X.raf = requestAnimationFrame(loopV);
    }
    function playVideo() {
      vplan(); const t = X.t >= total() - 0.05 ? 0 : X.t; pv.muted = false; pv.playbackRate = 1; pv.currentTime = e2s(t);
      pv.play().then(() => { X.playing = true; setIc('pause'); loopV(); }).catch(err => { pv.muted = true; msg('⚠ Play မရပါ: ' + err.message); });
    }
    function loop() {
      if (!X.playing) return; const t = X.A.currentTime; X.t = t; scrollTo(t); xTime(); const i = planIdx(t), c = cueAt(t); if (c >= 0 && c !== X.sel) select(c, false);
      if (i >= 0) { X.pi = i; const p = ST.plan[i], sv = srcAt(i, t), rate = clamp((p.vb - p.va) / Math.max(p.len, 1e-6), 0.5, 3); if (Math.abs(pv.currentTime - sv) > 0.4) pv.currentTime = sv; if (pv.playbackRate !== rate) pv.playbackRate = rate; if (pv.paused) pv.play().catch(() => {}); } else if (!pv.paused) pv.pause();
      drawPrev(); if (X.A.ended || t >= total() - 0.02) return stop(); X.raf = requestAnimationFrame(loop);
    }
    click($('#xPlay'), () => {
      if (X.playing) return stop(); if (!ST.file) return msg('⚠ ဗီဒီယို အရင်ရွေးပါ — Video import ကို နှိပ်ပါ'); if (noVo()) return playVideo(); if (!ST.voUrl) return msg('⚠ Voice Over (Step 4) အရင်လုပ်ပါ');
      if (!X.A) { X.A = new Audio(); X.A.preload = 'auto'; } if (X.A._u !== ST.voUrl) { X.A.src = ST.voUrl; X.A._u = ST.voUrl; }
      X.A.currentTime = X.t >= total() - 0.05 ? 0 : X.t; X.A.play().then(() => { X.playing = true; setIc('pause'); loop(); }).catch(err => msg('⚠ Play မရပါ: ' + err.message));
    });
    const zoom = f => { X.zoom = clamp(X.zoom * f, 12, 400); draw(); scrollTo(X.t); };
    click($('#xZi'), () => zoom(1.5)); click($('#xZo'), () => zoom(1 / 1.5));

    // ---- the dual tab ----
    function show(on) {
      X.on = on; wrap.hidden = false; rh.hidden = !on; ed.hidden = !on; seg.querySelectorAll('[data-x]').forEach(n => n.classList.toggle('on', (n.dataset.x === 'e') === on)); const pcb = $('.rs-pc'); if (pcb) pcb.hidden = on; xbar.hidden = !on;
      if (!on) { stop(); drawPrev(); return; }
      if (!pv.paused) pv.pause();
      requestAnimationFrame(() => { X.t = clamp(X.t, 0, total()); draw(); select(cueAt(X.t) >= 0 ? cueAt(X.t) : (ST.cues.length ? Math.min(Math.max(X.sel, 0), ST.cues.length - 1) : -1), false); scrollTo(X.t); seekPrev(X.t); $('#xMode').textContent = noVo() ? 'Voice Over မရှိ → video ရဲ့ မူရင်းအသံ + SRT (video အချိန်) နဲ့ အလုပ်လုပ်ပါမယ်။ အောက်က Render settings ညှိပြီး Start render နှိပ်ပါ။' : 'Voice Over timeline နဲ့ အလုပ်လုပ်နေသည်';
      msg(''); });
    }
    const fromTop = () => requestAnimationFrame(() => { if (sec.getBoundingClientRect().top < 0) sec.scrollIntoView({ block: 'start' }); });
    seg.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) { show(b.dataset.x === 'e'); fromTop(); } });
    seg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const b = e.target.closest('[data-x]'); if (b) { e.preventDefault(); show(b.dataset.x === 'e'); } } });
    window.addEventListener('resize', () => { if (X.on && !ed.hidden) { draw(); scrollTo(X.t); } });
    pv.addEventListener('loadeddata', () => { if (X.on) setTimeout(() => { X.t = 0; X.sel = -1; show(true); }, 500); });
    xPage = n => { if (n !== 5) stop(); else show(true); };
    window.RS5 = { stop, thumb: null, redraw: () => { if (!X.on) return; draw(); select(X.sel, false); scrollTo(X.t); } };
  })();

  // ---- auto-save + single-player helpers (added) ----
  // Start render / Fast render နှိပ်တာနဲ့ edit လုပ်ထားတဲ့ project ကို History ထဲ ချက်ချင်း သိမ်းမယ်၊ Render ပြီးရင် Output video ကိုပါ ထပ်သိမ်းမယ်
  // (render လည်နေစဉ် tab ပိတ်သွား / crash ဖြစ်လည်း edit မပျောက်ပါ)
  // Render မစခင်: project ကို တိုက်ရိုက် သိမ်းပြီးမှ (await) render စမယ် — render လည်နေစဉ် background save နဲ့ မတိုက်အောင်
  const autoSaveNow = async why => { try { if (window.History2 && History2.add && window.RecapStudio && RecapStudio.snapshot) { const r = await RecapStudio.snapshot(); if (r) { await History2.add(r); log('💾 ' + why); } } } catch (e) { log('⚠ Auto သိမ်းမရပါ: ' + ((e && e.message) || e)); } };
  const autoSaveEdit = why => { try { if (window.History2 && History2.recapDirty) { History2.recapDirty(); log('💾 ' + why); } } catch (e) { /* History is optional */ } };
  // Output player နဲ့ အပေါ်က preview player တစ်ပြိုင်နက် မဖွင့်ဘဲ တစ်ခုပဲ ပြေးအောင် (preview ၂ ခု ထပ်မနေအောင်)
  const bindOut = vid => { vid.addEventListener('play', () => { try { if (!pv.paused) pv.pause(); } catch (e) { /* preview not ready */ } }); };
  // Start render / Fast render နှိပ်တာနဲ့ အပေါ်က edit preview ကို အလိုအလျောက် ဖျောက်မယ် (Output video တစ်ခုပဲ ကျန်အောင်)
  // Render settings ကို ပြန်ထိရင် / Render · SRT Edit tab နှိပ်ရင် / render မအောင်ရင် preview ပြန်ပေါ်မယ်
  const dockPrev = () => document.querySelector('section[data-p="5"] .rs-dock .rs-prev');
  const hidePrev = () => { try { pv.pause(); } catch (e) { /* preview not ready */ } const d = dockPrev(); if (d) d.style.display = 'none'; };
  const showPrev = () => { const d = dockPrev(); if (d && d.style.display === 'none') { d.style.display = ''; try { drawPrev(); } catch (e) { /* redraws on the next frame */ } } };
  // Output ပေါ်လာရင် ကြည့်လို့လွယ်အောင် ခေါ်ပြမယ်
  const showOut = el => { try { requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' })); } catch (e) { /* cosmetic only */ } };
  (() => {
    const sec5 = $('section[data-p="5"]'); if (!sec5) return;
    sec5.addEventListener('click', e => {
      const t = e.target; if (!e.isTrusted || !t || !t.closest || t.closest('#rsOut, #rsRender, #rsFast, #rsTurbo, #rsFastResume, #rsStopR, #rsPg')) return; // only the person's own taps
      if (t.closest('button, input, select, textarea, label, .rs-tab, .rs-tile, .x-seg > div')) showPrev(); // a tap on a setting (scrolling does not count)
    }, true);
    sec5.addEventListener('input', e => { const t = e.target; if (e.isTrusted && t && t.closest && !t.closest('#rsOut')) showPrev(); }, true);
  })();

  // ---- final render: real-time canvas + MediaRecorder; video follows the narration timeline ----
  run('#rsRender', async () => {
    if (!ST.file) return log('⚠ ဗီဒီယို မရှိပါ (Step 1)');
    await layoutJob;
    const noV = noVo(), keep = !noV && !!ST.keep, spans = keep ? speechNow(edDur() || ST.dur) : [];
    if (keep && !spans.length) throw new Error('မူရင်းစကားပြောချိန် မသိရပါ — Step 2 စာထုတ်ထားတာ ရှိမှ စကားသံကို ဖယ်နိုင်ပါမယ်');
    if (noV && !vplan()) return log('⚠ ဗီဒီယို ဖတ်လို့မရသေးပါ — ခဏစောင့်ပြီး ပြန်နှိပ်ပါ');
    if (noV) log('ℹ Voice Over မရှိ → video ရဲ့ မူရင်းအသံ' + (ST.cues.length ? ' + SRT ' + ST.cues.length + ' ခု' : ' (SRT မရှိ — စာတန်းမပါပါ)') + ' နဲ့ render လုပ်မည်');
    if (typeof MediaRecorder === 'undefined') throw new Error('ဒီ browser မှာ MediaRecorder မရှိပါ (Chrome သုံးပါ)');
    await autoSaveNow('Render မစခင် edit လုပ်ထားတဲ့ project ကို History ထဲ auto သိမ်းပြီး'); hidePrev();
    prog('Step 5 · ပြင်ဆင်နေသည်', null, 'ဖောင့် / ဗီဒီယို load လုပ်နေသည်'); pv.pause(); await loadFont(S.subFont); for (const id of new Set([...S.items.filter(x => x.type === 'text').map(x => x.font || 'def'), ...S.coverTexts.map(x => x.font)])) await loadFont(id); await document.fonts.ready; const L = { 480: 854, 720: 1280, 1080: 1920, 1440: 2560, 2160: 3840 }[S.size], [W, H] = dims(L), BR = vBits(W, H), AB = qOf().ab;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const intro = S.cover ? +S.coverDur : 0; if (intro) drawCover(g, W, H); // the very first recorded frame is the thumbnail
    const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = ST.url;
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('ဗီဒီယို ဖွင့်မရပါ')); });
    const fv = await fbvLoad(S.fbV); if (fv) fv.play().catch(() => {});
    const lav = await laLoad();
    const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume(); const dest = ac.createMediaStreamDestination();
    const vs = ac.createBufferSource(); if (ST.mixed) { vs.buffer = ST.mixed; vs.connect(dest); } const oVol = keep ? S.kBg / 100 : noV ? (S.orig > 0 ? S.orig : 1) : S.orig;
    let duck = null, duckAt = () => {};
    let og = null; if (oVol > 0 && !keep) { og = ac.createGain(); og.gain.value = oVol * volAt(v.currentTime); ac.createMediaElementSource(v).connect(og); og.connect(dest); } else if (oVol > 0) {
      const cutMode = S.kMode === 'cut'; duck = makeDuck(ac, ac.createMediaElementSource(v), dest, cutMode);
      duckAt = (src, instant) => { const lv = Math.round(oVol * volAt(src) * 1000) / 1000, talk = inSpan(spans, s2e(src)); duck(talk ? 0 : lv, talk && cutMode ? lv : 0, instant); };
    } else v.muted = true;
    if (keep) log('🔇 စကားပြောချိန် ' + spans.length + ' နေရာမှာ မူရင်းအသံ ' + (S.kMode === 'cut' && duck ? '(အလယ်အသံ) ' : '') + 'ဖယ်မည် · နောက်ခံအသံ ' + S.kBg + '%');
    let ms = null; const mf = $('#rsMusic').files[0];
    if (mf) { ms = ac.createBufferSource(); ms.buffer = await ac.decodeAudioData(await mf.arrayBuffer()); ms.loop = true; const gn = ac.createGain(); gn.gain.value = S.musicVol; ms.connect(gn); gn.connect(dest); }
    const stream = cv.captureStream(30); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: BR, audioBitsPerSecond: AB } : { videoBitsPerSecond: BR, audioBitsPerSecond: AB });
    log('Quality: ' + S.quality + ' · ' + W + '×' + H + ' · ' + (BR / 1e6).toFixed(1) + ' Mbps'); safeLsSet('neoyangon_recap_quality', S.quality);
    log('Render FPS: input ' + (ST.srcFps ? fmtFps(ST.srcFps) + ' fps' : 'မသိရ') + ' → output 30 fps (Start render ပုံသေ)'); const parts = []; rec.ondataavailable = e => { if (e.data.size) { parts.push(e.data); if (window.RS_OUT) window.RS_OUT.done += e.data.size; } };
    const plan = ST.plan, cues = ST.cues, last = plan[plan.length - 1], total = last ? last.o + last.len : 1; let pi = -1, t0 = 0, ended = false;
    let wake = null; try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* optional */ }
    const btn = $('#rsStopR'); btn.disabled = false;
    window.RS_OUT = { done: 0, total: (BR + AB) / 8 * total }; // export screen: size and speed
    let held = false; const pb = $('#rsFastResume');
    const finish = () => { if (ended) return; ended = true; if (pb) { pb.hidden = true; pb.onclick = null; } v.pause(); if (fv) fv.pause(); if (lav) lav.pause(); try { vs.stop(); ms && ms.stop(); } catch (e) { /* stopped */ } rec.stop(); };
    btn.onclick = finish; v.onended = finish; const done = new Promise(ok => { rec.onstop = ok; });
    function frame() {
      if (ended) return; if (held) return requestAnimationFrame(frame); const ot = ac.currentTime - t0;
      while (pi + 1 < plan.length && ot >= plan[pi + 1].o) { const p = plan[++pi]; v.playbackRate = clamp((p.vb - p.va) / p.len, 0.5, 3); const sv = e2s(p.va); if (Math.abs(v.currentTime - sv) > 0.6) v.currentTime = sv; }
      if (!gapFix(v)) return finish(); // skips the deleted parts; ends when the last clip ends
      if (duck) duckAt(v.currentTime);
      if (og) { const gv = oVol * volAt(v.currentTime); if (Math.abs(og.gain.value - gv) > 0.001) og.gain.setTargetAtTime(gv, ac.currentTime, 0.02); }
      if (ot > total + (keep ? 0.02 : 0.3)) return finish();
      const cu = S.sub === '1' ? cues.find(x => ot >= x.a && ot < x.b) : null;
      paint(g, W, H, v, { mirror: mirrorAt(Math.max(pi, 0)), text: cu ? cu.text : '', sel: false, t: Math.max(ot, 0), p: cu ? (ot - cu.a) / Math.max(cu.b - cu.a, 1e-6) : 0, fv, lav, la: 'live' }); prog('Step 5 · Render', clamp(ot / total, 0, 1), fmtT(Math.max(ot, 0)) + ' / ' + fmtT(total) + ' · ကျန် ' + fmtT(Math.max(total - ot, 0))); requestAnimationFrame(frame);
    }
    log('Render စတင်ပြီ — စာမျက်နှာကို မပိတ်ပါနဲ့'); rec.start(1000);
    t0 = ac.currentTime + 0.15 + intro; if (ST.mixed) vs.start(t0); ms && ms.start(t0 - intro); // narration waits for the thumbnail; music starts with it
    if (intro || keep) { // same-length mode: the video must start together with the narration, not 0.15 s before it
      if (keep) { if (!gapFix(v)) finish(); duckAt(v.currentTime, true); }
      if (plan.length && Math.abs(v.currentTime - e2s(plan[0].va)) > 0.6) v.currentTime = e2s(plan[0].va);
      await new Promise(ok => { const hold = () => { if (ended || ac.currentTime >= t0) return ok(); if (intro) { drawCover(g, W, H); prog('Step 5 · Thumbnail ထည့်နေသည်', null, intro + 's'); } else paint(g, W, H, v, { mirror: mirrorAt(0), text: '', sel: false, t: 0, fv, lav, la: 'live' }); requestAnimationFrame(hold); }; hold(); });
    }
    if (!ended) { await v.play(); frame(); }
    if (!ended && pb && rec.pause) {
      const side = [fv, lav].filter(Boolean);
      pb.innerHTML = '<i class="fa-solid fa-pause"></i> Pause'; pb.hidden = false;
      pb.onclick = async () => {
        if (ended) return; held = !held; pb.innerHTML = held ? '<i class="fa-solid fa-forward"></i> Resume' : '<i class="fa-solid fa-pause"></i> Pause';
        if (held) { rec.pause(); v.pause(); side.forEach(x => x.pause()); await ac.suspend(); log('⏸ ခဏရပ်ထားသည်'); }
        else { await ac.resume(); if (ended) return; await v.play().catch(() => {}); side.forEach(x => x.play().catch(() => {})); rec.resume(); log('▶ Resume'); }
      };
    }
    await done; if (fv) { try { fv.pause(); fv.removeAttribute('src'); fv.load(); } catch (e) { /* gone */ } } if (lav) { try { lav.pause(); lav.removeAttribute('src'); lav.load(); } catch (e) { /* gone */ } } if (wake) wake.release(); ac.close(); btn.disabled = true; prog('Step 5 · ဖိုင် ပြင်ဆင်နေသည်', null, 'ဗီဒီယိုကို ပေါင်းစည်းနေသည်');
    const type = rec.mimeType || mime || 'video/webm', ext = type.includes('mp4') ? 'mp4' : 'webm'; let vblob = new Blob(parts, { type: type.split(';')[0] });
    if (!vblob.size) throw new Error('Render ထွက်လာတဲ့ဖိုင် ဗလာဖြစ်နေသည် — ပြန်ကြိုးစားပါ');
    if (ext === 'mp4') { // Chrome's recorder writes a fragmented MP4 -> VN / CapCut read a wrong (very short) duration; rewrite it as a normal MP4
      try { const fixed = await fixMp4(vblob); if (fixed && fixed.size) { vblob = fixed; log('✓ MP4 ကို VN / CapCut ဖတ်လို့ရအောင် ပြင်ပြီး'); } }
      catch (err) { log('⚠ MP4 ပြင်မရပါ (' + ((err && err.message) || err) + ') — မူရင်းဖိုင်ကို သုံးမည်'); }
    } else log('⚠ ဒီ browser က WebM ပဲ ထုတ်ပေးတယ် — VN / CapCut မှာ duration မှားနိုင်ပါတယ် (Chrome ကို update လုပ်ပါ)');
    if (ST.outUrl) URL.revokeObjectURL(ST.outUrl); ST.outUrl = URL.createObjectURL(vblob);
    const out = $('#rsOut'); out.innerHTML = ''; const pvid = document.createElement('video'); pvid.controls = true; pvid.playsInline = true; if (intro) pvid.poster = coverCanvas(640).toDataURL('image/jpeg', 0.85); pvid.src = ST.outUrl; out.appendChild(pvid); bindOut(pvid); showOut(out);
    const lk = document.createElement('div'); lk.className = 'rs-links'; out.appendChild(lk);
    dlBtn(lk, 'ဗီဒီယို ဒေါင်းလုဒ် (.' + ext + ')', () => vblob, (SUBS() ? 'subtitled.' : 'recap.') + ext);
    if (!noV) dlBtn(lk, 'SRT ဒေါင်းလုဒ်', () => new Blob([rebuildSrt(ST.subs, { preserveIndex: true })], { type: 'text/plain;charset=utf-8' }), 'translated.srt');
    if (ST.cues.length) dlBtn(lk, 'SRT (ဗီဒီယိုအချိန်) ဒေါင်းလုဒ်', () => new Blob([x_toSrt(ST.cues)], { type: 'text/plain;charset=utf-8' }), 'subtitles-video-time.srt');
    mark(5); autoSaveEdit('Output video ကို History ထဲ auto သိမ်းနေသည်'); prog('Step 5 · Render ✓', 1, (vblob.size / 1048576).toFixed(1) + ' MB'); log('✓ Render ပြီး');
  });

  // ---- Fast render (beta): WebCodecs (VideoEncoder + AudioEncoder) + mp4-muxer. NOT real-time: frames are encoded as soon as they are painted. ----
  // The old "Start render" above is untouched. Anything that goes wrong here (no WebCodecs / no AAC encoder / muxer not loadable / out of memory ...) falls back to it automatically.
  const FAST = { fps: 30, boost: 2, sr: 44100, mux: ['https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js', 'https://unpkg.com/mp4-muxer@5.1.3/build/mp4-muxer.js'] };
  const TURBO_MIN_FPS = 120; // Turbo render is used only when the decoder speed test shows at least this many pictures a second (otherwise Fast render is faster)
  const FASTCTL = { userStop: false, late: false, cancel: null, pvUrl: null, tr: null }; // userStop = Stop was pressed while the pictures were made · cancel = abort the sound / finishing part
  let fastMux = null;
  async function fastLoadMuxer() {
    if (fastMux) return fastMux; if (window.Mp4Muxer && window.Mp4Muxer.Muxer) return (fastMux = window.Mp4Muxer);
    let last = null;
    for (const u of FAST.mux) {
      try {
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000); let txt; try { const r = await fetch(u, { signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); txt = await r.text(); } finally { clearTimeout(tm); }
        const m = new Function(txt + '\n;return typeof Mp4Muxer !== "undefined" ? Mp4Muxer : (window.Mp4Muxer || null);')();
        if (m && m.Muxer && m.ArrayBufferTarget) return (fastMux = m);
      } catch (e) { last = e; }
    }
    throw new Error('mp4-muxer load မရပါ (' + ((last && last.message) || last) + ')');
  }
  async function fastPickCodecs(W, H, BR, AB) {
    if (!window.VideoEncoder || !window.AudioEncoder || !window.VideoFrame || !window.AudioData) throw new Error('ဒီ browser မှာ WebCodecs မရှိပါ');
    if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) throw new Error('ဒီ browser မှာ requestVideoFrameCallback မရှိပါ');
    const big = W * H > 1280 * 736, names = FAST.fps > 30 ? ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a'] : big ? ['avc1.640028', 'avc1.4d0028', 'avc1.42002a'] : ['avc1.64001f', 'avc1.4d001f', 'avc1.42001f']; // 50 / 60 fps needs H.264 level 4.2
    // above Full HD (1440p / 4K) H.264 needs level 5.0 / 5.1 / 5.2, picked from the picture size and fps
    if (W * H > 1920 * 1088) { const mbs = Math.ceil(W / 16) * Math.ceil(H / 16), lv = mbs <= 22080 && mbs * FAST.fps <= 589824 ? '32' : mbs * FAST.fps <= 983040 ? '33' : '34'; names.splice(0, names.length, 'avc1.6400' + lv, 'avc1.4d00' + lv, 'avc1.4200' + lv); }
    let vcfg = null;
    for (const codec of names) { const c = { codec, width: W, height: H, bitrate: BR, framerate: FAST.fps, avc: { format: 'avc' } }; try { const r = await VideoEncoder.isConfigSupported(c); if (r && r.supported) { vcfg = c; break; } } catch (e) { /* try the next profile */ } }
    if (!vcfg) throw new Error('H.264 encoder မရပါ (' + W + '×' + H + ')');
    const acfg = { codec: 'mp4a.40.2', sampleRate: FAST.sr, numberOfChannels: 2, bitrate: AB}; let ok = false; try { const r = await AudioEncoder.isConfigSupported(acfg); ok = !!(r && r.supported); } catch (e) { /* no */ }
    if (!ok) throw new Error('AAC audio encoder မရပါ');
    return { vcfg, acfg };
  }
  // ---- Turbo render: the H.264 ENCODER is half of the work (the video decoder is the other half), so its settings are speed-tested too ----
  // A short run on made-up moving pictures (the same size as the output) with each setting; the fastest one is used. The setting that was used until now
  // ('quality') stays unless another one is clearly faster (15 % or more). Anything that fails here just keeps the old setting.
  async function turboPickEncoder(vcfg, W, H, FPS) {
    const opts = [['quality', {}], ['realtime', { latencyMode: 'realtime' }], ['hardware+realtime', { latencyMode: 'realtime', hardwareAcceleration: 'prefer-hardware' }], ['software+realtime', { latencyMode: 'realtime', hardwareAcceleration: 'prefer-software' }]];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const draw = i => { // a moving gradient + many small blocks: not a flat picture, so the encoder has real work to do
      const x = (i * 29) % W, gr = g.createLinearGradient(x, 0, W - x, H); gr.addColorStop(0, '#2a5bd7'); gr.addColorStop(0.5, '#d72a8e'); gr.addColorStop(1, '#27c4a0'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      let r = 12345 + i * 7; const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
      for (let k = 0; k < 90; k++) { g.fillStyle = 'rgba(' + ((rnd() * 255) | 0) + ',' + ((rnd() * 255) | 0) + ',' + ((rnd() * 255) | 0) + ',0.6)'; g.fillRect(rnd() * W, rnd() * H, 8 + rnd() * W * 0.18, 8 + rnd() * H * 0.08); }
    };
    const run = async o => {
      const cfg = Object.assign({}, vcfg, o); let sup = null;
      try { sup = await VideoEncoder.isConfigSupported(cfg); } catch (e) { sup = null; }
      if (!sup || !sup.supported) return -1;
      let outs = 0, t2 = 0, err = null; const N = 60, enc = new VideoEncoder({ output: () => { outs++; t2 = performance.now(); }, error: e => { err = e; } });
      try {
        enc.configure(cfg); const t0 = performance.now();
        for (let i = 0; i < N && !err && performance.now() - t0 < 9000; i++) {
          draw(i); const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i === 0 }); f.close();
          while (enc.encodeQueueSize > 4 && !err && performance.now() - t0 < 9000) await new Promise(r => setTimeout(r, 3));
        }
        await Promise.race([enc.flush(), new Promise(r => setTimeout(r, 5000))]).catch(() => {});
        return !err && outs > 10 ? outs * 1000 / Math.max(t2 - t0, 1) : 0;
      } catch (e) { return 0; } finally { try { enc.close(); } catch (e) { /* closed */ } }
    };
    const tried = []; let best = null;
    for (const [nm, o] of opts) {
      if (best && best.fps >= 100) break; // the encoder is not what holds the render back
      let fps = 0; try { fps = await run(o); } catch (e) { fps = 0; }
      if (fps < 0) continue; // this setting is not offered by the browser
      tried.push(nm + ' ' + Math.round(fps) + ' fps');
      if (!best || fps > best.fps * 1.15) best = { nm, o, fps };
    }
    if (!best || !best.fps) return { cfg: vcfg, name: 'quality', fps: 0, tried };
    return { cfg: Object.assign({}, vcfg, best.o), name: best.nm, fps: best.fps, tried };
  }
  // ---- Fast render: a long video that uses its ORIGINAL sound (a movie, 2-3 hours) ----
  // decodeAudioData() has to hold the whole sound in memory (2-3 hours = several GB), so for a long video the sound is read straight out of the
  // MP4 / MOV file instead: the sample table comes from the "moov" box, and only the piece of AAC sound that one 60 s output window needs is
  // decoded (WebCodecs AudioDecoder). Only MP4 / MOV / M4V / M4A with plain AAC sound works here. Anything else throws, and Fast render then
  // refuses a too-long video exactly like before.
  const fastMp4 = (() => {
    const T = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3)), U32 = (d, o) => d.getUint32(o), U16 = (d, o) => d.getUint16(o);
    const U64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4), I64 = (d, o) => d.getInt32(o) * 4294967296 + d.getUint32(o + 4);
    const FREQ = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    const readAt = async (file, a, n) => new DataView(await file.slice(a, a + n).arrayBuffer());
    function kids(d, a, b) { // the boxes between a and b: { t: type, b: start of the body, e: end }
      const out = []; let p = a;
      while (p + 8 <= b) {
        let size = U32(d, p), hdr = 8; const t = T(d, p + 4);
        if (size === 1) { if (p + 16 > b) break; size = U64(d, p + 8); hdr = 16; } else if (size === 0) size = b - p;
        if (size < hdr || p + size > b) break;
        out.push({ t, b: p + hdr, e: p + size }); p += size;
      }
      return out;
    }
    async function findMoov(file) { // top-level boxes only (ftyp, free, mdat, moov ...): a handful of tiny reads, the big mdat is jumped over
      let p = 0;
      while (p + 8 <= file.size) {
        const h = await readAt(file, p, 16); let size = U32(h, 0), hdr = 8; const t = T(h, 4);
        if (size === 1) { size = U64(h, 8); hdr = 16; } else if (size === 0) size = file.size - p;
        if (size < hdr) break;
        if (t === 'moov') { if (size > 300 * 1048576) throw new Error('moov box ကြီးလွန်းသည်'); return { d: await readAt(file, p, size), a: hdr, b: size }; }
        p += size;
      }
      throw new Error('moov box မတွေ့ပါ (MP4 / MOV မဟုတ်ဘူး)');
    }
    function esds(d, a, b) { // ES descriptor -> decoder config -> AudioSpecificConfig
      let p = a, asc = null, oti = 0;
      const len = () => { let n = 0, c = 0; do { c = d.getUint8(p++); n = n * 128 + (c & 0x7f); } while ((c & 0x80) && p < b); return n; };
      while (p < b) {
        const t = d.getUint8(p++), n = len(), end = p + n;
        if (t === 0x03) { p += 2; const fl = d.getUint8(p++); if (fl & 0x80) p += 2; if (fl & 0x40) p += d.getUint8(p) + 1; if (fl & 0x20) p += 2; continue; } // go inside
        if (t === 0x04) { oti = d.getUint8(p); p += 13; continue; } // go inside
        if (t === 0x05) { asc = new Uint8Array(d.buffer, d.byteOffset + p, n).slice(); p = end; continue; }
        p = end;
      }
      return { asc, oti };
    }
    function ascInfo(asc) {
      let pos = 0; const bits = n => { let v = 0; for (let i = 0; i < n; i++) { v = v * 2 + ((asc[pos >> 3] >> (7 - (pos & 7))) & 1); pos++; } return v; };
      let aot = bits(5); if (aot === 31) aot = 32 + bits(6);
      const fi = bits(4), sr = fi === 15 ? bits(24) : FREQ[fi], cc = bits(4);
      return { aot, sr, ch: cc === 7 ? 8 : cc };
    }
    // -> { n, off, size, pts, end, cfg }: for every AAC frame: where it is in the file, how big, and its time (seconds, edit list applied)
    async function index(file) {
      const { d, a, b } = await findMoov(file), find = (l, t) => l.find(x => x.t === t), moov = kids(d, a, b), mvhd = find(moov, 'mvhd');
      if (!mvhd) throw new Error('mvhd မရှိပါ');
      const mvTs = U32(d, mvhd.b + (d.getUint8(mvhd.b) === 1 ? 20 : 12));
      for (const trak of moov.filter(x => x.t === 'trak')) {
        const tk = kids(d, trak.b, trak.e), mdia = find(tk, 'mdia'); if (!mdia) continue;
        const md = kids(d, mdia.b, mdia.e), hdlr = find(md, 'hdlr'), mdhd = find(md, 'mdhd'), minf = find(md, 'minf');
        if (!hdlr || !mdhd || !minf || T(d, hdlr.b + 8) !== 'soun') continue;
        const ts = U32(d, mdhd.b + (d.getUint8(mdhd.b) === 1 ? 20 : 12)), stbl = find(kids(d, minf.b, minf.e), 'stbl'); if (!stbl) continue;
        const st = kids(d, stbl.b, stbl.e), stsd = find(st, 'stsd'), stts = find(st, 'stts'), stsc = find(st, 'stsc'), stsz = find(st, 'stsz'), stco = find(st, 'stco') || find(st, 'co64');
        if (!stsd || !stts || !stsc || !stsz || !stco) throw new Error('အသံ sample table မစုံပါ (fragmented MP4 ဖြစ်နိုင်သည်)');
        // ---- the sound format: must be plain AAC ('mp4a') ----
        const e0 = stsd.b + 8, fmt = T(d, e0 + 4); if (fmt !== 'mp4a') throw new Error('အသံ format = ' + fmt.trim() + ' (AAC မဟုတ်ပါ)');
        const ver = U16(d, e0 + 16), chStsd = U16(d, e0 + 24), eEnd = e0 + U32(d, e0), sub = kids(d, e0 + (ver === 1 ? 52 : ver === 2 ? 72 : 36), eEnd);
        let ex = find(sub, 'esds'); if (!ex) { const wv = find(sub, 'wave'); if (wv) ex = find(kids(d, wv.b, wv.e), 'esds'); }
        if (!ex) throw new Error('esds မတွေ့ပါ');
        const { asc, oti } = esds(d, ex.b + 4, ex.e); if (!asc || !asc.length) throw new Error('AAC config မတွေ့ပါ'); if (oti && oti !== 0x40) throw new Error('အသံ AAC မဟုတ်ပါ (type ' + oti + ')');
        const ai = ascInfo(asc), ch = ai.ch || chStsd; if (!ai.sr || !ch) throw new Error('AAC config ဖတ်မရပါ');
        // ---- sample table ----
        const sSize = U32(d, stsz.b + 4), n = U32(d, stsz.b + 8); if (!n || n > 6e6) throw new Error('အသံ frame အရေအတွက် မမှန်ပါ');
        const size = new Uint32Array(n); if (sSize) size.fill(sSize); else for (let i = 0; i < n; i++) size[i] = U32(d, stsz.b + 12 + 4 * i);
        const dts = new Float64Array(n); { const ne = U32(d, stts.b + 4); let i = 0, t = 0; for (let k = 0; k < ne && i < n; k++) { const c = U32(d, stts.b + 8 + 8 * k), dl = U32(d, stts.b + 12 + 8 * k); for (let j = 0; j < c && i < n; j++) { dts[i++] = t; t += dl; } } if (i < n) throw new Error('stts မစုံပါ'); }
        const nr = U32(d, stsc.b + 4), fc = new Uint32Array(nr), spc = new Uint32Array(nr); for (let k = 0; k < nr; k++) { fc[k] = U32(d, stsc.b + 8 + 12 * k); spc[k] = U32(d, stsc.b + 12 + 12 * k); }
        const nc = U32(d, stco.b + 4), big = stco.t === 'co64', chunkAt = i => big ? U64(d, stco.b + 8 + 8 * i) : U32(d, stco.b + 8 + 4 * i), off = new Float64Array(n);
        { let si = 0, ri = 0; for (let ci = 0; ci < nc && si < n; ci++) { while (ri + 1 < nr && fc[ri + 1] <= ci + 1) ri++; let o = chunkAt(ci); for (let k = 0; k < spc[ri] && si < n; k++) { off[si] = o; o += size[si]; si++; } } if (si < n) throw new Error('chunk table မစုံပါ'); }
        // ---- edit list: where the sound really starts on the video's time line (the video element obeys it too) ----
        let mediaStart = 0, pres0 = 0; const edts = find(tk, 'edts'), elst = edts && find(kids(d, edts.b, edts.e), 'elst');
        if (elst) {
          const v1 = d.getUint8(elst.b) === 1, ne = U32(d, elst.b + 4); let p = elst.b + 8, pt = 0;
          for (let k = 0; k < ne; k++) {
            const seg = v1 ? U64(d, p) : U32(d, p), mt = v1 ? I64(d, p + 8) : d.getInt32(p + 4); p += v1 ? 20 : 12;
            if (mt === -1) pt += seg / (mvTs || 1); else { mediaStart = mt / ts; pres0 = pt; break; }
          }
        }
        const pts = new Float64Array(n); for (let i = 0; i < n; i++) pts[i] = dts[i] / ts - mediaStart + pres0;
        const fdur = n > 1 ? (pts[n - 1] - pts[0]) / (n - 1) : 1024 / ai.sr;
        return { n, off, size, pts, end: pts[n - 1] + fdur, cfg: { codec: 'mp4a.40.' + ai.aot, sampleRate: ai.sr, numberOfChannels: ch, description: asc } };
      }
      throw new Error('အသံ track မတွေ့ပါ');
    }
    // -> { duration, get(m0, m1) }: get() decodes just that stretch of the original sound (video time, seconds) -> { buf: AudioBuffer, t0: video time of its first sample }
    async function open(file) {
      if (!window.AudioDecoder || !window.EncodedAudioChunk || !window.AudioData || !window.AudioBuffer) throw new Error('ဒီ browser မှာ AudioDecoder မရှိပါ');
      const ix = await index(file), sup = await AudioDecoder.isConfigSupported(ix.cfg); if (!sup || !sup.supported) throw new Error('ဒီ browser မှာ ' + ix.cfg.codec + ' decoder မရပါ');
      const at = t => { let lo = 0, hi = ix.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ix.pts[m] <= t) lo = m; else hi = m - 1; } return lo; }; // last frame that starts at or before t
      const api = {
        duration: ix.end,
        async get(m0, m1) {
          m0 = Math.max(m0, 0); const i0 = Math.max(0, at(m0) - 2), i1 = Math.min(ix.n - 1, at(Math.max(m1, m0)) + 2); // 2 frames before: the decoder needs them to warm up
          const parts = []; let err = null, ch = 0, fs = 0;
          const dec = new AudioDecoder({
            output: ad => { try { const c = ad.numberOfChannels, nf = ad.numberOfFrames, pl = []; for (let k = 0; k < c; k++) { const f = new Float32Array(nf); ad.copyTo(f, { planeIndex: k, format: 'f32-planar' }); pl.push(f); } parts.push({ ts: ad.timestamp / 1e6 - 1, nf, pl }); ch = c; fs = ad.sampleRate; } catch (e) { err = e; } finally { ad.close(); } },
            error: e => { err = e; }
          });
          try {
            dec.configure(ix.cfg);
            for (let i = i0; i <= i1;) { // frames that sit side by side in the file are read with ONE read
              let j = i; while (j < i1 && ix.off[j] + ix.size[j] === ix.off[j + 1] && ix.off[j + 1] + ix.size[j + 1] - ix.off[i] < 4 * 1048576) j++;
              const start = ix.off[i], bytes = new Uint8Array(await file.slice(start, ix.off[j] + ix.size[j]).arrayBuffer());
              for (let k = i; k <= j; k++) { const o = ix.off[k] - start; dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round((ix.pts[k] + 1) * 1e6), data: bytes.subarray(o, o + ix.size[k]) })); }
              if (err) throw err; while (dec.decodeQueueSize > 120 && !err) await new Promise(r => setTimeout(r, 2));
              i = j + 1;
            }
            await dec.flush(); if (err) throw err;
          } finally { try { dec.state !== 'closed' && dec.close(); } catch (e) { /* closed */ } }
          if (!parts.length) throw new Error('အသံ decode လုပ်လို့ frame မထွက်ပါ');
          parts.sort((x, y) => x.ts - y.ts); let total = 0; parts.forEach(x => { total += x.nf; });
          const buf = new AudioBuffer({ numberOfChannels: ch, length: total, sampleRate: fs }); let p = 0;
          parts.forEach(x => { for (let k = 0; k < ch; k++) buf.copyToChannel(x.pl[k], k, p); p += x.nf; });
          return { buf, t0: parts[0].ts };
        }
      };
      const probe = await api.get(0, 1); if (!probe.buf.length) throw new Error('အသံ test decode မအောင်မြင်ပါ'); // fail NOW (before the pictures take hours), not at the end
      return api;
    }
    async function videoFps(file) { // average frame rate of the first video track = samples / seconds, from its 'stts' table (0 = could not read it)
      const { d, a, b } = await findMoov(file), find = (l, t) => l.find(x => x.t === t);
      for (const trak of kids(d, a, b).filter(x => x.t === 'trak')) {
        const mdia = find(kids(d, trak.b, trak.e), 'mdia'); if (!mdia) continue;
        const md = kids(d, mdia.b, mdia.e), hdlr = find(md, 'hdlr'), mdhd = find(md, 'mdhd'), minf = find(md, 'minf');
        if (!hdlr || !mdhd || !minf || T(d, hdlr.b + 8) !== 'vide') continue;
        const ts = U32(d, mdhd.b + (d.getUint8(mdhd.b) === 1 ? 20 : 12)), stbl = find(kids(d, minf.b, minf.e), 'stbl'); if (!stbl || !ts) continue;
        const stts = find(kids(d, stbl.b, stbl.e), 'stts'); if (!stts) continue;
        const ne = U32(d, stts.b + 4); let n = 0, dur = 0;
        for (let k = 0; k < ne; k++) { const c = U32(d, stts.b + 8 + 8 * k), dl = U32(d, stts.b + 12 + 8 * k); n += c; dur += c * dl; }
        if (n > 1 && dur > 0) return n * ts / dur;
      }
      return 0;
    }
    // Direct copy of the original AAC sound: the frames are read out of the file and handed to the MP4 writer unchanged (no decode, no mixing, no sound encoder).
    // add(data, timestampUs, durationUs, meta) is called for every frame up to endSec; returns how far the sound reaches (seconds).
    async function copy(file, ix, endSec, add, tick) {
      let i = 0, first = true, reach = 0; while (i < ix.n && ix.pts[i] < -0.001) i++; // the encoder's priming frames sit before 0:00
      while (i < ix.n && ix.pts[i] < endSec) {
        let j = i; while (j < ix.n - 1 && ix.off[j] + ix.size[j] === ix.off[j + 1] && ix.off[j + 1] + ix.size[j + 1] - ix.off[i] < 4 * 1048576) j++;
        const start = ix.off[i], want = ix.off[j] + ix.size[j] - start, bytes = new Uint8Array(await file.slice(start, start + want).arrayBuffer());
        if (bytes.length !== want) throw new Error('အသံကို ဖိုင်ထဲက ဖတ်တာ မပြည့်ပါ');
        for (let k = i; k <= j && ix.pts[k] < endSec; k++) {
          const o = ix.off[k] - start, dur = (k + 1 < ix.n ? ix.pts[k + 1] : ix.end) - ix.pts[k];
          add(bytes.subarray(o, o + ix.size[k]), Math.round(ix.pts[k] * 1e6), Math.round(dur * 1e6), first ? { decoderConfig: ix.cfg } : undefined);
          first = false; reach = ix.pts[k] + dur;
        }
        i = j + 1; await tick(reach);
      }
      return reach;
    }
    return { index, open, videoFps, copy };
  })();
  // ---- Turbo render: the video pictures are read straight out of the MP4 / MOV file (H.264) and decoded one after another with VideoDecoder ----
  // Fast render plays the <video> element faster than real time, so it can only paint a picture when the screen presents one (about 60 a second).
  // Turbo render never waits for the screen: the frames come out of the phone's video decoder as fast as it can make them, every frame is painted
  // (subtitle, logo, frame ...) and encoded at once. The sample table comes from the "moov" box (same idea as fastMp4 above, but for the video track).
  // Anything this cannot read (not H.264, a rotated / flipped video, a fragmented MP4, no VideoDecoder ...) throws, and Turbo render then hands over to Fast render.
  const turboMp4 = (() => {
    const T = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3)), U32 = (d, o) => d.getUint32(o), U16 = (d, o) => d.getUint16(o);
    const U64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4), I64 = (d, o) => d.getInt32(o) * 4294967296 + d.getUint32(o + 4);
    const readAt = async (file, a, n) => new DataView(await file.slice(a, a + n).arrayBuffer());
    function kids(d, a, b) { // the boxes between a and b: { t: type, b: start of the body, e: end }
      const out = []; let p = a;
      while (p + 8 <= b) {
        let size = U32(d, p), hdr = 8; const t = T(d, p + 4);
        if (size === 1) { if (p + 16 > b) break; size = U64(d, p + 8); hdr = 16; } else if (size === 0) size = b - p;
        if (size < hdr || p + size > b) break;
        out.push({ t, b: p + hdr, e: p + size }); p += size;
      }
      return out;
    }
    async function findMoov(file) { // top-level boxes only: a handful of tiny reads, the big mdat is jumped over
      let p = 0;
      while (p + 8 <= file.size) {
        const h = await readAt(file, p, 16); let size = U32(h, 0), hdr = 8; const t = T(h, 4);
        if (size === 1) { size = U64(h, 8); hdr = 16; } else if (size === 0) size = file.size - p;
        if (size < hdr) break;
        if (t === 'moov') { if (size > 300 * 1048576) throw new Error('moov box ကြီးလွန်းသည်'); return { d: await readAt(file, p, size), a: hdr, b: size }; }
        p += size;
      }
      throw new Error('moov box မတွေ့ပါ (MP4 / MOV မဟုတ်ဘူး)');
    }
    // -> { n, off, size, pts, key, keys, cfg, fd }: for every video sample (in file = decode order): where it is in the file, how big, its picture time
    // (seconds, edit list applied = the same time the <video> element reports), whether it is a key frame; cfg = the VideoDecoder config
    async function index(file) {
      const { d, a, b } = await findMoov(file), find = (l, t) => l.find(x => x.t === t), moov = kids(d, a, b), mvhd = find(moov, 'mvhd');
      if (!mvhd) throw new Error('mvhd မရှိပါ');
      const mvTs = U32(d, mvhd.b + (d.getUint8(mvhd.b) === 1 ? 20 : 12));
      for (const trak of moov.filter(x => x.t === 'trak')) {
        const tk = kids(d, trak.b, trak.e), mdia = find(tk, 'mdia'); if (!mdia) continue;
        const md = kids(d, mdia.b, mdia.e), hdlr = find(md, 'hdlr'), mdhd = find(md, 'mdhd'), minf = find(md, 'minf');
        if (!hdlr || !mdhd || !minf || T(d, hdlr.b + 8) !== 'vide') continue;
        const ts = U32(d, mdhd.b + (d.getUint8(mdhd.b) === 1 ? 20 : 12)), stbl = find(kids(d, minf.b, minf.e), 'stbl'); if (!stbl || !ts) continue;
        // a rotated / flipped video (phone video shot upright): the <video> element turns it by itself but decoded frames are not turned
        const tkhd = find(tk, 'tkhd');
        if (tkhd) { const mo = tkhd.b + (d.getUint8(tkhd.b) === 1 ? 52 : 40), mx = k => d.getInt32(mo + 4 * k) / 65536; if (Math.abs(mx(0) - 1) > 0.001 || Math.abs(mx(4) - 1) > 0.001 || Math.abs(mx(1)) > 0.001 || Math.abs(mx(3)) > 0.001) throw new Error('ဗီဒီယိုကို လှည့် / ပြောင်းပြန် ထားတာမို့ (rotation)'); }
        const st = kids(d, stbl.b, stbl.e), stsd = find(st, 'stsd'), stts = find(st, 'stts'), ctts = find(st, 'ctts'), stss = find(st, 'stss'), stsc = find(st, 'stsc'), stsz = find(st, 'stsz'), stco = find(st, 'stco') || find(st, 'co64');
        if (!stsd || !stts || !stsc || !stsz || !stco) throw new Error('ဗီဒီယို sample table မစုံပါ (fragmented MP4 ဖြစ်နိုင်သည်)');
        // ---- the picture format: must be H.264 ('avc1' / 'avc3' with an avcC box) ----
        const e0 = stsd.b + 8, fmt = T(d, e0 + 4); if (fmt !== 'avc1' && fmt !== 'avc3') throw new Error('ဗီဒီယို format = ' + fmt.trim() + ' (H.264 မဟုတ်ပါ)');
        const eEnd = e0 + U32(d, e0), w0 = U16(d, e0 + 32), h0 = U16(d, e0 + 34), sub = kids(d, e0 + 86, eEnd), ac = find(sub, 'avcC');
        if (!ac || ac.e - ac.b < 7) throw new Error('avcC မတွေ့ပါ'); if (!w0 || !h0) throw new Error('ဗီဒီယို အရွယ်အစား ဖတ်မရပါ');
        const pa = find(sub, 'pasp'); if (pa && U32(d, pa.b) !== U32(d, pa.b + 4)) throw new Error('pixel aspect ratio မတူလို့');
        const cfg = { codec: 'avc1.' + [1, 2, 3].map(k => d.getUint8(ac.b + k).toString(16).padStart(2, '0')).join(''), codedWidth: w0, codedHeight: h0, description: new Uint8Array(d.buffer, d.byteOffset + ac.b, ac.e - ac.b).slice() };
        // ---- sample table ----
        const sSize = U32(d, stsz.b + 4), n = U32(d, stsz.b + 8); if (!n || n > 3e6) throw new Error('ဗီဒီယို frame အရေအတွက် မမှန်ပါ');
        const size = new Uint32Array(n); if (sSize) size.fill(sSize); else for (let i = 0; i < n; i++) size[i] = U32(d, stsz.b + 12 + 4 * i);
        const dts = new Float64Array(n); { const ne = U32(d, stts.b + 4); let i = 0, t = 0; for (let k = 0; k < ne && i < n; k++) { const c = U32(d, stts.b + 8 + 8 * k), dl = U32(d, stts.b + 12 + 8 * k); for (let j = 0; j < c && i < n; j++) { dts[i++] = t; t += dl; } } if (i < n) throw new Error('stts မစုံပါ'); }
        const cto = new Float64Array(n); if (ctts) { const ne = U32(d, ctts.b + 4); let i = 0; for (let k = 0; k < ne && i < n; k++) { const c = U32(d, ctts.b + 8 + 8 * k), o = d.getInt32(ctts.b + 12 + 8 * k); for (let j = 0; j < c && i < n; j++) cto[i++] = o; } }
        const key = new Uint8Array(n); if (stss) { const ne = U32(d, stss.b + 4); for (let k = 0; k < ne; k++) { const s = U32(d, stss.b + 8 + 4 * k) - 1; if (s >= 0 && s < n) key[s] = 1; } } else key.fill(1);
        if (!key[0]) throw new Error('ပထမ frame က key frame မဟုတ်ပါ');
        const nr = U32(d, stsc.b + 4), fc = new Uint32Array(nr), spc = new Uint32Array(nr); for (let k = 0; k < nr; k++) { fc[k] = U32(d, stsc.b + 8 + 12 * k); spc[k] = U32(d, stsc.b + 12 + 12 * k); }
        const nc = U32(d, stco.b + 4), big = stco.t === 'co64', chunkAt = i => big ? U64(d, stco.b + 8 + 8 * i) : U32(d, stco.b + 8 + 4 * i), off = new Float64Array(n);
        { let si = 0, ri = 0; for (let ci = 0; ci < nc && si < n; ci++) { while (ri + 1 < nr && fc[ri + 1] <= ci + 1) ri++; let o = chunkAt(ci); for (let k = 0; k < spc[ri] && si < n; k++) { off[si] = o; o += size[si]; si++; } } if (si < n) throw new Error('chunk table မစုံပါ'); }
        // ---- edit list: where the first picture really sits on the video's time line (the <video> element obeys it too) ----
        let mediaStart = 0, pres0 = 0; const edts = find(tk, 'edts'), elst = edts && find(kids(d, edts.b, edts.e), 'elst');
        if (elst) {
          const v1 = d.getUint8(elst.b) === 1, ne = U32(d, elst.b + 4); let p = elst.b + 8, pt = 0;
          for (let k = 0; k < ne; k++) {
            const seg = v1 ? U64(d, p) : U32(d, p), mt = v1 ? I64(d, p + 8) : d.getInt32(p + 4); p += v1 ? 20 : 12;
            if (mt === -1) pt += seg / (mvTs || 1); else { mediaStart = mt / ts; pres0 = pt; break; }
          }
        }
        const pts = new Float64Array(n); for (let i = 0; i < n; i++) pts[i] = (dts[i] + cto[i]) / ts - mediaStart + pres0;
        let nk = 0; for (let i = 0; i < n; i++) if (key[i]) nk++;
        const keys = new Uint32Array(nk); { let q = 0; for (let i = 0; i < n; i++) if (key[i]) keys[q++] = i; }
        return { n, off, size, pts, key, keys, cfg, fd: n > 1 ? (dts[n - 1] - dts[0]) / (n - 1) / ts : 1 / 30 };
      }
      throw new Error('ဗီဒီယို track မတွေ့ပါ');
    }
    // -> { n, seek(t), next(), close() }: next() gives the next decoded VideoFrame (the caller must close() it) or null at the end of the video.
    // seek(t) = go on from the picture at video time t (the decoder starts at the key frame before it, the pictures before t are thrown away).
    async function open(file) {
      if (!window.VideoDecoder || !window.EncodedVideoChunk || !window.VideoFrame) throw new Error('ဒီ browser မှာ VideoDecoder မရှိပါ');
      const ix = await index(file), cands = [];
      // the decoders this browser offers: the phone's hardware decoder and the software one (the faster one is picked below by a short speed test)
      for (const [nm, ha] of [['hardware', 'prefer-hardware'], ['software', 'prefer-software']]) {
        const c = Object.assign({}, ix.cfg, { hardwareAcceleration: ha }); let s = null;
        try { s = await VideoDecoder.isConfigSupported(c); } catch (e) { s = null; }
        if (s && s.supported) cands.push({ nm, cfg: c });
      }
      if (!cands.length) { const c = Object.assign({}, ix.cfg); let s = null; try { s = await VideoDecoder.isConfigSupported(c); } catch (e) { s = null; } if (s && s.supported) cands.push({ nm: 'auto', cfg: c }); }
      if (!cands.length) throw new Error('ဒီ browser မှာ ' + ix.cfg.codec + ' decoder မရပါ');
      let cfg = cands[0].cfg, cur = null, closed = false;
      const info = { name: cands[0].nm, fps: 0, w: ix.cfg.codedWidth, h: ix.cfg.codedHeight, tried: [] }; // what was picked (shown in the log)
      const startAt = t => { const k = ix.keys; let lo = 0, hi = k.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ix.pts[k[m]] <= t) lo = m; else hi = m - 1; } return k[lo]; }; // the last key frame at or before t
      const ping = G => { if (G.wait) { const w = G.wait; G.wait = null; w(); } };
      const kill = G => {
        if (!G) return; G.dead = true;
        try { if (G.dec.state !== 'closed') G.dec.close(); } catch (e) { /* closed */ }
        G.q.splice(0).forEach(f => { try { f.close(); } catch (e) { /* closed */ } }); ping(G); if (G.room) { const r = G.room; G.room = null; r(); }
      };
      // reads the file in pieces and feeds the decoder; at most 4 finished pictures wait for the painter and 6 samples wait in the decoder (a hardware decoder has few buffers)
      const pump = async (G, i) => {
        try {
          const full = () => G.q.length >= 6 || G.dec.decodeQueueSize > 12;
          // one piece of the file (up to 64 samples / 2 MB in a row); it is read in the background so the decoder never waits for the disk
          const grab = a => {
            let j = a; while (j + 1 < ix.n && j - a < 63 && ix.off[j] + ix.size[j] === ix.off[j + 1] && ix.off[j + 1] + ix.size[j + 1] - ix.off[a] < 2 * 1048576) j++;
            const start = ix.off[a], pr = file.slice(start, ix.off[j] + ix.size[j]).arrayBuffer(); pr.catch(() => {});
            return { a, j, start, pr };
          };
          let nx = i < ix.n ? grab(i) : null;
          while (nx && !G.dead && !G.err) {
            const pc = nx, bytes = new Uint8Array(await pc.pr);
            nx = pc.j + 1 < ix.n ? grab(pc.j + 1) : null;
            for (let k = pc.a; k <= pc.j; k++) {
              while (full() && !G.dead && !G.err) await new Promise(r => { G.room = r; setTimeout(r, 15); });
              if (G.dead || G.err) return;
              const o = ix.off[k] - pc.start;
              G.dec.decode(new EncodedVideoChunk({ type: ix.key[k] ? 'key' : 'delta', timestamp: Math.round((ix.pts[k] + 1) * 1e6), data: bytes.subarray(o, o + ix.size[k]) }));
            }
          }
          if (!G.dead && !G.err) { await G.dec.flush(); if (!G.dead && !G.err) { G.ended = true; ping(G); } }
        } catch (e) { if (!G.dead) { G.err = e; ping(G); } }
      };
      const begin = (t, c) => {
        const G = { q: [], ended: false, err: null, wait: null, room: null, dead: false, dec: null, skip: t - 1e-4 };
        G.dec = new VideoDecoder({
          output: f => { if (G.dead || f.timestamp / 1e6 - 1 < G.skip) { try { f.close(); } catch (e) { /* closed */ } return; } G.q.push(f); ping(G); },
          error: e => { if (!G.dead) { G.err = e; ping(G); } }
        });
        try { G.dec.addEventListener('dequeue', () => { if (G.room) { const r = G.room; G.room = null; r(); } }); } catch (e) { /* the feeder then polls every 15 ms */ }
        G.dec.configure(c || cfg); pump(G, startAt(t)); return G;
      };
      // speed test: how many pictures a second this decoder config really gives (first n pictures, the start-up of the first one not counted)
      const bench = async (c, n) => {
        const G = begin(0, c), t0 = performance.now(); let got = 0, t1 = 0, t2 = 0;
        try {
          while (got < n && !G.err && performance.now() - t0 < 8000) {
            if (G.q.length) { const f = G.q.shift(); try { f.close(); } catch (e) { /* closed */ } got++; t2 = performance.now(); if (got === 1) t1 = t2; if (G.room) { const r = G.room; G.room = null; r(); } continue; }
            if (G.ended) break;
            await new Promise(r => { G.wait = r; setTimeout(r, 1000); });
          }
        } finally { kill(G); }
        return got > 4 ? (got - 1) * 1000 / Math.max(t2 - t1, 1) : 0;
      };
      const api = {
        n: ix.n,
        seek(t) { if (closed) return; kill(cur); cur = begin(Math.max(+t || 0, 0)); },
        async next() {
          if (!cur && !closed) cur = begin(0);
          for (;;) {
            const G = cur; if (!G || closed) return null;
            if (G.err) throw G.err;
            if (G.q.length) { const f = G.q.shift(); if (G.room) { const r = G.room; G.room = null; r(); } return f; }
            if (G.ended) return null;
            await new Promise(r => { G.wait = r; });
          }
        },
        close() { closed = true; kill(cur); cur = null; }
      };
      for (const c of cands) { // the first decoder is tested; the other one only when the first is not clearly fast (150+ pictures a second)
        if (info.fps >= 150) break;
        let fps = 0; try { fps = await bench(c.cfg, 45); } catch (e) { fps = 0; }
        info.tried.push(c.nm + ' ' + Math.round(fps) + ' fps');
        if ((!info.fps && fps > 0) || fps > info.fps * 1.2) { info.fps = fps; info.name = c.nm; cfg = c.cfg; }
      }
      api.info = info;
      try { const f = await api.next(); if (!f) throw new Error('ဗီဒီယို test decode မအောင်မြင်ပါ'); f.close(); } catch (e) { api.close(); throw e; } // fail NOW (before the sound is made), not at the end
      return api;
    }
    return { index, open };
  })();
  // Big output (long video): the MP4 is written straight into the browser's private file storage (OPFS) while it is being made, so a
  // 2-3 hour video no longer has to fit in memory. Anything unsupported here throws, and Fast render keeps the old in-memory path.
  async function fastOpenOut() {
    if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') throw new Error('private file storage မရှိပါ');
    const root = await navigator.storage.getDirectory(), name = 'fast-render-out.mp4';
    try { await root.removeEntry(name); } catch (e) { /* no old file */ }
    const fh = await root.getFileHandle(name, { create: true });
    if (typeof fh.createWritable !== 'function') throw new Error('createWritable မရှိပါ');
    const w = await fh.createWritable(); let q = Promise.resolve(), err = null, done = false;
    return {
      put(data, pos) { const d = data.slice(); q = q.then(() => (err ? null : w.write({ type: 'write', position: pos, data: d }))).catch(e => { err = e; }); },
      async finish() { await q; if (err) throw err; await w.close(); done = true; const f = await fh.getFile(); return f.slice(0, f.size, 'video/mp4'); },
      async abort() { if (done) return; try { await q; } catch (e) { /* already failed */ } try { await w.abort(); } catch (e) { /* closed */ } try { await root.removeEntry(name); } catch (e) { /* gone */ } }
    };
  }
  // same topology as makeDuck(), but its gains are scheduled at explicit times of an OfflineAudioContext
  function fastDuck(oc, input, dest, centreCut) {
    const up = oc.createGain(); up.channelCount = 2; up.channelCountMode = 'explicit'; up.channelInterpretation = 'speakers'; input.connect(up);
    const full = oc.createGain(); full.gain.value = 1; up.connect(full); full.connect(dest); let cut = null;
    if (centreCut) {
      const sp = oc.createChannelSplitter(2); up.connect(sp);
      const mix = (l, r) => { const sum = oc.createGain(); sum.channelCount = 1; sum.channelCountMode = 'explicit'; [l, r].forEach((k, ch) => { const g = oc.createGain(); g.gain.value = k; sp.connect(g, ch); g.connect(sum); }); return sum; };
      cut = oc.createGain(); cut.gain.value = 0; mix(0.5, -0.5).connect(cut);
      let low = mix(0.5, 0.5); for (let i = 0; i < 2; i++) { const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 120; low.connect(f); low = f; }
      low.connect(cut); cut.connect(dest);
    }
    const set = (t, talk) => { full.gain.setTargetAtTime(talk ? 0 : 1, t, 0.025); if (cut) cut.gain.setTargetAtTime(talk ? 1 : 0, t, 0.025); };
    set.full = full; set.cut = cut; return set;
  }

  // Menu box "RENDER MODE" (Start / Fast / Turbo): only the button of the chosen mode is shown
  const renderMode = () => {
    try { const m = localStorage.getItem('recap_render_mode'); if (m === 'start' || m === 'fast' || m === 'turbo') return m; return localStorage.getItem('recap_turbo') === '1' ? 'turbo' : 'fast'; }
    catch (e) { return 'fast'; /* storage blocked */ }
  };
  const paintRenderMode = () => {
    const s = $('#rsRender'), f = $('#rsFast'); if (!s || !f) return;
    const m = renderMode();
    s.style.display = m === 'start' ? '' : 'none'; f.style.display = m === 'start' ? 'none' : '';
    if (f.lastChild) f.lastChild.textContent = m === 'turbo' ? ' Turbo render' : ' Fast render (beta)';
  };
  paintRenderMode();
  document.addEventListener('change', e => { if (e.target && e.target.name === 'nmMode') paintRenderMode(); });

  run('#rsFast', async () => {
    if (!ST.file) return log('⚠ ဗီဒီယို မရှိပါ (Step 1)');
    if (pgBusy > 1) return log('⚠ တခြားအလုပ်တစ်ခု လည်နေပါသေးတယ် — ပြီးမှ ပြန်နှိပ်ပါ');
    await layoutJob;
    const noV = noVo(), keep = !noV && !!ST.keep, spans = keep ? speechNow(edDur() || ST.dur) : [];
    if (keep && !spans.length) throw new Error('မူရင်းစကားပြောချိန် မသိရပါ — Step 2 စာထုတ်ထားတာ ရှိမှ စကားသံကို ဖယ်နိုင်ပါမယ်');
    if (noV && !vplan()) return log('⚠ ဗီဒီယို ဖတ်လို့မရသေးပါ — ခဏစောင့်ပြီး ပြန်နှိပ်ပါ');
    const rbtn = $('#rsRender'), sbtn = $('#rsStopR'); let failed = null;
    await autoSaveNow('Fast render မစခင် edit လုပ်ထားတဲ့ project ကို History ထဲ auto သိမ်းပြီး'); hidePrev();
    rbtn.disabled = true;
    // Render mode "turbo": this button tries Turbo first and hands over to Fast render if Turbo cannot do it
    let turbo = renderMode() === 'turbo';
    const closeTR = () => { if (FASTCTL.tr) { try { FASTCTL.tr.close(); } catch (e) { /* closed */ } FASTCTL.tr = null; } };
    let turboWhy = '';
    try {
      if (turbo) {
        try { await fastRender(noV, keep, spans, true); }
        catch (err) {
          if ((err && err.fastCancel) || FASTCTL.userStop || FASTCTL.late) throw err; // stopped, or broke in the last step: do not start the whole video again
          turboWhy = (err && err.message) || String(err);
          closeTR(); log(err && err.turboSlow ? 'ℹ ' + err.message : '⚠ Turbo render မရပါ (' + ((err && err.message) || err) + ') — Fast render နဲ့ အလိုအလျောက် ပြောင်းထုတ်မည်');
          await fastRender(noV, keep, spans);
        } finally { closeTR(); }
      } else await fastRender(noV, keep, spans);
    } catch (err) { failed = err; } finally { rbtn.disabled = false; sbtn.disabled = true; }
    if (turboWhy) log('ℹ ဒီတစ်ခါ Turbo မသုံးဖြစ်ဘဲ Fast render နဲ့ ထုတ်ထားပါတယ် — အကြောင်းရင်း: ' + turboWhy);
    if (failed && failed.fastCancel) { log('■ Fast render ကို ရပ်လိုက်သည် — Start render / Fast render ပြန်နှိပ်လို့ ရပါပြီ'); prog('Fast render · ရပ်လိုက်သည်', 0, ''); }
    else if (failed && FASTCTL.userStop) log('⚠ Fast render မပြီးပါ (' + ((failed && failed.message) || failed) + ') — Stop နှိပ်ထားလို့ Start render ကို အလိုအလျောက် မပြောင်းပါ။ Start render / Fast render ပြန်နှိပ်လို့ ရပါပြီ');
    else if (failed && FASTCTL.late) log('⚠ Fast render မပြီးပါ (' + ((failed && failed.message) || failed) + ') — ဖိုင်ပေါင်းတဲ့ နောက်ဆုံးအဆင့်မှာ ပျက်တာမို့ Start render (အစကနေ အချိန်အရှည်ကြီး ပြန်ကြာမယ့်နည်း) ကို အလိုအလျောက် မစတင်ပါ။ Fast render ကို ပြန်နှိပ်ပါ (ဒါမှမဟုတ် Start render ကို ကိုယ်တိုင်နှိပ်ပါ)');
    else if (failed) { log('⚠ Fast render မရပါ (' + ((failed && failed.message) || failed) + ') — အရင်နည်း (Start render) နဲ့ အလိုအလျောက် ပြောင်းထုတ်မည်'); rbtn.click(); }
  });

  if ($('#rsTurbo')) run('#rsTurbo', async () => { // the Turbo button is removed from the page, so this stays idle
    if (!ST.file) return log('⚠ ဗီဒီယို မရှိပါ (Step 1)');
    if (pgBusy > 1) return log('⚠ တခြားအလုပ်တစ်ခု လည်နေပါသေးတယ် — ပြီးမှ ပြန်နှိပ်ပါ');
    await layoutJob;
    const noV = noVo(), keep = !noV && !!ST.keep, spans = keep ? speechNow(edDur() || ST.dur) : [];
    if (keep && !spans.length) throw new Error('မူရင်းစကားပြောချိန် မသိရပါ — Step 2 စာထုတ်ထားတာ ရှိမှ စကားသံကို ဖယ်နိုင်ပါမယ်');
    if (noV && !vplan()) return log('⚠ ဗီဒီယို ဖတ်လို့မရသေးပါ — ခဏစောင့်ပြီး ပြန်နှိပ်ပါ');
    const rbtn = $('#rsRender'), sbtn = $('#rsStopR'); let failed = null;
    await autoSaveNow('Turbo render မစခင် edit လုပ်ထားတဲ့ project ကို History ထဲ auto သိမ်းပြီး'); hidePrev();
    rbtn.disabled = true;
    try { await fastRender(noV, keep, spans, true); } catch (err) { failed = err; } finally { sbtn.disabled = true; if (FASTCTL.tr) { try { FASTCTL.tr.close(); } catch (e) { /* closed */ } FASTCTL.tr = null; } }
    if (failed && !failed.fastCancel && !FASTCTL.userStop) { // Turbo could not read / decode this video (or broke down): the same settings, made with Fast render
      if (failed && failed.turboSlow) log('ℹ ' + failed.message); else log('⚠ Turbo render မရပါ (' + ((failed && failed.message) || failed) + ') — Fast render နဲ့ အလိုအလျောက် ပြောင်းထုတ်မည်');
      failed = null; try { await fastRender(noV, keep, spans, false); } catch (err) { failed = err; } finally { sbtn.disabled = true; }
    }
    rbtn.disabled = false;
    if (failed && failed.fastCancel) { log('■ Render ကို ရပ်လိုက်သည် — Start render / Fast render / Turbo render ပြန်နှိပ်လို့ ရပါပြီ'); prog('Render · ရပ်လိုက်သည်', 0, ''); }
    else if (failed && FASTCTL.userStop) log('⚠ Render မပြီးပါ (' + ((failed && failed.message) || failed) + ') — Stop နှိပ်ထားလို့ Start render ကို အလိုအလျောက် မပြောင်းပါ။ Start render / Fast render / Turbo render ပြန်နှိပ်လို့ ရပါပြီ');
    else if (failed && FASTCTL.late) log('⚠ Fast render မပြီးပါ (' + ((failed && failed.message) || failed) + ') — ဖိုင်ပေါင်းတဲ့ နောက်ဆုံးအဆင့်မှာ ပျက်တာမို့ Start render (အစကနေ အချိန်အရှည်ကြီး ပြန်ကြာမယ့်နည်း) ကို အလိုအလျောက် မစတင်ပါ။ Fast render ကို ပြန်နှိပ်ပါ (ဒါမှမဟုတ် Start render ကို ကိုယ်တိုင်နှိပ်ပါ)');
    else if (failed) { log('⚠ Fast render မရပါ (' + ((failed && failed.message) || failed) + ') — အရင်နည်း (Start render) နဲ့ အလိုအလျောက် ပြောင်းထုတ်မည်'); rbtn.click(); }
  });

  async function fastRender(noV, keep, spans, turbo) {
    let TR = null; // Turbo render only: the video decoder that reads the pictures (null = Fast render, which plays the <video> element)
    const NM = turbo ? 'Turbo render' : 'Fast render';
    if (FASTCTL.pvUrl) { try { URL.revokeObjectURL(FASTCTL.pvUrl); } catch (e) { /* gone */ } FASTCTL.pvUrl = null; }
    FASTCTL.userStop = false; FASTCTL.late = false; let cancelErr = null; const cancelP = new Promise((ok, no) => { FASTCTL.cancel = () => { if (!cancelErr) { cancelErr = new Error('Render ကို ရပ်လိုက်သည်'); cancelErr.fastCancel = true; } no(cancelErr); }; }); cancelP.catch(() => {});
    const chk = () => { if (cancelErr) throw cancelErr; }; // a step of the sound / finishing part that gets stuck is given up after a time limit, and Stop can cancel it
    const guard = (pr, ms, what) => { let tm; const lim = new Promise((ok, no) => { tm = setTimeout(() => no(new Error(what + ' — ' + Math.round(ms / 1000) + ' စက္ကန့်ကျော်ပေမယ့် မပြီးလို့ ရပ်လိုက်သည်')), ms); }); return Promise.race([pr, lim, cancelP]).finally(() => clearTimeout(tm)); };
    let wantFps = +S.fastFps; // 'auto' = the input video's own frame rate, snapped to 24 / 25 / 30 / 50 / 60 (23.976 -> 24, 29.97 -> 30, 59.94 -> 60), 30 if it cannot be read
    let inFps = ST.srcFps || 0; if (!inFps) { try { inFps = await fastMp4.videoFps(ST.file); } catch (e) { inFps = 0; /* not a plain MP4: unknown */ } }
    if (S.fastFps === 'auto') wantFps = autoFpsOf(inFps);
    FAST.fps = wantFps || FAST.fps; FAST.sr = +S.fastSr || FAST.sr; const FPS = FAST.fps, SR = FAST.sr, t00 = performance.now(); log('Fast render FPS: input ' + (inFps > 0 ? fmtFps(inFps) + ' fps' : 'မသိရ') + ' → output ' + FPS + ' fps' + (S.fastFps === 'auto' ? (wantFps ? ' (Auto)' : ' (Auto က input fps မဖတ်နိုင်လို့ ' + FPS + ')') : ''));
    prog('Fast render · ပြင်ဆင်နေသည်', null, 'encoder / ဖောင့် စစ်နေသည်'); pv.pause();
    await loadFont(S.subFont); for (const id of new Set([...S.items.filter(x => x.type === 'text').map(x => x.font || 'def'), ...S.coverTexts.map(x => x.font)])) await loadFont(id); await document.fonts.ready;
    const L = { 480: 854, 720: 1280, 1080: 1920, 1440: 2560, 2160: 3840 }[S.size], [W, H] = dims(L), BR = vBits(W, H), AB = qOf().ab;
    const M = await fastLoadMuxer(), picked = await fastPickCodecs(W, H, BR, AB), acfg = picked.acfg; let vcfg = picked.vcfg;
    if (turbo) {
      TR = FASTCTL.tr = await turboMp4.open(ST.file);
      const pcv = document.createElement('canvas'), pcx = pcv.getContext('2d'); TR.cur = null;
      // paint() wants a <video>: the decoded picture is copied onto this canvas, which carries videoWidth / videoHeight like a <video> does (same idea as the Auto Freeze picture)
      TR.src = () => { const f = TR.cur; if (f) { const fw = f.displayWidth, fh = f.displayHeight; if (pcv.width !== fw || pcv.height !== fh) { pcv.width = fw; pcv.height = fh; } pcx.drawImage(f, 0, 0, fw, fh); pcv.videoWidth = fw; pcv.videoHeight = fh; } return pcv; };
      log('Turbo render: ဗီဒီယိုကို video decoder (WebCodecs) နဲ့ frame တိုင်း ဆက်တိုက် decode လုပ်မည်');
      if (TR.info && TR.info.fps && TR.info.fps < TURBO_MIN_FPS) { // measured: this decoder is too slow for Turbo to beat Fast render
        const se = new Error('ဒီဖုန်းရဲ့ video decoder က ≈' + Math.round(TR.info.fps) + ' fps ပဲ (Turbo ကို ' + TURBO_MIN_FPS + ' fps နဲ့အထက် လိုပါတယ်) — Fast render က ဒီဖုန်းမှာ ပိုမြန်လို့ Fast render နဲ့ ထုတ်မည်'); se.turboSlow = true; throw se;
      }
      prog('Turbo render · ပြင်ဆင်နေသည်', null, 'encoder speed စမ်းနေသည် (စက္ကန့်အနည်းငယ်)');
      try {
        const ep = await turboPickEncoder(vcfg, W, H, FPS); vcfg = ep.cfg;
        log('Turbo render encoder: ' + ep.name + (ep.fps ? ' · ≈' + Math.round(ep.fps) + ' fps' : '') + (ep.tried.length > 1 ? ' (စမ်းကြည့်ချက်: ' + ep.tried.join(' · ') + ')' : ''));
      } catch (e) { log('Turbo render encoder: စမ်းလို့မရလို့ ရိုးရိုးပုံစံနဲ့ပဲ သုံးမည်'); }
      if (TR.info) {
        log('Turbo render decoder: ' + TR.info.name + (TR.info.fps ? ' · ≈' + Math.round(TR.info.fps) + ' fps' : '') + ' · မူရင်းဗီဒီယို ' + TR.info.w + '×' + TR.info.h + (TR.info.tried.length > 1 ? ' (စမ်းကြည့်ချက်: ' + TR.info.tried.join(' · ') + ')' : ''));
        if (TR.info.fps && TR.info.fps < FPS * 1.3) log('ℹ ဒီဖုန်းရဲ့ video decoder က ဒီဗီဒီယိုကို ≈' + Math.round(TR.info.fps) + ' fps ပဲ decode လုပ်နိုင်လို့ Turbo render က real-time နီးပါးပဲ မြန်နိုင်ပါတယ် (ဗီဒီယိုရဲ့ resolution / bitrate မြင့်လေ နှေးလေ)');
      }
    }
    if (!turbo) { // Fast render sees one picture per screen refresh, so it can only be smooth while  FPS x speed  stays under the screen's refresh rate
      const hz = await new Promise(res => { let n = 0, t0 = 0; const f = t => { if (!t0) t0 = t; else n++; if (t - t0 >= 400) return res(n * 1000 / (t - t0)); requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(() => res(0), 1500); }), boost = +S.fastBoost || FAST.boost;
      if (hz > 20) {
        const lim = Math.max(1, Math.floor(hz / FPS)); log('Fast render: ဖန်သားပြင် ≈' + Math.round(hz) + ' Hz · ' + FPS + ' fps နဲ့ ချောချောမွေ့မွေ့ ထွက်ဖို့ အမြန်နှုန်း ×' + lim + ' အထိ');
        if (FPS * boost > hz * 1.05) log('⚠ ' + FPS + ' fps × ×' + boost + ' = ' + (FPS * boost) + ' က ' + Math.round(hz) + ' ထက် ကျော်လို့ ရွေ့လျားမှု ထစ်နိုင်ပါတယ် — အမြန်နှုန်း ×' + lim + ' အောက် ဒါမှမဟုတ် FPS လျှော့ပါ');
      }
    }
    const plan = ST.plan, cues = ST.cues, last = plan[plan.length - 1], total = last ? last.o + last.len : 1;
    if (!plan.length) throw new Error('plan မရှိပါ');
    const oVol = keep ? S.kBg / 100 : noV ? (S.orig > 0 ? S.orig : 1) : S.orig, srcLen = ST.srcDur || ST.dur || 0;
    // the sound is mixed in 60 s pieces now, so only the decoded ORIGINAL sound (if it is used) is held whole
    // ---- direct copy of the original sound: only when the output sound is exactly the input sound (subtitles only, nothing changed) ----
    let aCopy = null;
    if (!ST.mixed && oVol > 0) {
      const why = $('#rsMusic').files[0] ? 'music ထည့်ထားသည်' : Math.abs(oVol - 1) > 0.001 ? 'မူရင်းအသံ volume ပြောင်းထားသည်' : keep ? 'keep voice သုံးထားသည်' : hasClips() ? 'video ကို ဖြတ်ထားသည်' : (S.cover && +S.coverDur > 0) ? 'cover ထည့်ထားသည်' : !plan.every(p => Math.abs(p.o - p.va) < 0.05 && Math.abs(p.len - (p.vb - p.va)) < 0.05) ? 'video အမြန်နှုန်း / အချိန် ပြောင်းထားသည်' : '';
      if (why) log('Fast render: ' + why + ' — အသံကို တိုက်ရိုက်မကူးဘဲ ရောပြီး ထုတ်မည်');
      else {
        try {
          const ix = await fastMp4.index(ST.file), c = ix.cfg; let z = 0; while (z < ix.n && ix.pts[z] < -0.001) z++;
          if (c.numberOfChannels > 2 || c.sampleRate > 48000) throw new Error(c.numberOfChannels + ' channel / ' + c.sampleRate + ' Hz');
          if (z >= ix.n || ix.pts[z] > 0.1) throw new Error('အသံက video ထက် နောက်ကျမှ စသည်');
          aCopy = ix; log('Fast render: မူရင်းအသံကို ပြန်မရောဘဲ တိုက်ရိုက်ကူးထည့်မည် (' + c.codec + ' · ' + c.sampleRate + ' Hz)');
        } catch (e) { log('Fast render: မူရင်းအသံ တိုက်ရိုက်ကူးလို့ မရလို့ (' + ((e && e.message) || e) + ') ရောပြီး ထုတ်မည်'); }
      }
    }
    let origStream = null; // a very long video: its original sound is read piece by piece out of the file (fastMp4) instead of being decoded whole
    if (!aCopy && (oVol > 0 ? srcLen : 0) * SR * 8 > 1.2e9) {
      try { origStream = await fastMp4.open(ST.file); log('Fast render: မူရင်းအသံ ရှည်လို့ (' + fmtT(srcLen) + ') memory မသုံးဘဲ ဖိုင်ထဲကနေ အပိုင်းလိုက် ဖတ်ပြီး decode လုပ်မည်'); }
      catch (e) { throw new Error('မူရင်းအသံသုံးမယ့် ဗီဒီယိုက ရှည်လွန်းလို့ (memory မလောက်နိုင်လို့) Fast render မသုံးနိုင်ပါ — အသံကို အပိုင်းလိုက် ဖတ်လို့လည်း မရပါ (' + ((e && e.message) || e) + ')'); }
    }
    // the finished MP4 is kept in memory until it is saved (fastStart: 'in-memory') — too big a file would crash the tab instead of falling back
    const mp4Est = (BR + AB) / 8 * total, canSink = !!(M.StreamTarget && navigator.storage && typeof navigator.storage.getDirectory === 'function'); let sink = null;
    if (mp4Est > 1e9 && !canSink) throw new Error('ထွက်မယ့် MP4 ဖိုင်က ~' + Math.round(mp4Est / 1048576) + ' MB ရှိမယ် (memory မလောက်နိုင်လို့) Fast render မသုံးနိုင်ပါ — Quality / Size လျှော့ပါ');
    // sound sources are decoded first, so a failure falls back before any time is spent on the pictures
    let origBuf = null, musBuf = null; const mf = $('#rsMusic').files[0];
    if (oVol > 0 && !origStream && !aCopy) {
      prog('Fast render · ပြင်ဆင်နေသည်', null, 'မူရင်းအသံ decode လုပ်နေသည်');
      let decErr = null;
      try { origBuf = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await ST.file.arrayBuffer()); } catch (e) { decErr = e; origBuf = null; }
      // decodeAudioData() of a long video can hand back only the FIRST part of the sound (or fail) without any error about the missing rest.
      // When the decoded sound is clearly shorter than the video, the sound is read piece by piece out of the file instead (the same way as for a very long video).
      const shortSound = !!origBuf && srcLen > 60 && origBuf.duration < srcLen - Math.max(5, srcLen * 0.02);
      if (decErr || shortSound) {
        let alt = null, altErr = null;
        try { alt = await fastMp4.open(ST.file); } catch (e) { altErr = e; }
        if (alt && (!shortSound || alt.duration > origBuf.duration + 1)) {
          origStream = alt; origBuf = null;
          log(shortSound ? 'Fast render: မူရင်းအသံ decode က တစ်ပိုင်းပဲ ရလို့ (video ' + fmtT(srcLen) + ') ဖိုင်ထဲကနေ အပိုင်းလိုက် ဖတ်ပြီး decode လုပ်မည်' : 'Fast render: မူရင်းအသံ တစ်ခါတည်း decode မရလို့ ဖိုင်ထဲကနေ အပိုင်းလိုက် ဖတ်ပြီး decode လုပ်မည်');
        } else if (decErr) { throw decErr; }
        else { log('⚠ မူရင်းအသံက ' + fmtT(origBuf.duration) + ' ပဲ ရပါတယ် (video ' + fmtT(srcLen) + ') — အသံကို အပိုင်းလိုက် ဖတ်လို့လည်း မရလို့ (' + ((altErr && altErr.message) || altErr || 'အသံက video ထက် တိုနေသည်') + ') ကျန်တဲ့အပိုင်း အသံ တိတ်နေနိုင်ပါတယ်'); }
      }
    }
    if (mf) musBuf = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await mf.arrayBuffer());
    const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.preload = turbo ? 'none' : 'auto'; if (!turbo) v.src = ST.url;
    if (!turbo) await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('ဗီဒီယို ဖွင့်မရပါ')); });
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const fv = await fbvLoad(S.fbV);
    const lav = await laLoad();
    // Menu box "Disk ရေးမယ့် ဖိုင်ဆိုဒ် (MB)": above this size the MP4 goes to disk (default 300 MB, allowed 50 - 3000)
    let diskMb = 300; try { const n = parseFloat(localStorage.getItem('recap_disk_mb')); if (n >= 50 && n <= 3000) diskMb = n; } catch (e) { /* storage blocked: use the default */ }
    if (mp4Est > diskMb * 1048576 && canSink) {
      try { sink = await fastOpenOut(); log('Fast render: ဖိုင်ကြီးလို့ (~' + Math.round(mp4Est / 1048576) + ' MB) memory မသုံးဘဲ disk ပေါ် တိုက်ရိုက်ရေးမည်'); }
      catch (e) { sink = null; if (mp4Est > 1e9) throw new Error('ထွက်မယ့် MP4 ဖိုင်က ~' + Math.round(mp4Est / 1048576) + ' MB ရှိမယ် (memory မလောက်နိုင်လို့) Fast render မသုံးနိုင်ပါ — disk ပေါ် ရေးလို့လည်း မရပါ (' + ((e && e.message) || e) + ')'); log('Fast render: disk ပေါ် ရေးလို့ မရလို့ (' + ((e && e.message) || e) + ') memory နဲ့ပဲ ထုတ်မည်'); }
    }
    let mux; try { mux = new M.Muxer({ target: sink ? new M.StreamTarget({ onData: (data, pos) => sink.put(data, pos), chunked: true, chunkSize: 1 << 24 }) : new M.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H }, audio: aCopy ? { codec: 'aac', numberOfChannels: aCopy.cfg.numberOfChannels, sampleRate: aCopy.cfg.sampleRate } : { codec: 'aac', numberOfChannels: 2, sampleRate: SR }, fastStart: sink ? false : 'in-memory', firstTimestampBehavior: 'offset' }); } catch (e) { if (sink) { try { await sink.abort(); } catch (e2) { /* closed */ } } throw e; }
    window.RS_OUT = { done: 0, total: mp4Est }; // export screen: size and speed
    let audEnd = 0, encOut = 0, encErr = null, venc = null, aenc = null, wake = null, fin = false, stopped = false, paused = false, fail = null; const btn = $('#rsStopR');
    // the last ~3 minutes (at most ~120 MB) of the encoded pictures are kept as a copy, starting at a key frame: while paused they become a short clip you can play
    const pvBuf = []; let pvCfg = null;
    const pvTrim = nowTs => {
      let k = 0; for (let i = 1; i < pvBuf.length; i++) if (pvBuf[i].type === 'key' && pvBuf[i].ts <= nowTs - 180e6) k = i;
      let tot = 0; for (let i = k; i < pvBuf.length; i++) tot += pvBuf[i].d.length;
      while (tot > 120e6) { let nx = -1; for (let i = k + 1; i < pvBuf.length; i++) if (pvBuf[i].type === 'key') { nx = i; break; } if (nx < 0) break; for (let i = k; i < nx; i++) tot -= pvBuf[i].d.length; k = nx; }
      if (k > 0) pvBuf.splice(0, k);
    };
    const pvKeep = (c, m) => { try { if (m && m.decoderConfig) pvCfg = m.decoderConfig; const d = new Uint8Array(c.byteLength); c.copyTo(d); pvBuf.push({ type: c.type, ts: c.timestamp, dur: c.duration, d }); if (c.type === 'key') pvTrim(c.timestamp); } catch (e) { /* the clip is optional */ } };
    try {
      venc = new VideoEncoder({ output: (c, m) => { encOut++; window.RS_OUT.done += c.byteLength; mux.addVideoChunk(c, m); pvKeep(c, m); }, error: e => { encErr = e; fin = true; } }); venc.configure(vcfg);
      log(NM + ': ' + W + '×' + H + ' · ' + (BR / 1e6).toFixed(1) + ' Mbps · ' + vcfg.codec + ' (WebCodecs)');
      try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* optional */ }
      let fi = 0; const intro = S.cover ? +S.coverDur : 0, nIntro = intro ? Math.round(intro * FPS) : 0, introT = nIntro / FPS;
      const PERF = { dec: 0, copy: 0, paint: 0, push: 0, enc: 0 }, pf = x => (x / Math.max(fi - nIntro, 1)).toFixed(0); // where the time goes (shown in the log when the render is done)
      const pushFrame = () => { const tq = performance.now(); const f = new VideoFrame(cv, { timestamp: Math.round(fi * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); venc.encode(f, { keyFrame: fi % (FPS * 5) === 0 }); f.close(); fi++; PERF.push += performance.now() - tq; };
      const drain = async () => { if (venc.encodeQueueSize <= 6) return; const td = performance.now(); if (!turbo) v.pause(); while (venc.encodeQueueSize > 2 && !encErr) await new Promise(r => { const wk = () => { try { venc.removeEventListener('dequeue', wk); } catch (e) { /* gone */ } r(); }; try { venc.addEventListener('dequeue', wk); } catch (e) { /* polling only */ } setTimeout(wk, 5); }); PERF.enc += performance.now() - td; if (!turbo && !fin && !stopped && !paused) await v.play().catch(() => {}); };
      if (nIntro) { drawCover(g, W, H); for (let i = 0; i < nIntro; i++) { pushFrame(); if (venc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 10)); if (encErr) throw encErr; } }
      // ---- the pictures: the source video plays faster than real time, every presented frame is painted and encoded at its OUTPUT time ----
      const rateOf = p => (p.vb - p.va) / Math.max(p.len, 1e-6), setRate = p => { v.playbackRate = clamp(rateOf(p) * (+S.fastBoost || FAST.boost), 0.0625, 16); };
      const jump = t => { if (turbo) TR.seek(t); else v.currentTime = t; }; // go on from video time t: Turbo moves the decoder, Fast render moves the <video>
      let pi = 0, lastO = 0, evKey = '', lastUi = 0, seg = null; const segs = [], ev = [], cutSeg = () => { seg = null; };
      const noteSeg = (m, o) => { if (!seg) { seg = { m0: m, o0: o, m1: m, o1: o }; segs.push(seg); } seg.m1 = m; seg.o1 = o; };
      const cueAt = o => S.sub === '1' ? cues.find(x => o >= x.a && o < x.b) : null;
      const shoot = async o => {
        const cap = Math.min(o, total); if ((fi - nIntro) / FPS > cap + 1e-9) return;
        const cu = cueAt(o); if (fv) await fbSeek(fv, o); if (lav) { const lt = laAt(o); if (lt >= 0) await laSeek(lav, lt); } const tc = performance.now(); const srcImg = turbo ? TR.src() : v; PERF.copy += performance.now() - tc; const tp = performance.now(); paint(g, W, H, srcImg, { mirror: mirrorAt(Math.max(pi, 0)), text: cu ? cu.text : '', sel: false, t: Math.max(o, 0), p: cu ? (o - cu.a) / Math.max(cu.b - cu.a, 1e-6) : 0, fv, lav, la: 'seek' }); PERF.paint += performance.now() - tp;
        while ((fi - nIntro) / FPS <= cap + 1e-9) { await drain(); if (encErr) throw encErr; pushFrame(); }
      };
      const step = async m => {
        if (hasClips() && inClip(m) < 0) { const nx = ST.clips.find(c => c.a > m); if (!nx) { fin = true; return; } cutSeg(); jump(nx.a); return; } // deleted part: jump over it
        const e = s2e(m); let p = plan[pi]; const calc = () => p.o + (e - p.va) * p.len / Math.max(p.vb - p.va, 1e-6); let o = Math.max(calc(), lastO);
        while (pi + 1 < plan.length && o >= plan[pi + 1].o) {
          const nx = plan[pi + 1], sv = e2s(nx.va);
          if (Math.abs(m - sv) > 0.6) { await shoot(Math.min(o, nx.o - 1e-6)); pi++; setRate(nx); cutSeg(); lastO = Math.max(lastO, nx.o); jump(sv); return; }
          pi++; p = nx; setRate(p); cutSeg(); o = Math.max(calc(), lastO);
        }
        if (o > total + (keep ? 0.02 : 0.3)) { await shoot(total); fin = true; return; }
        lastO = o; noteSeg(m, o);
        const vol = volAt(m), talk = keep ? inSpan(spans, e) : false, key = vol + '|' + talk; if (key !== evKey) { evKey = key; ev.push({ o, vol, talk }); }
        await shoot(o);
        const now = performance.now(); if (now - lastUi > 300 && !paused) { lastUi = now; const sp = o / Math.max((now - t00) / 1000, 0.1); prog(NM + ' · Step 5', clamp(o / total, 0, 1), fmtT(Math.max(o, 0)) + ' / ' + fmtT(total) + ' · ×' + sp.toFixed(1) + ' အမြန်' + ' · ms/frame: decode ' + pf(PERF.dec) + ' · copy ' + pf(PERF.copy) + ' · paint ' + pf(PERF.paint) + ' · push ' + pf(PERF.push) + ' · enc ' + pf(PERF.enc) + ' · lag ' + Math.max(fi - encOut, 0)); }
      };
      setRate(plan[0]); const s0 = e2s(plan[0].va);
      if (!turbo && Math.abs(v.currentTime - s0) > 0.01) await new Promise(ok => { v.onseeked = () => { v.onseeked = null; ok(); }; v.currentTime = s0; });
      btn.disabled = false; let inStep = Promise.resolve();
      if (turbo) {
        // ---- Turbo: every picture comes out of the video decoder in order and is painted + encoded at once (no waiting for the screen). Stop = finish NOW with the pictures made so far ----
        btn.onclick = () => { stopped = true; FASTCTL.userStop = true; };
        const tb = $('#rsFastResume'), lab = () => { tb.innerHTML = paused ? '<i class="fa-solid fa-forward"></i> Resume' : '<i class="fa-solid fa-pause"></i> Pause'; };
        if (tb) { lab(); tb.hidden = false; tb.onclick = () => { paused = !paused; lab(); log(paused ? '⏸ ခဏရပ်ထားသည်' : '▶ Resume'); }; }
        try {
          TR.seek(s0);
          while (!stopped && !fin) {
            if (paused) { await new Promise(r => setTimeout(r, 150)); continue; }
            const td0 = performance.now(); const fr = await TR.next(); PERF.dec += performance.now() - td0; if (!fr) { fin = true; break; }
            TR.cur = fr;
            try { await step(fr.timestamp / 1e6 - 1); } finally { TR.cur = null; fr.close(); }
          }
        } catch (e) { fail = e; fin = true; }
      } else
      await new Promise(resolve => {
        // Stop = finish NOW with the pictures made so far (the video can be played at once, as before) · Pause = hold on, Resume = go on from the same place
        const rsm = $('#rsFastResume'); let rid = 0, parked = false, pvShown = false;
        const HTML_PAUSE = '<i class="fa-solid fa-pause"></i> Pause', HTML_RESUME = '<i class="fa-solid fa-forward"></i> Resume';
        const reg = () => { rid = v.requestVideoFrameCallback(cb); };
        const goOn = () => { if (stopped || fin) return resolve(); if (paused) { parked = true; return; } reg(); };
        const doResume = () => {
          if (!paused) return; paused = false; if (rsm) rsm.innerHTML = HTML_PAUSE;
          if (pvShown) { pvShown = false; try { const out = $('#rsOut'); out.querySelectorAll('video').forEach(x => { try { x.pause(); x.removeAttribute('src'); x.load(); } catch (e) { /* gone */ } }); out.innerHTML = ''; } catch (e) { /* nothing shown */ } if (FASTCTL.pvUrl) { try { URL.revokeObjectURL(FASTCTL.pvUrl); } catch (e) { /* gone */ } FASTCTL.pvUrl = null; } }
          hidePrev(); log('▶ Resume — ' + fmtT(Math.max(lastO, 0)) + ' ကနေ ဆက်လုပ်နေသည်');
          v.play().catch(e => { fail = e; fin = true; resolve(); });
          if (parked) { parked = false; try { v.cancelVideoFrameCallback(rid); } catch (e) { /* nothing waiting */ } reg(); }
        };
        const showPartial = () => { // a small MP4 (pictures only, no sound yet) of what has been made so far
          try {
            if (!pvCfg || !pvBuf.length) return log('ℹ ပြီးသလောက် ကြည့်ဖို့ frame မထွက်သေးပါ');
            const items = pvBuf.slice(), PM = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
            items.forEach((x, i) => PM.addVideoChunk(new EncodedVideoChunk({ type: x.type, timestamp: x.ts, ...(x.dur != null ? { duration: x.dur } : {}), data: x.d }), i === 0 ? { decoderConfig: pvCfg } : undefined));
            PM.finalize(); const pb = new Blob([PM.target.buffer], { type: 'video/mp4' }), lastI = items[items.length - 1], len = (lastI.ts + (lastI.dur || 0) - items[0].ts) / 1e6;
            if (FASTCTL.pvUrl) { try { URL.revokeObjectURL(FASTCTL.pvUrl); } catch (e) { /* gone */ } } FASTCTL.pvUrl = URL.createObjectURL(pb);
            const out = $('#rsOut'); out.innerHTML = ''; const note = document.createElement('div'); note.className = 'rs-note';
            note.textContent = '▶ ပြီးသလောက် (နောက်ဆုံး ' + fmtT(len) + ' ပိုင်း · အသံမပါသေးပါ — Render ပြီးမှ အသံပါတဲ့ ဗီဒီယို ထွက်မယ်)';
            const pvd = document.createElement('video'); pvd.controls = true; pvd.playsInline = true; pvd.src = FASTCTL.pvUrl; out.appendChild(note); out.appendChild(pvd); bindOut(pvd); showOut(out); pvShown = true;
            log('🎞 ပြီးသလောက် (နောက်ဆုံး ' + fmtT(len) + ') ကို Output မှာ ကြည့်လို့ရပါပြီ (အသံမပါသေးပါ)');
          } catch (e) { log('⚠ ပြီးသလောက် ပြလို့မရပါ: ' + ((e && e.message) || e)); }
        };
        const doPause = () => {
          if (paused || stopped || fin) return; paused = true; v.pause(); if (rsm) rsm.innerHTML = HTML_RESUME;
          prog('Fast render · ခဏရပ်ထားသည်', clamp(lastO / total, 0, 1), fmtT(Math.max(lastO, 0)) + ' / ' + fmtT(total) + ' · Resume = ဆက်လုပ်မည် · Stop = ဒီအထိရတာနဲ့ ထုတ်မည်');
          log('⏸ ခဏရပ်ထားသည် (' + fmtT(Math.max(lastO, 0)) + ') — Resume နှိပ်ရင် ဆက်လုပ်မည် · Stop နှိပ်ရင် ဒီအထိရတာနဲ့ ဗီဒီယို ထုတ်ပေးမည်'); showPartial();
        };
        if (rsm) { rsm.innerHTML = HTML_PAUSE; rsm.hidden = false; rsm.onclick = () => { if (paused) doResume(); else doPause(); }; }
        btn.onclick = () => { stopped = true; FASTCTL.userStop = true; resolve(); };
        v.onended = () => { fin = true; resolve(); };
        const cb = (now, meta) => {
          if (stopped || fin) return resolve();
          if (paused) { parked = true; return; }
          inStep = (v.seeking ? Promise.resolve() : step(meta.mediaTime)).then(() => { if (stopped || fin) return resolve(); goOn(); }, e => { fail = e; fin = true; resolve(); });
        };
        reg(); v.play().catch(e => { fail = e; fin = true; resolve(); });
      });
      { const r0 = $('#rsFastResume'); if (r0) r0.hidden = true; } paused = false;
      v.pause(); await (stopped ? Promise.race([inStep.catch(() => {}), new Promise(r => setTimeout(r, 10000))]) : inStep.catch(() => {})); btn.disabled = true; if (fail) throw fail; if (encErr) throw encErr;
      if (fi - nIntro < 1) throw new Error('ဗီဒီယို frame တစ်ခုမှ မထွက်ပါ');
      { const tStop = Date.now(); btn.disabled = false; btn.onclick = () => { if (Date.now() - tStop < 1500) return; log('■ Stop — အသံ / ဖိုင် ပြင်ဆင်နေတာကို ရပ်ပြီး Render ကို ပယ်ဖျက်မည်'); if (FASTCTL.cancel) FASTCTL.cancel(); }; } // the sound / finishing part can be stopped too
      // ---- the sound: mixed offline on the output timeline (voice-over + original sound following the same video->output map + music) ----
      // It is made in 60 s windows and every window is encoded straight away, so the whole mix never sits in memory. Each window is rendered with 0.5 s
      // of lead-in (thrown away) so the volume / duck fades and the filters are already in the right state when its first real sample comes.
      const outSec = fi / FPS, n = Math.ceil(outSec * SR), WIN = 60 * SR, PRE = Math.round(0.5 * SR), introS = Math.round(introT * SR);
      let audStall = false; if (!aCopy) aenc = new AudioEncoder({ output: (c, m) => { audEnd = Math.max(audEnd, (c.timestamp || 0) + (c.duration || 0)); window.RS_OUT.done += c.byteLength; mux.addAudioChunk(c, m); }, error: e => { encErr = e; } }); if (aenc) aenc.configure(acfg);
      if (aCopy) {
        let lastPaint = 0; prog('Fast render · အသံ ကူးထည့်နေသည်', 0, '0:00 / ' + fmtT(outSec));
        const reach = await fastMp4.copy(ST.file, aCopy, outSec, (data, ts, dur, meta) => { window.RS_OUT.done += data.byteLength; mux.addAudioChunkRaw(data, 'key', ts, dur, meta); }, async t => {
          chk(); const now = performance.now(); if (now - lastPaint > 250) { lastPaint = now; prog(null, clamp(t / outSec, 0, 1), fmtT(t) + ' / ' + fmtT(outSec)); await new Promise(r => setTimeout(r, 0)); }
        });
        audEnd = reach * 1e6; log('✓ မူရင်းအသံ ' + fmtT(reach) + ' အထိ ကူးထည့်ပြီး' + (reach < outSec - 2 ? ' (မူရင်းဖိုင်ရဲ့ အသံက video ထက် တိုပါတယ်)' : ''));
      }
      for (let i0 = 0; !aCopy && i0 < n; i0 += WIN) {
        const len = Math.min(WIN, n - i0), preS = Math.min(PRE, i0), s0 = i0 - preS, ws = s0 / SR, we = (i0 + len) / SR; // ws..we = this window in output seconds (lead-in included)
        chk(); prog('Fast render · အသံ ပေါင်းနေသည်', clamp(i0 / n, 0, 1), fmtT(i0 / SR) + ' / ' + fmtT(outSec));
        const oc = new OfflineAudioContext(2, preS + len, SR);
        if (ST.mixed) { const at = introS - s0, off = Math.max(-at, 0) / SR; if (at < preS + len && off < ST.mixed.duration) { const vs = oc.createBufferSource(); vs.buffer = ST.mixed; vs.connect(oc.destination); vs.start(Math.max(at, 0) / SR, off); } }
        if (musBuf) { const ms = oc.createBufferSource(); ms.buffer = musBuf; ms.loop = true; const gn = oc.createGain(); gn.gain.value = S.musicVol; ms.connect(gn); gn.connect(oc.destination); ms.start(0, ws % musBuf.duration); }
        if ((origBuf || origStream) && segs.length) {
          let pre = null; ev.forEach(x => { if (introT + x.o < ws) pre = x; }); // last volume / duck change before this window: its fade has long finished
          const volG = oc.createGain(); volG.gain.value = oVol * (pre ? pre.vol : ev.length ? ev[0].vol : 1);
          const setDuck = keep ? fastDuck(oc, volG, oc.destination, S.kMode === 'cut') : (volG.connect(oc.destination), null);
          if (setDuck && pre) { setDuck.full.gain.value = pre.talk ? 0 : 1; if (setDuck.cut) setDuck.cut.gain.value = pre.talk ? 1 : 0; }
          ev.forEach(x => { const t = introT + x.o; if (t < ws || t >= we) return; volG.gain.setTargetAtTime(oVol * x.vol, t - ws, 0.02); if (setDuck) setDuck(t - ws, x.talk); });
          for (const s of segs) {
            const dm = s.m1 - s.m0, dO = s.o1 - s.o0; if (dm < 0.03 || dO < 0.03) continue;
            const gs = introT + s.o0, ge = introT + s.o1; if (ge <= ws || gs >= we) continue;
            const rate = clamp(dm / dO, 0.1, 8), from = Math.max(ws, gs), mOff = s.m0 + (from - gs) * rate; if (mOff >= (origBuf ? origBuf.duration : origStream.duration)) continue;
            let abuf = origBuf, aOff = mOff, when = from - ws;
            if (!abuf) { // long video: decode only this stretch of the original sound (from here to the end of this window / segment)
              const mEnd = mOff + (Math.min(ge, we) - from) * rate; prog(null, clamp(i0 / n, 0, 1), fmtT(i0 / SR) + ' / ' + fmtT(outSec) + ' · မူရင်းအသံ decode လုပ်နေသည်'); const pc = await guard(origStream.get(mOff, mEnd), 180000, 'မူရင်းအသံ decode');
              abuf = pc.buf; aOff = mOff - pc.t0; if (aOff < 0) { when += -aOff / rate; aOff = 0; } // the sound starts later than the video here
            }
            const src = oc.createBufferSource(); src.buffer = abuf; src.playbackRate.value = rate; src.connect(volG); src.start(when, aOff); src.stop(ge - ws);
          }
        }
        prog(null, clamp(i0 / n, 0, 1), fmtT(i0 / SR) + ' / ' + fmtT(outSec) + ' · အသံ ရောနေသည်'); const mixed = await guard(oc.startRendering(), 180000, 'အသံ ရောနှောခြင်း');
        const c0 = mixed.getChannelData(0), c1 = mixed.numberOfChannels > 1 ? mixed.getChannelData(1) : c0, CH = SR;
        for (let j = 0; j < len; j += CH) {
          const l = Math.min(CH, len - j), a = preS + j, buf = new Float32Array(l * 2); buf.set(c0.subarray(a, a + l), 0); buf.set(c1.subarray(a, a + l), l);
          const ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: l, numberOfChannels: 2, timestamp: Math.round((i0 + j) / SR * 1e6), data: buf }); aenc.encode(ad); ad.close();
          chk();
          { // back-pressure: the sound is pushed no further than ~30 s ahead of what the sound encoder has really finished. A slow encoder used to pile up minutes of unfinished sound, and the final flush then threw all of it away (the sound stopped after ~14 min)
            const sentUs = (i0 + j + l) / SR * 1e6; let seenEnd = audEnd, seenAt = Date.now();
            while (!audStall && !encErr && (aenc.encodeQueueSize > 20 || sentUs - audEnd > 30e6)) {
              await new Promise(r => setTimeout(r, 10)); chk();
              if (audEnd > seenEnd) { seenEnd = audEnd; seenAt = Date.now(); } else if (Date.now() - seenAt > 30000) { audStall = true; log('⚠ အသံ encoder က ၃၀ စက္ကန့်ကျော် မတုံ့ပြန်လို့ စောင့်တာကို ရပ်ပြီး ဆက်ပို့မည်'); }
            }
          }
          if (encErr) throw encErr;
        }
      }
      origBuf = musBuf = origStream = null;
      prog('Fast render · ဖိုင် ပြင်ဆင်နေသည်', null, 'MP4 ပေါင်းစည်းနေသည်'); FASTCTL.late = true; // from here the pictures are all made: a failure must not start the whole video again
      await guard(venc.flush(), 120000, 'video encoder flush');
      try { if (aenc) await guard(aenc.flush(), 30000, 'audio encoder flush'); } catch (e) {
        // The phone's sound encoder sometimes never answers the final flush (everything before it is already written). Waiting longer does not help, and starting the whole
        // video again is the worst answer, so: close it, say how far the sound got, and finish the file.
        if (e && e.fastCancel) throw e;
        log('⚠ ' + ((e && e.message) || e) + ' — အသံ encoder က နောက်ဆုံးအဆင့် မပြီးလို့ ပိတ်ပြီး ဖိုင်ကို ဆက်ပေါင်းမည် (အသံက ' + fmtT(audEnd / 1e6) + ' အထိ ထည့်ပြီးသား၊ ဗီဒီယိုက ' + fmtT(outSec) + ')');
        try { aenc.close(); } catch (e2) { /* closed */ }
      }
      if (encErr) throw encErr; mux.finalize();
      const vblob = sink ? await sink.finish() : new Blob([mux.target.buffer], { type: 'video/mp4' }); if (!vblob.size) throw new Error('ထွက်လာတဲ့ဖိုင် ဗလာဖြစ်နေသည်');
      if (ST.outUrl) URL.revokeObjectURL(ST.outUrl); ST.outUrl = URL.createObjectURL(vblob);
      const out = $('#rsOut'); out.innerHTML = ''; const pvid = document.createElement('video'); pvid.controls = true; pvid.playsInline = true; if (intro) pvid.poster = coverCanvas(640).toDataURL('image/jpeg', 0.85); pvid.src = ST.outUrl; out.appendChild(pvid); bindOut(pvid); showOut(out);
      const lk = document.createElement('div'); lk.className = 'rs-links'; out.appendChild(lk);
      dlBtn(lk, 'ဗီဒီယို ဒေါင်းလုဒ် (.mp4)', () => vblob, SUBS() ? 'subtitled.mp4' : 'recap.mp4');
      if (!noV) dlBtn(lk, 'SRT ဒေါင်းလုဒ်', () => new Blob([rebuildSrt(ST.subs, { preserveIndex: true })], { type: 'text/plain;charset=utf-8' }), 'translated.srt');
      if (ST.cues.length) dlBtn(lk, 'SRT (ဗီဒီယိုအချိန်) ဒေါင်းလုဒ်', () => new Blob([x_toSrt(ST.cues)], { type: 'text/plain;charset=utf-8' }), 'subtitles-video-time.srt');
      const secs = (performance.now() - t00) / 1000;
      mark(5); autoSaveEdit('Output video ကို History ထဲ auto သိမ်းနေသည်'); prog('Step 5 · ' + NM + ' ✓', 1, (vblob.size / 1048576).toFixed(1) + ' MB · ' + fmtT(secs) + ' ကြာ'); log('✓ ' + NM + ' ပြီး — ' + fmtT(outSec) + ' video ကို ' + fmtT(secs) + ' နဲ့ ထုတ်ပြီး');
      log('ℹ ' + NM + ' အချိန်ခွဲခြမ်း (frame ' + fi + ' ခု · စုစုပေါင်း ' + secs.toFixed(1) + 's): decode စောင့် ' + (PERF.dec / 1000).toFixed(1) + 's · copy ' + (PERF.copy / 1000).toFixed(1) + 's · paint ' + (PERF.paint / 1000).toFixed(1) + 's · encoder ထဲထည့် ' + (PERF.push / 1000).toFixed(1) + 's · encoder စောင့် ' + (PERF.enc / 1000).toFixed(1) + 's (ကျန်တာ = အသံ ရောတာ / ဖိုင်ပေါင်းတာ)');
    } finally {
      fin = true; if (TR) { try { TR.close(); } catch (e) { /* closed */ } TR = null; FASTCTL.tr = null; }
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* gone */ }
      if (fv) { try { fv.pause(); fv.removeAttribute('src'); fv.load(); } catch (e) { /* gone */ } }
      if (lav) { try { lav.pause(); lav.removeAttribute('src'); lav.load(); } catch (e) { /* gone */ } }
      try { venc && venc.state !== 'closed' && venc.close(); } catch (e) { /* closed */ } try { aenc && aenc.state !== 'closed' && aenc.close(); } catch (e) { /* closed */ }
      if (wake) { try { wake.release(); } catch (e) { /* released */ } } btn.disabled = true; btn.onclick = null; FASTCTL.cancel = null; paused = false; { const rsm = $('#rsFastResume'); if (rsm) { rsm.hidden = true; rsm.onclick = null; } }
      if (sink) { try { await sink.abort(); } catch (e) { /* closed */ } }
    }
  }

  // ---- Subtitles mode (Menu › Subtitles) ----
  // Video → Step 2 (short cues) → Step 3 (plain translation only) → Step 5 (Render). No Voice Over: the original sound stays and the
  // translated lines are burned into the video at their original times. Step 5 already knows how to render without a voice-over
  // (noVo); this block only fills ST.cues from Step 3 and switches the visible steps / settings.
  const CUE_NOTE = $('#rsTrCueNote').textContent;
  const CUE_PRE = { recap: [['14', 'တို'], ['24', 'အလယ်'], ['36', 'ရှည်'], ['50', 'အရှည်ဆုံး']], subs: [['12', 'အတိုဆုံး'], ['16', 'တို'], ['20', 'အလယ်'], ['28', 'ရှည်']] };
  const CUE_NOTE_SUBS = 'Subtitles mode — စာတန်းတစ်ကြောင်းကို တိုတိုလေး ဖြတ်ရင် ဖတ်ရလွယ်ပါတယ် (၁၂ – ၂၈ ကို အကြံပြုပါတယ်)။ 5 – 200 ကြား ဂဏန်း ကိုယ်တိုင် ရိုက်လို့ရပါတယ်။ ဒီ mode ရဲ့ တန်ဖိုးကို AI Recap နဲ့ သီးခြား မှတ်ထားပါမယ်။';
  const RETELL_IDS = ['#rsCpRt', '#rsCpSh', '#rsCpDl', '#rsCpCa', '#rsCpCu', '#rsCpDe', '#rsCpFa', '#rsCpCi', '#rsCpEm', '#rsCpDr', '#rsCpCo', '#rsCpLi', '#rsCpEx', '#rsCpHy'];
  let subPanelPending = false;
  const showIf = (n, on) => { if (n) n.style.display = on ? '' : 'none'; };
  // the same signature changes when a line, its time, its translation or the video length changes
  const subsSig = () => ST.subs.map(s => [s.timeLine || '', s.translatedText == null ? '' : s.translatedText, (s.textLines || []).join(' ')].join('|')).join('\n') + '#' + (edDur() || ST.dur || 0);
  function subsCues() {
    const D = edDur() || ST.dur || 0, translated = ST.subs.some(s => String(s.translatedText || '').trim()), out = [];
    ST.subs.forEach(s => {
      const raw = translated ? s.translatedText : (s.textLines || []).join(' '), text = String(raw == null ? '' : raw).replace(/\s*\r?\n\s*/g, ' ').trim(), t = srtCueTimes(s);
      if (!text || !t) return;
      const a = Math.max(0, t.start), b = D > 0 ? Math.min(D, t.end) : t.end;
      if (b - a > 0.05) out.push({ a, b, text });
    });
    out.sort((p, q) => p.a - q.a);
    for (let i = 0; i < out.length - 1; i++) if (out[i].b > out[i + 1].a) out[i].b = Math.max(out[i].a + 0.05, out[i + 1].a); // lines never overlap
    return { out, translated };
  }
  // Step 5 opens → the subtitle cues follow Step 3 (only rebuilt when Step 2 / Step 3 changed, so SRT Edit changes stay)
  function subsSync(force) {
    if (!SUBS() || ST.mixed) return;
    const sig = subsSig();
    if (!force && ST.subCuesSig === sig && (ST.cues.length || !ST.subs.length)) return;
    if (ST.subCuesSig && ST.subCuesSig !== sig && X.undo.length && ST.cues.length && !confirm('Step 2 / Step 3 စာ ပြောင်းသွားလို့ စာတန်းတွေ ပြန်တည်ဆောက်ရပါမယ်။ SRT Edit မှာ ပြင်ထားတာတွေ ပျောက်ပါမယ်။ ဆက်လုပ်မလား?')) { ST.subCuesSig = sig; return; }
    const r = subsCues();
    ST.cues = r.out; X.undo = []; ST.subCuesSig = sig;
    if (!ST.subs.length) log('⚠ Transcription (Step 2) အရင်လုပ်ပါ — အခုတော့ စာတန်း မပါသေးပါ');
    else if (!r.translated) log('⚠ Step 3 ဘာသာမပြန်ရသေးလို့ မူရင်းဘာသာစာကိုပဲ စာတန်းအဖြစ် သုံးထားပါတယ် — မြန်မာစာတန်းလိုချင်ရင် Step 3 မှာ ဘာသာပြန်ပါ (' + r.out.length + ' ခု)');
    else log('✓ Subtitles — မြန်မာစာတန်း ' + r.out.length + ' ခု အဆင်သင့် (Voice Over မပါ · မူရင်းအသံ)');
  }
  // first time Step 5 opens in Subtitles mode: show the SUBTITLE settings straight away
  function subsPanel() {
    if (!SUBS() || !subPanelPending) return; subPanelPending = false;
    const t = el.querySelector('section[data-p="5"] .rs-ibar .rs-tab[data-t="sub"]'); if (t) t.click();
  }
  function applyMode() {
    const on = SUBS();
    el.classList.toggle('rs-subs', on);
    $$('#rsModeBar span').forEach(x => x.classList.toggle('on', x.dataset.md === MODE));
    
    // Step 2: separate remembered cue length + shorter presets
    const pre = CUE_PRE[on ? 'subs' : 'recap'];
    $$('#rsTrPre .rs-tile').forEach((x, i) => { if (pre[i]) { x.dataset.v = pre[i][0]; x.textContent = pre[i][1] + ' (' + pre[i][0] + ')'; } });
    cueEl.value = String(clamp(parseInt(safeLsGet(cueKey()), 10) || cueDef(), 5, 200)); cuePaint();
    $('#rsTrCueNote').textContent = on ? CUE_NOTE_SUBS : CUE_NOTE;
    // Step 3: plain translation only (no retell styles, no ♂/♀ or 8-character voice split — those are for a voice-over)
    RETELL_IDS.forEach(id => showIf($(id), !on));
    showIf($('#rsCpDe') && $('#rsCpDe').parentNode, !on);
    showIf($('#rsCpTx'), !on); showIf($('#rsTlMoreRow'), !on); showIf($('#rsRoleBar'), !on); showIf($('#rsCastBar'), !on);
    // Next buttons: Step 3 → Step 5 in Subtitles mode
    $$('#rsPage section[data-p] .rs-next').forEach(b => { const n = +b.closest('section').dataset.p; if (n < STEPS.length) b.innerHTML = `Next · ${STEPS[stepAfter(n) - 1]} <i class="fa-solid fa-arrow-right"></i>`; });
    subPanelPending = on;
    refreshList();
    window.dispatchEvent(new Event('recapmodechange'));
  }
  function setModeRaw(m) { MODE = m === 'subs' ? 'subs' : 'recap'; safeLsSet(MODE_KEY, MODE); applyMode(); }
  // switching by hand (menu / the switch on the Step list): the voice-over of an AI Recap project is parked and comes back when you return
  function modeSwitch(m) {
    if (m !== 'subs' && m !== 'recap') return false;
    if (m === MODE) return true;
    if (pgBusy || Object.keys(TM.t0).length) { log('⚠ အလုပ်လုပ်နေဆဲ — ပြီးမှ mode ပြောင်းပါ'); return false; }
    if (MODE === 'recap') {
      ST.stash = { mixed: ST.mixed, cues: ST.cues, plan: ST.plan, keep: ST.keep, keepInfo: ST.keepInfo, vplanAuto: ST.vplanAuto };
      ST.mixed = null; ST.cues = []; ST.plan = []; ST.keep = false; ST.keepInfo = null; ST.vplanAuto = false; ST.subCuesSig = null; X.undo = [];
    } else {
      const k = ST.stash; ST.stash = null; ST.subCuesSig = null; X.undo = [];
      if (k) Object.assign(ST, k); else { ST.mixed = null; ST.cues = []; ST.plan = []; ST.keep = false; ST.keepInfo = null; ST.vplanAuto = false; }
    }
    if (!$('#rsPage').hidden) { try { pv.pause(); edV.pause(); } catch (e) { /* players not ready */ } $('#rsPage').hidden = true; $('#rsList').hidden = false; }
    setModeRaw(m);
    log(SUBS() ? 'ℹ Subtitles mode ဖွင့်ပြီး — Step 4 (Voice Over) မပါပါ' : 'ℹ AI Recap mode ပြန်ဖွင့်ပြီး');
    if (window.History2) History2.recapDirty();
    return true;
  }
  $$('#rsModeBar span').forEach(x => click(x, () => modeSwitch(x.dataset.md)));
  applyMode();

  // ---- History hooks: save / reopen a project (used by history.js) ----
  window.RecapStudio = {
    // used by autosave.js: which step page is open, jump to a step, is a project loaded, and the overlay items (text / blur) that are not part of the History record
    page() { return $('#rsPage').hidden ? 0 : (parseInt((($('#rsPT').textContent || '').match(/\d+/) || [0])[0], 10) || 0); },
    go(n) { if (n >= 1 && n <= STEPS.length) go(n); },
    mode() { return MODE; },
    setMode(m) { return modeSwitch(m); },
    isEmpty() { return !ST.file && !ST.subs.length; },
    extra() { return { items: S.items.filter(x => x.type !== 'img').map(x => ({ ...x })) }; },
    async applyExtra(o) {
      if (!o || !Array.isArray(o.items) || !o.items.length) return;
      S.items = o.items.map(x => ({ ...x })); select(-1);
      for (const f of new Set(S.items.filter(x => x.type === 'text').map(x => x.font || 'def'))) await loadFont(f);
      drawPrev();
    },
    async snapshot() {
      if (!ST.file && !ST.subs.length) return null;
      if (!ST.hid) ST.hid = 'recap-' + Date.now();
      try { if (pv.videoWidth) { const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * pv.videoHeight / pv.videoWidth); c.getContext('2d').drawImage(pv, 0, 0, c.width, c.height); ST.thumb = c.toDataURL('image/jpeg', 0.7); } } catch (e) { /* no frame yet */ }
      if (S.cover) { const c = coverCanvas(320); ST.thumb = c.toDataURL('image/jpeg', 0.7); }
      const blobOf = async u => { try { return u ? await (await fetch(u)).blob() : null; } catch (e) { return null; } };
      const n = Object.keys(ST.done).length;
      return { id: ST.hid, tool: 'recap', title: ST.file ? ST.file.name.replace(/\.[^.]+$/, '') : 'Untitled Project', meta: n + '/5 steps', mode: MODE, dur: ST.dur, w: ST.w, h: ST.h, done: { ...ST.done }, tm: { ...TM.v }, thumb: ST.thumb || '', srcDur: ST.srcDur, clips: JSON.parse(JSON.stringify(ST.clips)), subSig: ST.subSig, keep: ST.keep, keepInfo: ST.keepInfo,
        cover: ST.coverBlob || null, coverDur: S.coverDur, coverFit: S.coverFit, coverTexts: S.coverTexts.filter(t => t.text.trim()).map(t => ({ ...t })),
        subs: JSON.parse(JSON.stringify(ST.subs)), plan: ST.plan, cues: ST.cues, vo: await blobOf(ST.voUrl), out: await (async () => { const b = await blobOf(ST.outUrl); return b && b.size <= 400 * 1048576 ? b : null; })(),
        src: ST.file && ST.file.size <= 120 * 1048576 ? ST.file : null, srcName: ST.file ? ST.file.name : '' };
    },
    async restore(rec) {
      { const wantMode = rec.mode === 'subs' || rec.mode === 'recap' ? rec.mode : (rec.vo ? 'recap' : MODE); if (wantMode !== MODE) setModeRaw(wantMode); }
      Object.assign(ST, { stash: null, subCuesSig: null, subs: rec.subs || [], plan: rec.plan || [], cues: rec.cues || [], done: rec.done || {}, dur: rec.dur || 0, w: rec.w || 0, h: rec.h || 0, hid: rec.id, thumb: rec.thumb, mixed: null,
        srcDur: rec.srcDur || rec.dur || 0, subSig: rec.subSig || null, keep: !!rec.keep, keepInfo: rec.keepInfo || null,
        clips: rec.clips && rec.clips.length ? rec.clips : (rec.srcDur || rec.dur ? [{ a: 0, b: rec.srcDur || rec.dur, vol: 1 }] : []) });
      if (SUBS() && (rec.cues || []).length) ST.subCuesSig = subsSig(); // keep the saved subtitle cues (they may have been hand-edited)
      if (rec.src) {
        ST.file = new File([rec.src], rec.srcName || 'video.mp4', { type: rec.src.type });
        if (ST.url) URL.revokeObjectURL(ST.url); ST.url = URL.createObjectURL(ST.file);
        $('#rsInV').hidden = true; pv.src = ST.url; pv.load(); // the edited preview now lives inside Step 1
        ST.srcFps = 0; paintChips(); detectSrcFps(ST.file);
      } else { ST.file = null; $('#rsChips').innerHTML = '<span>ဗီဒီယိုဖိုင်ကို မသိမ်းထားပါ — Step 1 မှာ ပြန်ရွေးပါ</span>'; }
      edLoad(); dropVoices(); if (rec.vo) S.keepLen = rec.keep ? '1' : '0';
      if (rec.vo) {
        if (ST.voUrl) URL.revokeObjectURL(ST.voUrl); ST.voUrl = URL.createObjectURL(rec.vo); const au = $('#rsAudio'); au.src = ST.voUrl; au.hidden = false;
        try { const ac = new (window.AudioContext || window.webkitAudioContext)(); ST.mixed = await ac.decodeAudioData(await rec.vo.arrayBuffer()); ac.close(); } catch (e) { log('⚠ အသံ ပြန်ဖွင့်မရပါ: ' + e.message); }
      }
      if (rec.out) { if (ST.outUrl) URL.revokeObjectURL(ST.outUrl); ST.outUrl = URL.createObjectURL(rec.out); const out = $('#rsOut'); out.innerHTML = ''; const v = document.createElement('video'); v.controls = true; v.playsInline = true; v.src = ST.outUrl; out.appendChild(v); bindOut(v); }
      clearCover(); S.coverDur = rec.coverDur || '0.5'; S.coverFit = rec.coverFit || 'crop';
      ['coverDur', 'coverFit'].forEach(k => $$('.rs-tiles[data-k="' + k + '"] .rs-tile').forEach(x => x.classList.toggle('on', x.dataset.v === S[k])));
      if (rec.cover && await setCover(rec.cover)) {
        S.coverTexts = (rec.coverTexts || []).map(t => ({ ...t })); S.cvSel = -1; cvPanel();
        for (const t of S.coverTexts) await loadFont(t.font);
        drawPrev();
      }
      TM.v = { ...(rec.tm || {}) }; TM.t0 = {}; tmPaint(); showPrev(); renderSegs(); refreshList(); log('✓ History ကနေ project ပြန်ဖွင့်ပြီး');
    }
  };
})();

// ---- Step 5 · Render: Stop button is always readable ----
// Solid red with white text while a render is running; a calm grey (full opacity, readable text) while nothing is running.
// Uses the button's id so it wins over any rs-stop / :disabled rule of redesign.css, in the light and the dark theme.
(function () {
  const st = document.createElement('style');
  st.textContent = 'html[data-theme] main button#rsStopR{background:#d6282b!important;color:#fff!important;border:1px solid #d6282b!important;opacity:1!important;box-shadow:0 6px 16px rgba(214,40,43,.28)!important;text-shadow:none!important;cursor:pointer}' +
    'html[data-theme] main button#rsStopR *{color:#fff!important;opacity:1!important}' +
    'html[data-theme] main button#rsStopR:disabled{background:var(--tint2)!important;color:var(--mute)!important;border:1px solid var(--line)!important;box-shadow:none!important;opacity:1!important;cursor:not-allowed}' +
    'html[data-theme] main button#rsStopR:disabled *{color:var(--mute)!important}';
  document.head.appendChild(st);
})();

// ---- Gemini voices: Burmese names, split into ♂ ယောက်ျား / ♀ မိန်းမ (added at the end; nothing above this line was changed) ----
// Relabels the Gemini voices that are already in the Voice list, adds the missing ones, and puts them in two groups.
// Voice ids (the values sent to Gemini) are NOT changed, only the names shown. Guarded: if VOICES / voiceSelect have a different shape,
// this block does nothing and cannot break the app.
(function () {
  // [id, 'm' | 'f', Burmese name, Burmese style]
  const G = [
    ['Puck', 'm', 'ပတ်ခ်', 'သွက်လက်ရွှင်လန်း'], ['Charon', 'm', 'ချာရွန်', 'သတင်းဖတ်သံ'], ['Fenrir', 'm', 'ဖန်ရီးရ်', 'စိတ်လှုပ်ရှားသံ'], ['Orus', 'm', 'အိုးရပ်စ်', 'ခိုင်မာပြတ်သား'],
    ['Enceladus', 'm', 'အင်ဆလေဒတ်စ်', 'လေသံပါ'], ['Iapetus', 'm', 'အိုင်အပီတပ်စ်', 'ကြည်လင်'], ['Umbriel', 'm', 'အမ်ဘရီအယ်လ်', 'ပေါ့ပါးသက်သာ'], ['Algieba', 'm', 'အယ်လ်ဂျီဘာ', 'ချောမွေ့နက်ရှိုင်း'],
    ['Algenib', 'm', 'အယ်လ်ဂျီနစ်', 'ကြမ်းသံပါ'], ['Rasalgethi', 'm', 'ရာဆယ်လ်ဂျီသီ', 'သတင်းအချက်အလက်ပြ'], ['Alnilam', 'm', 'အယ်လ်နီလမ်', 'ခိုင်မာပြတ်သား'], ['Schedar', 'm', 'ရှီဒါ', 'တည်ငြိမ်'],
    ['Achird', 'm', 'အေချဒ်', 'ဖော်ရွေ'], ['Zubenelgenubi', 'm', 'ဇူဘီနယ်ဂျီနူဘီ', 'ပေါ့ပေါ့ပါးပါး'], ['Sadachbia', 'm', 'ဆာဒက်ချ်ဘီယာ', 'သက်ဝင်လှုပ်ရှား'], ['Sadaltager', 'm', 'ဆာဒယ်လ်တေဂျာ', 'ဗဟုသုတရှိသံ'],
    ['Zephyr', 'f', 'ဇက်ဖာ', 'တောက်ပလင်း'], ['Kore', 'f', 'ကိုရီ', 'ခိုင်မာပြတ်သား'], ['Leda', 'f', 'လီဒါ', 'ငယ်ရွယ်သံ'], ['Aoede', 'f', 'အိုအီဒီ', 'လေပြေသလို နွေးထွေး'],
    ['Callirrhoe', 'f', 'ကယ်လီရိုအီ', 'ပေါ့ပါးသက်သာ'], ['Autonoe', 'f', 'အော်တိုနိုအီ', 'တောက်ပလင်း'], ['Despina', 'f', 'ဒက်စ်ပီးနာ', 'ချောမွေ့'], ['Erinome', 'f', 'အယ်ရီနိုမီ', 'ကြည်လင်'],
    ['Laomedeia', 'f', 'လာအိုမီဒီယာ', 'သွက်လက်ရွှင်လန်း'], ['Achernar', 'f', 'အေချာနာ', 'နူးညံ့'], ['Gacrux', 'f', 'ဂါခရက်စ်', 'ရင့်ကျက်'], ['Pulcherrima', 'f', 'ပါလ်ချယ်ရီမာ', 'ရှေ့တိုးပြတ်သား'],
    ['Vindemiatrix', 'f', 'ဗင်ဒီမီယက်ထရစ်', 'ယဉ်ကျေးသိမ်မွေ့'], ['Sulafat', 'f', 'စူလာဖတ်', 'နွေးထွေး']
  ];
  const label = g => (g[1] === 'm' ? '♂ ' : '♀ ') + g[2] + ' (' + g[0] + ') · ' + g[3];
  const addVoices = () => {
    try {
      if (typeof VOICES === 'undefined' || !Array.isArray(VOICES) || typeof voiceSelect === 'undefined' || !voiceSelect) return;
      const keep = voiceSelect.value;
      // 1) shared voice list (used by the ♂ / ♀ role dropdowns): rename the Gemini voices that exist, add the missing ones
      G.forEach(g => { const v = VOICES.find(x => String(x.id) === g[0]); if (v) v.name = label(g); else VOICES.push({ id: g[0], name: label(g), detail: (g[1] === 'm' ? 'ယောက်ျား' : 'မိန်းမ') + ' အသံ — Gemini · ' + g[3] }); });
      // 2) the Voice dropdown: relabel / add, then put the Gemini voices into two groups (Edge voices stay where they are)
      const grp = voiceSelect._gemGroups || (voiceSelect._gemGroups = { m: Object.assign(document.createElement('optgroup'), { label: '♂ ယောက်ျား အသံများ (Gemini)' }), f: Object.assign(document.createElement('optgroup'), { label: '♀ မိန်းမ အသံများ (Gemini)' }) });
      grp.m.textContent = ''; grp.f.textContent = ''; // drop options left over from an earlier run (the select may have been rebuilt since)
      G.forEach(g => {
        let o = [...voiceSelect.querySelectorAll('option')].find(x => x.value === g[0]);
        if (!o) { o = document.createElement('option'); o.value = g[0]; }
        o.textContent = label(g); grp[g[1]].appendChild(o);
      });
      if (grp.m.parentNode !== voiceSelect) voiceSelect.appendChild(grp.m);
      if (grp.f.parentNode !== voiceSelect) voiceSelect.appendChild(grp.f);
      if (keep && [...voiceSelect.options].some(o => o.value === keep)) voiceSelect.value = keep;
    } catch (e) { /* leave the app untouched */ }
  };
  addVoices(); window.addEventListener('load', addVoices);
})();

// ---- Voice picker sheet (like the reference app's "Select voice"): filter chips, search, ▶ sample per voice, Speed / Pitch / Pause / Keep original ----
// Added at the end; nothing above this line was changed. It adds a card above the Step 4 voice settings that opens a bottom sheet,
// and hides the old plain "Voice" dropdown there (only hidden, not removed). Everything chosen in the sheet is written back to the SAME
// controls the app already uses (voiceSelect, speedSlider, Pitch, Pause, Keep original), only when "ရွေးမယ်" is pressed.
// Guarded: if something it needs is missing, it does nothing and cannot break the app.
(function () {
  const SAMPLE = 'မင်္ဂလာပါ။ ဒီအသံနဲ့ ဇာတ်လမ်းအကျဉ်းကို ပြောပြပါမယ်။';
  const EDGE_MM = { thiha: ['သီဟ (Thiha)', 'm'], nilar: ['နီလာ (Nilar)', 'f'] };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fire = el => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  // Nara voices inside this sheet: ♂ / ♀ as the app itself notes them (Ko Banyar ♂, Thazin ♀). Shoon / Htet Myat: not stated anywhere -> left empty (shown under "အားလုံး" only).
  const NARA_G = { 'ko-banyar': 'm', 'thazin': 'f' };
  const NB = () => window.__recapNara || null, NTT = () => window.NaraTTS || null;
  let inited = false;

  function init() {
    try {
      if (inited) return;
      const set = document.getElementById('rsVoSet');
      if (!set || !set.children.length || typeof voiceSelect === 'undefined' || !voiceSelect) return;
      inited = true;

      const css = document.createElement('style');
      css.textContent = `
.vp-card{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;margin:0 0 10px;border-radius:16px;background:var(--tint,#fff4ee);border:1px solid var(--line,#e8d9cf);color:var(--ink,#222);text-align:left;cursor:pointer;font:inherit}
.vp-ic{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--grad,linear-gradient(135deg,#e5322d,#ff7a2f));color:#fff}
.vp-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.vp-tx b{font-size:15px;line-height:1.35}.vp-tx small{color:var(--mute,#888);font-size:12px}
#vpSheet{position:fixed;inset:0;z-index:2147483200;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}#vpSheet[hidden]{display:none}
.vp-box{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:var(--card,#fff);color:var(--ink,#222);border-radius:22px 22px 0 0;padding:16px 14px 14px;box-sizing:border-box;box-shadow:0 -10px 40px rgba(0,0,0,.35)}
.vp-h{display:flex;align-items:baseline;justify-content:space-between;margin:0 2px 10px}.vp-h b{font-size:17px}.vp-h small{color:var(--mute,#888);font-size:12px}
.vp-fb{display:flex;align-items:center;gap:8px;margin-bottom:8px}.vp-chip{padding:7px 14px;border-radius:999px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);font-size:13px;font-weight:700;cursor:pointer}
.vp-chip.on{background:var(--grad,linear-gradient(135deg,#e5322d,#ff7a2f));color:#fff;border-color:transparent}.vp-srch{margin-left:auto;width:38px;height:34px;display:grid;place-items:center;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);cursor:pointer}
#vpQ{width:100%;box-sizing:border-box;margin:0 0 8px;padding:10px 12px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);font:inherit}
.vp-list{max-height:34vh;overflow:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:12px;-webkit-overflow-scrolling:touch}
.vp-row{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;border:1px solid var(--line,#e5ddd6);background:var(--tint,#faf6f2);cursor:pointer}.vp-row.on{border-color:#e5322d;background:rgba(229,50,45,.12)}
.vp-rad{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--mute,#999);display:grid;place-items:center;box-sizing:border-box}.vp-row.on .vp-rad{border-color:#e5322d;background:#e5322d;color:#fff;font-size:10px}
.vp-in{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.vp-in b{font-size:15px;line-height:1.35}.vp-in small{color:var(--mute,#888);font-size:12px;line-height:1.35}.vp-in .vp-t{display:inline-block;margin-right:6px;padding:1px 7px;border-radius:999px;background:rgba(127,127,127,.18);font-size:11px;font-weight:700}
.vp-in .vp-t.n{background:rgba(89,212,106,.2);color:#2a9d4b}
.vp-pl{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--line,#ddd);background:var(--card,#fff);color:var(--ink,#222);cursor:pointer}.vp-pl:disabled{opacity:.5}
.vp-ctl{display:flex;align-items:center;gap:8px;margin:8px 0}.vp-ctl>span{flex:none;width:50px;font-size:13px;color:var(--mute,#888)}.vp-ctl input[type=range]{flex:1;min-width:0}.vp-ctl b{flex:none;min-width:58px;text-align:right;font-size:13px;color:#e5322d}
.vp-st{flex:none;width:30px;height:30px;border-radius:50%;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);font-size:16px;line-height:1;cursor:pointer}
.vp-tg{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:10px 2px 2px;font-size:14px;font-weight:700}.vp-hint{margin:2px 2px 8px;color:var(--mute,#888);font-size:12px;line-height:1.5}
.vp-msg{min-height:16px;margin:4px 2px;color:var(--mute,#888);font-size:12px;line-height:1.5}
.vp-btns{display:flex;gap:10px;margin-top:8px}.vp-btns button{flex:1;padding:13px;border-radius:14px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);font:inherit;font-weight:800;cursor:pointer}.vp-btns .pri{background:var(--grad,linear-gradient(135deg,#e5322d,#ff7a2f));color:#fff;border-color:transparent}`;
      document.head.appendChild(css);

      // ---- helpers that read / write the app's own controls ----
      const pitchEl = () => document.querySelector('#recapView input[data-k="vpitch"]');
      const pauseEl = () => document.querySelector('#recapView select[data-k="pause"]');
      const keepEl = () => document.getElementById('rsKeepOn');
      const spd = () => (typeof speedSlider !== 'undefined' && speedSlider) ? speedSlider : null;
      const edgeRate = s => clamp(Math.round((s - 1) * 100), -50, 100);
      function voices() { // everything in the Voice dropdown: Thiha / Nilar (Edge) + Gemini, then the Nara voices (free, in the phone)
        const base = [...voiceSelect.options].map(o => {
          const id = o.value, txt = o.textContent.trim(); let g = '', name = txt, style = '', tag = 'Gemini', native = false;
          if (/^edge:/.test(id)) {
            const k = /thiha/i.test(id) ? 'thiha' : /nilar/i.test(id) ? 'nilar' : ''; tag = 'Edge'; native = true;
            if (k) { name = id.indexOf('@') < 0 ? EDGE_MM[k][0] : txt.replace(/\s*·\s*Edge TTS\s*$/i, ''); g = EDGE_MM[k][1]; } else name = txt.replace(/\s*·\s*Edge TTS\s*$/i, '');
          } else {
            const m = txt.match(/^([♂♀])\s*/);
            if (m) { g = m[1] === '♂' ? 'm' : 'f'; const p = txt.slice(m[0].length).split(' · '); name = p[0]; style = p.slice(1).join(' · '); }
          }
          return { id, name, style, g, tag, native };
        });
        const T = NTT(); if (!T || !NB()) return base;
        return base.concat(T.voices.map(([nid, nname]) => ({ id: 'nara:' + nid, name: nname, style: 'ဖုန်းထဲမှာ run (အခမဲ့)', g: NARA_G[nid] || '', tag: 'Nara', native: false })));
      }
      const gName = g => g === 'm' ? 'ယောက်ျား' : g === 'f' ? 'မိန်းမ' : '';
      const curId = () => (NB() && NB().on && NB().pick) ? 'nara:' + NB().pick : voiceSelect.value; // the voice that is really in use now (Nara or not)
      const rolesEl = () => document.getElementById('rsRolesOn');

      // ---- the card in Step 4 ----
      const card = document.createElement('button'); card.type = 'button'; card.id = 'vpCard'; card.className = 'vp-card';
      card.innerHTML = '<span class="vp-ic"><i class="fa-solid fa-microphone"></i></span><span class="vp-tx"><b id="vpName"></b><small id="vpSub"></small></span><i class="fa-solid fa-chevron-down"></i>';
      set.parentNode.insertBefore(card, set);
      const oldLab = [...set.children].find(l => l.tagName === 'LABEL' && /^Voice \(/.test(l.textContent.trim()));
      if (oldLab) oldLab.style.display = 'none'; // the card replaces the plain dropdown (hidden only)
      function paintCard() {
        const cur = voices().find(v => v.id === curId()), s = spd(), p = pitchEl();
        document.getElementById('vpName').textContent = cur ? cur.name : 'အသံ ရွေးပါ';
        const subEl = document.getElementById('vpSub'), subTxt = [cur && gName(cur.g), cur && cur.tag, 'Speed ' + ((s && +s.value) || 1).toFixed(1) + 'x', cur && cur.id.startsWith('edge:') && p ? 'Pitch ' + (+p.value >= 0 ? '+' : '') + p.value + 'Hz' : ''].filter(Boolean).join(' · ');
        subEl.textContent = subTxt;
        if (cur && /^nara:/.test(cur.id) && NTT()) { const cid = cur.id; NTT().isCached(cid.slice(5)).then(ok => { if (curId() === cid) subEl.textContent = subTxt + ' · ' + (ok ? 'Offline' : 'မဒေါင်းရသေးပါ'); }).catch(() => { /* status is optional */ }); }
      }
      ['input', 'change'].forEach(ev => { voiceSelect.addEventListener(ev, paintCard); const s = spd(), p = pitchEl(); if (s) s.addEventListener(ev, paintCard); if (p) p.addEventListener(ev, paintCard); });
      paintCard();
      { const nm = document.getElementById('nvName'); if (nm) new MutationObserver(paintCard).observe(nm, { childList: true, characterData: true, subtree: true }); } // Nara tab changed the voice name -> repaint this card too

      // ---- the sheet ----
      const sheet = document.createElement('div'); sheet.id = 'vpSheet'; sheet.hidden = true;
      sheet.innerHTML = `<div class="vp-box">
        <div class="vp-h"><b>အသံ ရွေးပါ</b><small id="vpCnt"></small></div>
        <div class="vp-fb"><span class="vp-chip on" data-f="all" role="button" tabindex="0">အားလုံး</span><span class="vp-chip" data-f="m" role="button" tabindex="0">ယောက်ျား</span><span class="vp-chip" data-f="f" role="button" tabindex="0">မိန်းမ</span><span class="vp-srch" id="vpSrch" role="button" tabindex="0" aria-label="ရှာမယ်"><i class="fa-solid fa-magnifying-glass"></i></span></div>
        <input id="vpQ" type="text" placeholder="အသံနာမည် ရှာပါ..." hidden>
        <div class="vp-list" id="vpList"></div>
        <div class="vp-ctl"><span>Speed</span><button type="button" class="vp-st" data-d="-1" data-k="sp" aria-label="Speed လျှော့">−</button><input id="vpSp" type="range"><button type="button" class="vp-st" data-d="1" data-k="sp" aria-label="Speed တိုး">+</button><b id="vpSpV"></b></div>
        <div class="vp-ctl"><span>Pitch</span><button type="button" class="vp-st" data-d="-1" data-k="pi" aria-label="Pitch လျှော့">−</button><input id="vpPi" type="range"><button type="button" class="vp-st" data-d="1" data-k="pi" aria-label="Pitch တိုး">+</button><b id="vpPiV"></b></div>
        <p class="vp-hint">Pitch က Thiha / Nilar (Edge) အသံမှာပဲ သက်ရောက်ပါတယ်။ Gemini နဲ့ Nara အသံတွေမှာ Speed ပဲ ညှိလို့ရပါတယ်။</p>
        <p class="vp-hint">Nara (အခမဲ့) က ဖုန်းထဲမှာ run တာမို့ ဖုန်းနွေးလာနိုင်ပါတယ်။ Voice တစ်ခု ~181 MB တစ်ခါပဲ ဒေါင်းရပြီး ဖုန်းထဲ သိမ်းထားမယ်။ အင်္ဂလိပ်စာလုံးတွေ အသံမထွက်ပါ။</p>
        <div class="vp-tg"><span>စာကြောင်းကြား နားမယ်</span><label class="rs-sw"><input type="checkbox" id="vpPause" aria-label="စာကြောင်းကြား နားမယ်"><i></i></label></div>
        <div class="vp-tg"><span>မူရင်း video အရှည်အတိုင်း ထုတ်မယ်</span><label class="rs-sw"><input type="checkbox" id="vpKeep" aria-label="မူရင်း video အရှည်အတိုင်း ထုတ်မယ်"><i></i></label></div>
        <p class="vp-hint">စကားမပြောတဲ့ အပိုင်းတွေကို မူရင်း video အတိုင်း ထားမယ်။</p>
        <div class="vp-tg"><span>ယောက်ျား / မိန်းမ အသံ ခွဲမယ်</span><label class="rs-sw"><input type="checkbox" id="vpRoles" aria-label="ယောက်ျား မိန်းမ အသံ ခွဲမယ်"><i></i></label></div>
        <p class="vp-hint">Step 3 မှာ စာကြောင်းတွေကို ကျား/မ ခွဲထားမှ အလုပ်လုပ်မယ်။ ♂ / ♀ အသံကို Step 4 ထဲက box နှစ်ခုမှာ ရွေးပါ (Edge၊ Gemini၊ Nara ရောရွေးလို့ရတယ်)။</p>
        <p class="vp-msg" id="vpMsg"></p>
        <div class="vp-btns"><button type="button" id="vpClose">ပိတ်မယ်</button><button type="button" id="vpSelect" class="pri">ရွေးမယ်</button></div></div>`;
      document.body.appendChild(sheet);
      const q = s => sheet.querySelector(s), msg = t => { q('#vpMsg').textContent = t || ''; };
      let sel = '', filter = 'all', pvBusy = false, pvPlay = null; const st = { speed: 1, pitch: 0, pause: true, keep: false, roles: false }, naraCached = {}, naraDl = {};

      function paintCtl() {
        const sp = q('#vpSp'), pi = q('#vpPi'); q('#vpSpV').textContent = st.speed.toFixed(1) + 'x'; q('#vpPiV').textContent = (st.pitch >= 0 ? '+' : '') + st.pitch + 'Hz';
        sp.value = st.speed; pi.value = st.pitch;
      }
      function paintList() {
        const text = q('#vpQ').value.trim().toLowerCase(), all = voices(), list = all.filter(v => (filter === 'all' || v.g === filter) && (!text || (v.name + ' ' + v.style).toLowerCase().includes(text)));
        q('#vpCnt').textContent = list.length + ' အသံ';
        const keepTop = q('#vpList').scrollTop;
        q('#vpList').innerHTML = '';
        list.forEach(v => {
          const row = document.createElement('div'); row.className = 'vp-row' + (v.id === sel ? ' on' : ''); row.dataset.v = v.id; row.tabIndex = 0;
          row.innerHTML = '<span class="vp-rad">' + (v.id === sel ? '<i class="fa-solid fa-check"></i>' : '') + '</span><div class="vp-in"><b></b><small></small></div><button type="button" class="vp-pl" aria-label="နမူနာ နားထောင်မယ်"><i class="fa-solid fa-play"></i></button>';
          row.querySelector('b').textContent = v.name;
          const sm = row.querySelector('small'); if (gName(v.g)) { const t = document.createElement('span'); t.className = 'vp-t'; t.textContent = gName(v.g); sm.appendChild(t); }
          if (v.native) { const t = document.createElement('span'); t.className = 'vp-t n'; t.textContent = 'Native · ' + v.tag; sm.appendChild(t); } else { const t = document.createElement('span'); t.className = 'vp-t'; t.textContent = v.tag; sm.appendChild(t); }
          if (v.style) sm.appendChild(document.createTextNode(v.style));
          if (/^nara:/.test(v.id)) { // Nara: Download / Play + Delete, like the old "Select Nara voice" sheet
            const nid = v.id.slice(5), pl = row.querySelector('.vp-pl'), dl = naraDl[nid], T = NTT();
            const t2 = document.createElement('span'); t2.className = 'vp-t' + (naraCached[nid] ? ' n' : ''); t2.textContent = naraCached[nid] ? 'Offline' : (T ? T.sizeMB : 181) + ' MB'; sm.insertBefore(t2, sm.firstChild);
            if (dl !== undefined) { const pc = document.createElement('span'); pc.className = 'vp-t dlp'; pc.textContent = dl + '%'; pl.replaceWith(pc); }
            else if (naraCached[nid] === false) { pl.dataset.a = 'dl'; pl.setAttribute('aria-label', 'ဒေါင်းမယ်'); pl.innerHTML = '<i class="fa-solid fa-download"></i>'; }
            else if (naraCached[nid] === true) { const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'vp-pl'; rm.dataset.a = 'rm'; rm.setAttribute('aria-label', 'ဖျက်မယ်'); rm.innerHTML = '<i class="fa-solid fa-trash"></i>'; row.appendChild(rm); }
          }
          q('#vpList').appendChild(row);
        });
        if (!list.length) q('#vpList').innerHTML = '<p class="vp-hint">ရှာလို့မတွေ့ပါ</p>';
        q('#vpList').scrollTop = keepTop;
      }
      function openSheet() {
        const s = spd(), p = pitchEl(), pa = pauseEl(), k = keepEl();
        sel = curId(); filter = 'all'; q('#vpQ').value = ''; q('#vpQ').hidden = true; msg('');
        sheet.querySelectorAll('.vp-chip').forEach(c => c.classList.toggle('on', c.dataset.f === 'all'));
        const sp = q('#vpSp'); if (s) { sp.min = s.min || 0.5; sp.max = s.max || 2; sp.step = s.step || 0.05; } else { sp.min = 0.5; sp.max = 2; sp.step = 0.05; }
        const pi = q('#vpPi'); if (p) { pi.min = p.min; pi.max = p.max; pi.step = p.step || 1; } else { pi.min = -30; pi.max = 30; pi.step = 1; }
        st.speed = s ? (+s.value || 1) : 1; st.pitch = p ? (+p.value || 0) : 0; st.pause = pa ? +pa.value > 0.05 : true; st.keep = k ? !!k.checked : false; const ro = rolesEl(); st.roles = ro ? !!ro.checked : false;
        q('#vpPause').checked = st.pause; q('#vpKeep').checked = st.keep; q('#vpRoles').checked = st.roles; paintCtl(); paintList(); sheet.hidden = false;
        const on = q('.vp-row.on'); if (on) on.scrollIntoView({ block: 'center' });
        refreshNara();
      }
      async function refreshNara() { // which Nara voices are already in the phone (Cache API is async)
        const T = NTT(); if (!T) return;
        for (const [nid] of T.voices) { try { naraCached[nid] = await T.isCached(nid); } catch (e) { naraCached[nid] = false; } }
        if (!sheet.hidden) paintList();
      }
      function stopPv() { if (pvPlay) { try { pvPlay.src.stop(); } catch (e) { /* already stopped */ } try { pvPlay.ctx.close(); } catch (e) { /* closed */ } pvPlay = null; } }
      function closeSheet() { stopPv(); sheet.hidden = true; }
      async function naraPreview(nid, btn) {
        const T = NTT(); if (!T) return msg('⚠ nara.js မတွေ့ပါ');
        if (pvBusy) return;
        const gen = document.getElementById('rsVo'); if (gen && gen.disabled) return msg('အသံထုတ်နေတုန်း နမူနာ မနားထောင်နိုင်ပါ — ပြီးမှ ပြန်နှိပ်ပါ');
        pvBusy = true; stopPv(); msg('Nara နမူနာ ပြင်ဆင်နေသည်...'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        try {
          const r = await T.preview(nid, m => msg(m)), i16 = new Int16Array(r.pcmBuffer), f = new Float32Array(i16.length);
          for (let k = 0; k < i16.length; k++) f[k] = i16[k] / 32768;
          const ctx = new (window.AudioContext || window.webkitAudioContext)(), buf = ctx.createBuffer(1, f.length, r.sampleRate); buf.copyToChannel(f, 0);
          const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = st.speed; src.connect(ctx.destination); src.onended = () => msg(''); src.start(); pvPlay = { src, ctx }; msg('▶ ' + T.nameOf(nid) + ' နမူနာ');
          naraCached[nid] = true;
        } catch (e) { msg('✗ ' + ((e && e.message) || e)); }
        finally { pvBusy = false; btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-play"></i>'; }
      }
      async function naraDownload(nid) {
        const T = NTT(); if (!T || naraDl[nid] !== undefined) return;
        naraDl[nid] = 0; paintList();
        try {
          await T.download(nid, (m, p) => { naraDl[nid] = p; msg(m); const el = q('.vp-row[data-v="nara:' + nid + '"] .dlp'); if (el) el.textContent = p + '%'; });
          naraCached[nid] = true; msg('✓ ' + T.nameOf(nid) + ' ဒေါင်းပြီး — ▶ နဲ့ နမူနာ နားထောင်နိုင်ပါပြီ');
        } catch (e) { msg('✗ ' + ((e && e.message) || e)); }
        finally { delete naraDl[nid]; if (!sheet.hidden) paintList(); if (NB()) NB().repaint(); }
      }
      async function naraRemove(nid) {
        const T = NTT(); if (!T) return;
        if (!confirm(T.nameOf(nid) + ' ကို ဖုန်းထဲက ဖျက်မလား?')) return;
        try { stopPv(); await T.remove(nid); naraCached[nid] = false; msg(''); } catch (e) { msg('✗ ' + ((e && e.message) || e)); }
        if (!sheet.hidden) paintList(); if (NB()) NB().repaint();
      }
      async function preview(id, btn) {
        if (/^nara:/.test(id)) return naraPreview(id.slice(5), btn);
        if (pvBusy) return;
        const gen = document.getElementById('rsVo'); if (gen && gen.disabled) return msg('အသံထုတ်နေတုန်း နမူနာ မနားထောင်နိုင်ပါ — ပြီးမှ ပြန်နှိပ်ပါ');
        if (typeof synthesizeChunk !== 'function') return msg('✗ synthesizeChunk မတွေ့ပါ');
        pvBusy = true; stopPv(); msg('နမူနာ ထုတ်နေသည်...'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        const edge = /^edge:/.test(id);
        try {
          try { if (typeof readTtsSettings === 'function') readTtsSettings(); } catch (e) { /* settings read is optional */ }
          if (typeof setEdgeProsody === 'function') setEdgeProsody(edge ? edgeRate(st.speed) : 0, edge ? st.pitch : 0);
          try { if (typeof ttsAborted !== 'undefined') ttsAborted = false; } catch (e) { /* not available */ } let r; try { r = await synthesizeChunk(SAMPLE, id); } finally { if (typeof setEdgeProsody === 'function') setEdgeProsody(0, 0); }
          const i16 = new Int16Array(r.pcmBuffer, 0, r.pcmBuffer.byteLength >> 1), f = new Float32Array(i16.length);
          for (let k = 0; k < i16.length; k++) f[k] = i16[k] / 32768;
          const ctx = new (window.AudioContext || window.webkitAudioContext)(), buf = ctx.createBuffer(1, f.length, r.sampleRate); buf.copyToChannel(f, 0);
          const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = edge ? 1 : st.speed; src.connect(ctx.destination); src.onended = () => msg(''); src.start(); pvPlay = { src, ctx }; msg('▶ နမူနာ ဖွင့်နေသည်');
        } catch (e) { msg('✗ ' + ((e && e.message) || e) + (edge ? ' (Edge Worker URL ထည့်ထားလား စစ်ပါ)' : ' (Gemini key ထည့်ထားလား စစ်ပါ)')); }
        finally { pvBusy = false; btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-play"></i>'; }
      }
      function apply() {
        const B = NB(), toNara = /^nara:/.test(sel) && !!B;
        if (toNara) B.set(sel.slice(5)); // a Nara voice was picked -> Nara on with that voice
        else {
          if (sel && !/^nara:/.test(sel) && sel !== voiceSelect.value) { voiceSelect.value = sel; fire(voiceSelect); }
          if (B && B.on) B.off();
          const nara = document.getElementById('rsNara'); if (nara && nara.value) { const off = document.querySelector('#nvSeg span[data-m="off"]'); if (off) off.click(); } // Nara off → this voice is used
        }
        const s = spd(); if (s) { s.value = String(st.speed); fire(s); }
        const p = pitchEl(); if (p) { p.value = String(st.pitch); p.dispatchEvent(new Event('input', { bubbles: true })); }
        const pa = pauseEl(); if (pa) { const want = st.pause ? (+pa.value > 0.05 ? pa.value : '0.18') : '0.02'; if (pa.value !== want) { pa.value = want; pa.dispatchEvent(new Event('change', { bubbles: true })); } }
        const k = keepEl(); if (k && k.checked !== st.keep) { k.checked = st.keep; k.dispatchEvent(new Event('change', { bubbles: true })); }
        const ro = rolesEl(); if (ro && ro.checked !== st.roles) { ro.checked = st.roles; ro.dispatchEvent(new Event('change', { bubbles: true })); }
        paintCard();
      }

      card.addEventListener('click', openSheet);
      if (NB() && NTT()) { const hs = document.createElement('style'); hs.textContent = '#nvCard,.rs-nara{display:none!important}'; document.head.appendChild(hs); } // the whole Nara free box is hidden only (not removed): Nara voices are picked in this sheet now
      { const old = document.getElementById('nvSheet'); // the Nara card / Nara tab used to open the small Nara-only sheet: open this full sheet instead (the old sheet's code is untouched)
        if (old) new MutationObserver(() => { if (!old.hidden && NTT() && NB()) { old.hidden = true; openSheet(); } }).observe(old, { attributes: true, attributeFilter: ['hidden'] }); }
      sheet.addEventListener('click', e => {
        if (e.target === sheet) return closeSheet();
        const chip = e.target.closest('.vp-chip'); if (chip) { filter = chip.dataset.f; sheet.querySelectorAll('.vp-chip').forEach(c => c.classList.toggle('on', c === chip)); return paintList(); }
        if (e.target.closest('#vpSrch')) { const i = q('#vpQ'); i.hidden = !i.hidden; if (!i.hidden) i.focus(); return; }
        const stp = e.target.closest('.vp-st'); if (stp) { const d = +stp.dataset.d; if (stp.dataset.k === 'sp') { const sp = q('#vpSp'); st.speed = clamp(Math.round((st.speed + d * (+sp.step || 0.05)) * 100) / 100, +sp.min, +sp.max); } else { const pi = q('#vpPi'); st.pitch = clamp(st.pitch + d * (+pi.step || 1), +pi.min, +pi.max); } return paintCtl(); }
        const row = e.target.closest('.vp-row'); if (!row) return;
        const act = e.target.closest('[data-a]');
        if (act && /^nara:/.test(row.dataset.v)) { const nid = row.dataset.v.slice(5); sel = row.dataset.v; if (act.dataset.a === 'dl') { paintList(); return naraDownload(nid); } if (act.dataset.a === 'rm') { paintList(); return naraRemove(nid); } }
        const pl = e.target.closest('.vp-pl'); if (pl) { sel = row.dataset.v; paintList(); const nb = q('.vp-row.on .vp-pl'); return preview(row.dataset.v, nb || pl); }
        sel = row.dataset.v; paintList();
      });
      q('#vpSp').addEventListener('input', e => { st.speed = +e.target.value; paintCtl(); });
      q('#vpPi').addEventListener('input', e => { st.pitch = +e.target.value; paintCtl(); });
      q('#vpPause').addEventListener('change', e => { st.pause = e.target.checked; });
      q('#vpKeep').addEventListener('change', e => { st.keep = e.target.checked; });
      q('#vpRoles').addEventListener('change', e => { st.roles = e.target.checked; });
      q('#vpQ').addEventListener('input', paintList);
      q('#vpClose').addEventListener('click', closeSheet);
      q('#vpSelect').addEventListener('click', () => { apply(); closeSheet(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
    } catch (e) { /* leave the app untouched */ }
  }
  init(); window.addEventListener('DOMContentLoaded', init); window.addEventListener('load', init);
})();

// ---- ♂ ယောက်ျား / ♀ မိန်းမ အသံ box နှစ်ခု: box တစ်ခုချင်းမှာ ကိုယ့်ကျား/မ အသံပဲ ပြမယ် (added at the end; nothing above this line was changed) ----
// Why: fillRoleVoices() above fills the two boxes when this file starts, BEFORE the Gemini voices are renamed / extended (block further up),
// so both boxes showed the same 8 English-named voices, male and female mixed. This block re-fills them AFTER that, one gender per box,
// with the Burmese names, and does it again every time fillRoleVoices() rewrites a box (a MutationObserver watches the two selects).
// Only the option lists change: ids / values sent to the voice engines are NOT changed. Nara is left exactly as it was.
// Guarded: if something it needs is missing, it does nothing and cannot break the app.
(function () {
  const EDGE_NAME = { thiha: 'သီဟ (Thiha)', nilar: 'နီလာ (Nilar)' };
  const genderOf = v => {
    const id = String(v.id), m = String(v.name || '').match(/^([♂♀])/);
    return /thiha/i.test(id) ? 'm' : /nilar/i.test(id) ? 'f' : m ? (m[1] === '♂' ? 'm' : 'f') : '';
  };
  let busy = false, obs = null;
  function refill() {
    if (busy) return;
    try {
      const M = document.getElementById('rsVoM'), F = document.getElementById('rsVoF'), nara = document.getElementById('rsNara');
      if (!M || !F || typeof VOICES === 'undefined' || !Array.isArray(VOICES) || typeof voiceSelect === 'undefined' || !voiceSelect) return;
      // every kind of voice (Edge + Gemini + Nara): one gender per box. Nara voices whose gender is not known (Shoon, Htet Myat) are offered in both boxes.
      const NG = { 'ko-banyar': 'm', 'thazin': 'f' }, T = window.NaraTTS;
      const pool = VOICES.concat(T ? T.voices.map(([i, t]) => ({ id: 'nara:' + i, name: t + ' · Nara', nara: true, g: NG[i] || '' })) : []);
      busy = true;
      [[M, 'm'], [F, 'f']].forEach(([sel, g]) => {
        const list = pool.filter(v => v.nara ? (v.g === g || v.g === '') : genderOf(v) === g);
        if (!list.length) return; // nothing to split: keep the box as it is
        sel.dataset.fam = 'all'; // fillRoleVoices() skips a box whose data-fam is already 'all': keep it truthful
        const same = sel.options.length === list.length && list.every((v, i) => sel.options[i].value === String(v.id) && sel.options[i].textContent === optName(v));
        if (same) return;
        const keep = sel.value;
        sel.textContent = '';
        list.forEach(v => { const o = document.createElement('option'); o.value = String(v.id); o.textContent = optName(v); sel.appendChild(o); });
        sel.value = list.some(v => String(v.id) === keep) ? keep : String(list[0].id); // keep the earlier choice when it is still in this box
      });
      const note = document.getElementById('rsRolesNote');
      if (note) note.textContent = 'Narrator = အပေါ်မှာ ရွေးထားတဲ့ အသံ။ ♂ / ♀ အသံကို Edge၊ Gemini၊ Nara ထဲက ကြိုက်တာ ရောရွေးလို့ရပါတယ်။';
    } catch (e) { /* leave the app untouched */ }
    finally { busy = false; if (obs) obs.takeRecords(); } // ignore the changes we just made ourselves
  }
  function optName(v) {
    const k = /thiha/i.test(v.id) ? 'thiha' : /nilar/i.test(v.id) ? 'nilar' : '';
    return k ? (String(v.id).indexOf('@') < 0 ? EDGE_NAME[k] + ' · Edge' : String(v.name).replace(/\s*·\s*Edge TTS\s*$/i, '') + ' · Edge') : String(v.name);
  }
  function start() {
    try {
      const M = document.getElementById('rsVoM'), F = document.getElementById('rsVoF');
      if (!M || !F) return;
      obs = new MutationObserver(refill);
      [M, F].forEach(s => obs.observe(s, { childList: true }));
      refill();
    } catch (e) { /* leave the app untouched */ }
  }
  start(); window.addEventListener('load', refill);
})();

// ---- ♂ ယောက်ျား / ♀ မိန်းမ အသံ box နှစ်ခု: ဒီဇိုင်းအသစ် (card + "အသံ ရွေးပါ" bottom sheet) (added at the end; nothing above this line was changed) ----
// The two plain dropdowns (#rsVoM / #rsVoF) are only HIDDEN, not removed: the app keeps reading / filling them exactly as before
// (fillRoleVoices(), the one-gender-per-box block above, the voice engines, autosave / History). Each box now shows a card; tapping it opens a
// bottom sheet that lists the SAME options of that select (so a box shows only its own ♂ / ♀ voices) with filter chips, search and a ▶ sample per voice.
// "ရွေးမယ်" writes the pick back into the hidden select and fires its 'change' event, like a hand pick on the old dropdown did.
// The card repaints whenever the app changes the select (options rewritten or .value set from code). Own CSS is injected here, redesign.css is not touched.
// Guarded: if something it needs is missing, it does nothing and cannot break the app.
(function () {
  const SAMPLE = 'မင်္ဂလာပါ။ ဒီအသံနဲ့ ဇာတ်လမ်းအကျဉ်းကို ပြောပြပါမယ်။';
  const ROLE = { rsVoM: { g: 'm', title: '♂ ယောက်ျား အသံ', icon: 'fa-mars' }, rsVoF: { g: 'f', title: '♀ မိန်းမ အသံ', icon: 'fa-venus' } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NTT = () => window.NaraTTS || null, NB = () => window.__recapNara || null;
  let inited = false;

  // one <option> of the hidden select -> what the card / sheet shows
  function parse(o) {
    const id = String(o.value), txt = String(o.textContent || '').trim().replace(/^[♂♀]\s*/, '');
    const tag = /^nara:/.test(id) ? 'Nara' : /^edge:/.test(id) ? 'Edge' : 'Gemini';
    const p = txt.split(' · '), style = p.slice(1).filter(x => x !== 'Edge' && x !== 'Nara').join(' · ');
    return { id, name: p[0] || txt, style, tag, native: tag === 'Edge' };
  }

  function init() {
    try {
      if (inited) return;
      const M = document.getElementById('rsVoM'), F = document.getElementById('rsVoF'), box = document.getElementById('rsRolesBox');
      if (!M || !F || !box) return;
      inited = true;

      const css = document.createElement('style');
      css.textContent = `
.vb-wrap{display:flex;flex-direction:column;gap:12px;margin:8px 0 2px}
.vb-f{display:flex;flex-direction:column;gap:6px}
.vb-lab{font-size:12.5px;font-weight:700;color:var(--mute,#888)}
html[data-theme] button.vb-card.vb-card,button.vb-card{display:flex!important;align-items:center;gap:12px;width:100%;min-height:68px;padding:10px 14px;margin:0;text-align:left;font:inherit;cursor:pointer;background:var(--card,#fff)!important;color:var(--ink,#222)!important;border:1.5px solid var(--line,#e8d9cf)!important;border-radius:18px!important;box-shadow:var(--shadow,none)!important;-webkit-tap-highlight-color:transparent}
html[data-theme] button.vb-card.vb-card:active{transform:scale(.985)}
html[data-theme] button.vb-card.vb-card *{color:inherit!important}
.vb-ic{flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:18px}
html[data-theme] button.vb-card.vb-card .vb-ic i{color:#fff!important}
button.vb-card[data-g="m"] .vb-ic{background:linear-gradient(135deg,#2f7be8,#5aa0ff)}
button.vb-card[data-g="f"] .vb-ic{background:linear-gradient(135deg,#e8478f,#ff7ab0)}
.vb-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.vb-tx b{display:block;font-size:15.5px;line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html[data-theme] button.vb-card.vb-card .vb-tx small{display:block;font-size:12.5px;line-height:1.4;color:var(--mute,#888)!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vb-cv{flex:none;font-size:14px;opacity:.7}
#vbSheet{position:fixed;inset:0;z-index:2147483300;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}#vbSheet[hidden]{display:none}
.vb-box{width:100%;max-width:520px;max-height:90vh;display:flex;flex-direction:column;box-sizing:border-box;background:var(--card,#fff);color:var(--ink,#222);border-radius:24px 24px 0 0;padding:10px 14px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.35)}
@media(min-width:768px){#vbSheet{align-items:center}.vb-box{border-radius:24px}}
.vb-grab{flex:none;width:46px;height:5px;border-radius:9px;background:var(--line,#ddd);margin:0 auto 12px}
.vb-h{flex:none;display:flex;align-items:baseline;justify-content:space-between;margin:0 2px 10px}.vb-h b{font-size:18px}.vb-h small{color:var(--mute,#888);font-size:12.5px}
.vb-fb{flex:none;display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap}
.vb-chip{padding:7px 14px;border-radius:999px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);font-size:13px;font-weight:700;cursor:pointer;user-select:none}
.vb-chip.on{background:var(--grad,linear-gradient(135deg,#e5322d,#ff7a2f));color:#fff;border-color:transparent}
.vb-srch{margin-left:auto;width:40px;height:34px;display:grid;place-items:center;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);cursor:pointer}
#vbQ{flex:none;width:100%;box-sizing:border-box;margin:0 0 8px;padding:10px 12px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);font:inherit}
.vb-list{flex:1 1 auto;min-height:120px;overflow:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:10px;padding:2px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.vb-row{flex:none;display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:16px;border:1.5px solid var(--line,#e5ddd6);background:var(--tint,#faf6f2);cursor:pointer}
.vb-row.on{border-color:var(--b2,#ff7a2f);background:var(--tint2,#fff1ea)}
.vb-rad{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--line,#cfc4bd);box-sizing:border-box;display:grid;place-items:center;color:#fff;font-size:11px}
.vb-row.on .vb-rad{border-color:var(--b2,#ff7a2f);background:var(--b2,#ff7a2f)}
.vb-in{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.vb-in b{font-size:15.5px;line-height:1.4;word-break:break-word}
.vb-in small{display:flex;flex-wrap:wrap;align-items:center;gap:6px;color:var(--mute,#888);font-size:12.5px;line-height:1.4}
.vb-t{display:inline-block;padding:1px 8px;border-radius:999px;background:rgba(127,127,127,.18);color:var(--ink,#222);font-size:11px;font-weight:700}
.vb-t.n{background:rgba(31,157,91,.16);color:#1f9d5b}
.vb-pl{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--line,#ddd);background:var(--card,#fff);color:var(--b1,#e5322d);cursor:pointer;font-size:14px}.vb-pl:disabled{opacity:.5}
.vb-hint{flex:none;margin:2px 2px 6px;color:var(--mute,#888);font-size:12px;line-height:1.5}
.vb-msg{flex:none;min-height:16px;margin:0 2px 4px;color:var(--mute,#888);font-size:12px;line-height:1.5;word-break:break-word}
.vb-btns{flex:none;display:flex;gap:10px}.vb-btns button{flex:1;min-height:48px;padding:12px;border-radius:14px;border:1px solid var(--line,#ddd);background:var(--tint,#f6f2ee);color:var(--ink,#222);font:inherit;font-weight:800;cursor:pointer}
.vb-btns .pri{background:var(--grad,linear-gradient(135deg,#e5322d,#ff7a2f));color:#fff;border-color:transparent;box-shadow:0 6px 16px rgba(229,50,45,.25)}`;
      document.head.appendChild(css);

      // ---- the two cards (the old labels + dropdowns stay in the page, only hidden) ----
      const wrap = document.createElement('div'); wrap.className = 'vb-wrap';
      const boxes = [M, F].map(sel => {
        const r = ROLE[sel.id], f = document.createElement('div'); f.className = 'vb-f';
        const lab = document.createElement('span'); lab.className = 'vb-lab'; lab.textContent = r.title;
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vb-card'; btn.dataset.g = r.g; btn.id = 'vbCard_' + r.g;
        btn.innerHTML = '<span class="vb-ic"><i class="fa-solid ' + r.icon + '"></i></span><span class="vb-tx"><b></b><small></small></span><i class="fa-solid fa-chevron-down vb-cv"></i>';
        f.appendChild(lab); f.appendChild(btn); wrap.appendChild(f);
        const old = sel.closest('label'); if (old) old.style.display = 'none';
        return { sel, btn, g: r.g, title: r.title };
      });
      const firstLabel = M.closest('label');
      if (firstLabel && firstLabel.parentNode === box) box.insertBefore(wrap, firstLabel); else box.appendChild(wrap);

      function paint(b) {
        const o = b.sel.selectedIndex >= 0 ? b.sel.options[b.sel.selectedIndex] : null, p = o ? parse(o) : null;
        b.btn.querySelector('b').textContent = p ? p.name : 'အသံ ရွေးပါ';
        b.btn.querySelector('small').textContent = p ? [p.tag + (p.native ? ' · Native' : ''), p.style].filter(Boolean).join(' · ') : 'နှိပ်ပြီး ရွေးပါ';
      }
      const paintAll = () => { try { boxes.forEach(paint); } catch (e) { /* cosmetic only */ } };
      // the app fills the selects from code: rewritten options -> childList; sel.value = ... -> the setter below (no event is fired for that)
      const vd = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      boxes.forEach(b => {
        new MutationObserver(paintAll).observe(b.sel, { childList: true });
        b.sel.addEventListener('change', paintAll);
        if (vd && vd.get && vd.set) Object.defineProperty(b.sel, 'value', { configurable: true, get() { return vd.get.call(this); }, set(v) { vd.set.call(this, v); paintAll(); } });
      });
      paintAll();

      // ---- the sheet ----
      const sheet = document.createElement('div'); sheet.id = 'vbSheet'; sheet.hidden = true;
      sheet.innerHTML = `<div class="vb-box" role="dialog" aria-modal="true">
        <div class="vb-grab"></div>
        <div class="vb-h"><b id="vbTitle"></b><small id="vbCnt"></small></div>
        <div class="vb-fb"><span class="vb-chip on" data-f="all" role="button" tabindex="0">အားလုံး</span><span class="vb-chip" data-f="Gemini" role="button" tabindex="0">Gemini</span><span class="vb-chip" data-f="Edge" role="button" tabindex="0">Edge</span><span class="vb-chip" data-f="Nara" role="button" tabindex="0">Nara</span><span class="vb-srch" id="vbSrch" role="button" tabindex="0" aria-label="ရှာမယ်"><i class="fa-solid fa-magnifying-glass"></i></span></div>
        <input id="vbQ" type="text" placeholder="အသံနာမည် ရှာပါ..." hidden>
        <div class="vb-list" id="vbList"></div>
        <p class="vb-hint">▶ နှိပ်ရင် နမူနာ နားထောင်လို့ရတယ်။ Speed / Pitch ကို အပေါ်က "အသံ ရွေးပါ" card မှာ ညှိပါ။</p>
        <p class="vb-msg" id="vbMsg"></p>
        <div class="vb-btns"><button type="button" id="vbClose">ပိတ်မယ်</button><button type="button" id="vbSelect" class="pri">ရွေးမယ်</button></div></div>`;
      document.body.appendChild(sheet);
      const q = s => sheet.querySelector(s), msg = t => { q('#vbMsg').textContent = t || ''; };
      let cur = null, pick = '', filter = 'all', pvBusy = false, pvPlay = null; const naraCached = {}, naraDl = {};

      // current Speed / Pitch of the app (only read here, for the ▶ sample)
      const speedNow = () => { try { return (typeof speedSlider !== 'undefined' && speedSlider && +speedSlider.value) || 1; } catch (e) { return 1; } };
      const pitchNow = () => { const p = document.querySelector('#recapView input[data-k="vpitch"]'); return p ? (+p.value || 0) : 0; };

      function paintList() {
        const text = q('#vbQ').value.trim().toLowerCase(), all = cur ? [...cur.options].map(parse) : [];
        sheet.querySelectorAll('.vb-chip').forEach(c => { c.style.display = (c.dataset.f === 'all' || all.some(v => v.tag === c.dataset.f)) ? '' : 'none'; c.classList.toggle('on', c.dataset.f === filter); });
        const list = all.filter(v => (filter === 'all' || v.tag === filter) && (!text || (v.name + ' ' + v.style).toLowerCase().includes(text)));
        q('#vbCnt').textContent = list.length + ' အသံ';
        const keepTop = q('#vbList').scrollTop;
        q('#vbList').innerHTML = '';
        list.forEach(v => {
          const row = document.createElement('div'); row.className = 'vb-row' + (v.id === pick ? ' on' : ''); row.dataset.v = v.id; row.tabIndex = 0;
          row.innerHTML = '<span class="vb-rad">' + (v.id === pick ? '<i class="fa-solid fa-check"></i>' : '') + '</span><div class="vb-in"><b></b><small></small></div><button type="button" class="vb-pl" aria-label="နမူနာ နားထောင်မယ်"><i class="fa-solid fa-play"></i></button>';
          row.querySelector('b').textContent = v.name;
          const sm = row.querySelector('small'), t = document.createElement('span'); t.className = 'vb-t' + (v.native ? ' n' : ''); t.textContent = v.native ? 'Native · Edge' : v.tag; sm.appendChild(t);
          if (v.style) sm.appendChild(document.createTextNode(v.style));
          if (v.tag === 'Nara') { // Nara: ▶ only when the voice is already in the phone, else a download button (never downloads by itself)
            const nid = v.id.slice(5), pl = row.querySelector('.vb-pl'), dl = naraDl[nid], T = NTT();
            const t2 = document.createElement('span'); t2.className = 'vb-t' + (naraCached[nid] ? ' n' : ''); t2.textContent = naraCached[nid] ? 'Offline' : (T ? T.sizeMB : 181) + ' MB'; sm.appendChild(t2);
            if (dl !== undefined) { const pc = document.createElement('span'); pc.className = 'vb-t dlp'; pc.textContent = dl + '%'; pl.replaceWith(pc); }
            else if (naraCached[nid] === false) { pl.dataset.a = 'dl'; pl.setAttribute('aria-label', 'ဒေါင်းမယ်'); pl.innerHTML = '<i class="fa-solid fa-download"></i>'; }
          }
          q('#vbList').appendChild(row);
        });
        if (!list.length) q('#vbList').innerHTML = '<p class="vb-hint">ရှာလို့မတွေ့ပါ</p>';
        q('#vbList').scrollTop = keepTop;
      }
      async function refreshNara() { // which Nara voices are already in the phone (Cache API is async)
        const T = NTT(); if (!T || !cur) return;
        for (const [nid] of T.voices) { try { naraCached[nid] = await T.isCached(nid); } catch (e) { naraCached[nid] = false; } }
        if (!sheet.hidden) paintList();
      }
      function open(b) {
        cur = b.sel; pick = cur.value; filter = 'all'; q('#vbQ').value = ''; q('#vbQ').hidden = true; msg('');
        q('#vbTitle').textContent = b.title + ' ရွေးပါ';
        paintList(); sheet.hidden = false;
        const on = q('.vb-row.on'); if (on) on.scrollIntoView({ block: 'center' });
        refreshNara();
      }
      function stopPv() { if (pvPlay) { try { pvPlay.src.stop(); } catch (e) { /* already stopped */ } try { pvPlay.ctx.close(); } catch (e) { /* closed */ } pvPlay = null; } }
      function closeSheet() { stopPv(); sheet.hidden = true; cur = null; }
      function playPcm(r, rate) {
        const i16 = new Int16Array(r.pcmBuffer, 0, r.pcmBuffer.byteLength >> 1), f = new Float32Array(i16.length);
        for (let k = 0; k < i16.length; k++) f[k] = i16[k] / 32768;
        const ctx = new (window.AudioContext || window.webkitAudioContext)(), buf = ctx.createBuffer(1, f.length, r.sampleRate); buf.copyToChannel(f, 0);
        const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; src.connect(ctx.destination); src.onended = () => msg(''); src.start(); pvPlay = { src, ctx };
      }
      async function naraPreview(nid, btn) {
        const T = NTT(); if (!T) return msg('⚠ nara.js မတွေ့ပါ');
        if (pvBusy) return;
        const gen = document.getElementById('rsVo'); if (gen && gen.disabled) return msg('အသံထုတ်နေတုန်း နမူနာ မနားထောင်နိုင်ပါ — ပြီးမှ ပြန်နှိပ်ပါ');
        pvBusy = true; stopPv(); msg('Nara နမူနာ ပြင်ဆင်နေသည်...'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        try { const r = await T.preview(nid, m => msg(m)); playPcm(r, speedNow()); msg('▶ ' + T.nameOf(nid) + ' နမူနာ'); naraCached[nid] = true; }
        catch (e) { msg('✗ ' + ((e && e.message) || e)); }
        finally { pvBusy = false; btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-play"></i>'; }
      }
      async function naraDownload(nid) {
        const T = NTT(); if (!T || naraDl[nid] !== undefined) return;
        naraDl[nid] = 0; paintList();
        try {
          await T.download(nid, (m, p) => { naraDl[nid] = p; msg(m); const el = q('.vb-row[data-v="nara:' + nid + '"] .dlp'); if (el) el.textContent = p + '%'; });
          naraCached[nid] = true; msg('✓ ' + T.nameOf(nid) + ' ဒေါင်းပြီး — ▶ နဲ့ နမူနာ နားထောင်နိုင်ပါပြီ');
        } catch (e) { msg('✗ ' + ((e && e.message) || e)); }
        finally { delete naraDl[nid]; if (!sheet.hidden) paintList(); if (NB() && NB().repaint) NB().repaint(); }
      }
      async function preview(id, btn) {
        if (/^nara:/.test(id)) return naraPreview(id.slice(5), btn);
        if (pvBusy) return;
        const gen = document.getElementById('rsVo'); if (gen && gen.disabled) return msg('အသံထုတ်နေတုန်း နမူနာ မနားထောင်နိုင်ပါ — ပြီးမှ ပြန်နှိပ်ပါ');
        if (typeof synthesizeChunk !== 'function') return msg('✗ synthesizeChunk မတွေ့ပါ');
        pvBusy = true; stopPv(); msg('နမူနာ ထုတ်နေသည်...'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        const edge = /^edge:/.test(id), sp = speedNow();
        try {
          try { if (typeof readTtsSettings === 'function') readTtsSettings(); } catch (e) { /* settings read is optional */ }
          if (typeof setEdgeProsody === 'function') setEdgeProsody(edge ? clamp(Math.round((sp - 1) * 100), -50, 100) : 0, edge ? pitchNow() : 0);
          try { if (typeof ttsAborted !== 'undefined') ttsAborted = false; } catch (e) { /* not available */ } let r; try { r = await synthesizeChunk(SAMPLE, id); } finally { if (typeof setEdgeProsody === 'function') setEdgeProsody(0, 0); }
          playPcm(r, edge ? 1 : sp); msg('▶ နမူနာ ဖွင့်နေသည်');
        } catch (e) { msg('✗ ' + ((e && e.message) || e) + (edge ? ' (Edge Worker URL ထည့်ထားလား စစ်ပါ)' : ' (Gemini key ထည့်ထားလား စစ်ပါ)')); }
        finally { pvBusy = false; btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-play"></i>'; }
      }
      function apply() {
        if (!cur || !pick || ![...cur.options].some(o => o.value === pick)) return;
        if (cur.value !== pick) cur.value = pick;
        cur.dispatchEvent(new Event('change', { bubbles: true })); // = a hand pick (the app marks the box as "chosen by hand" on this event)
        paintAll();
      }

      boxes.forEach(b => b.btn.addEventListener('click', () => open(b)));
      sheet.addEventListener('click', e => {
        if (e.target === sheet) return closeSheet();
        const chip = e.target.closest('.vb-chip'); if (chip) { filter = chip.dataset.f; return paintList(); }
        if (e.target.closest('#vbSrch')) { const i = q('#vbQ'); i.hidden = !i.hidden; if (!i.hidden) i.focus(); return; }
        const row = e.target.closest('.vb-row'); if (!row) return;
        const act = e.target.closest('[data-a]');
        if (act && act.dataset.a === 'dl' && /^nara:/.test(row.dataset.v)) { pick = row.dataset.v; paintList(); return naraDownload(row.dataset.v.slice(5)); }
        const pl = e.target.closest('.vb-pl'); if (pl) { pick = row.dataset.v; paintList(); const nb = q('.vb-row.on .vb-pl'); return preview(row.dataset.v, nb || pl); }
        pick = row.dataset.v; paintList();
      });
      q('#vbQ').addEventListener('input', paintList);
      q('#vbClose').addEventListener('click', closeSheet);
      q('#vbSelect').addEventListener('click', () => { apply(); closeSheet(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
    } catch (e) { /* leave the app untouched */ }
  }
  init(); window.addEventListener('DOMContentLoaded', init); window.addEventListener('load', init);
})();
