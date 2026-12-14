// ============================================================================
// recap-studio.js — Complete Production Engine paired with index.html
// ============================================================================
(function () {
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const backoff = a => Math.min(12000, 900 * Math.pow(2, Math.max(0, a)));
  const lsGet = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtT = t => {
    t = Math.max(0, Number(t) || 0);
    return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  };
  const fmtP = t => fmtT(t) + '.' + Math.floor(Math.max(0, t) * 10 % 10);

  const ST = {
    file: null, url: '', srcDur: 0, dur: 0, w: 0, h: 0,
    clips: [], undo: [], redo: [], curEt: 0, pps: 28, selClip: 0,
    subs: [], ctx: null, cues: [], plan: [], mixed: null, voUrl: '', outUrl: '',
    overlays: [], selOv: -1, bgmBuf: null, txAbort: false, tlAbort: false, voAbort: false,
    keep: false, keepInfo: null, hist: []
  };

  // ---------------- Time & SRT Helpers ----------------
  function fmtSrtT(sec) {
    const ms = Math.round(Math.max(0, Number(sec) || 0) * 1000);
    const p = (n, l = 2) => String(n).padStart(l, '0');
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor((ms % 3600000) / 60000))}:${p(Math.floor((ms % 60000) / 1000))},${p(ms % 1000, 3)}`;
  }

  function parseSrtT(str) {
    const m = String(str || '').trim().match(/^(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/);
    return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000 : NaN;
  }

  function cueTimes(s) {
    if (!s || !s.timeLine) return null;
    const parts = String(s.timeLine).split('-->');
    if (parts.length < 2) return null;
    const start = parseSrtT(parts[0]), end = parseSrtT(parts[1].trim().split(/\s+/)[0]);
    return Number.isFinite(start) && Number.isFinite(end) ? { start, end: Math.max(start + 0.05, end) } : null;
  }

  function parseSrt(raw) {
    const clean = String(raw || '').replace(/^WEBVTT[^\n]*\n+/i, '').replace(/^\uFEFF/, '').replace(/\r/g, '').trim();
    if (!clean) return [];
    const out = [];
    for (const block of clean.split(/\n{2,}/)) {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      const tIdx = lines.findIndex(l => l.includes('-->'));
      if (tIdx < 0) continue;
      const idx = tIdx > 0 && /^\d+$/.test(lines[tIdx - 1]) ? lines[tIdx - 1] : String(out.length + 1);
      const textLines = lines.slice(tIdx + 1);
      if (textLines.length) out.push({ originalIndex: idx, timeLine: lines[tIdx].replace(/\./g, ','), textLines });
    }
    return out;
  }

  function buildSrt(subs, translated = false) {
    return (subs || []).map((s, i) => {
      const txt = translated && s.translatedText !== undefined ? s.translatedText : (s.textLines || []).join('\n');
      return `${i + 1}\n${s.timeLine}\n${txt}`;
    }).join('\n\n') + '\n';
  }

  function cuesToSrt(cues) {
    return (cues || []).map((c, i) => `${i + 1}\n${fmtSrtT(c.a)} --> ${fmtSrtT(c.b)}\n${c.text}`).join('\n\n') + '\n';
  }

  function countReadable(text) {
    const s = String(text || '').replace(/\s+/g, '');
    const mm = s.match(/(?<!\u1039)[\u1000-\u102A\u103F\u104A-\u104F]/g) || [];
    const other = s.replace(/[\u1000-\u109F]/g, '');
    return Math.max(1, mm.length + other.length);
  }

  function saveBlob(blob, name) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 60000);
    UI.log(`⬇ Downloaded ${name} (${(blob.size / 1048576).toFixed(2)} MB)`);
  }

  async function copyTxt(text, label = 'Text') {
    if (!text) return UI.toast('Nothing to copy');
    try { await navigator.clipboard.writeText(text); UI.toast(`${label} copied!`); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); UI.toast(`${label} copied!`); } catch { UI.toast('Copy failed'); }
      ta.remove();
    }
  }

  function addAct(action) {
    ST.hist.unshift({ action, time: new Date().toLocaleTimeString() });
    ST.hist = ST.hist.slice(0, 30);
    const box = $('historyList');
    if (box) {
      box.innerHTML = ST.hist.length
        ? ST.hist.map(h => `<div class="seg-item"><div class="seg-head"><span>${esc(h.action)}</span><small>${esc(h.time)}</small></div></div>`).join('')
        : '<p style="color:var(--mute);font-size:13px;">No recent activity.</p>';
    }
  }

  // ---------------- Step 1: Media Import & VN Trim Timeline ----------------
  const hasClips = () => ST.clips.length > 0;
  const edDur = () => hasClips() ? ST.clips.reduce((n, c) => n + (c.b - c.a), 0) : ST.dur;
  function s2e(s) {
    if (!hasClips()) return s;
    let o = 0;
    for (const c of ST.clips) { if (s < c.a) return o; if (s < c.b) return o + s - c.a; o += c.b - c.a; }
    return o;
  }
  function e2s(t) {
    if (!hasClips()) return t;
    let o = 0;
    for (const c of ST.clips) { const l = c.b - c.a; if (t < o + l) return c.a + Math.max(0, t - o); o += l; }
    return ST.clips[ST.clips.length - 1].b;
  }
  function eIdx(t) {
    let o = 0;
    for (let i = 0; i < ST.clips.length; i++) { const l = ST.clips[i].b - ST.clips[i].a; if (t < o + l) return i; o += l; }
    return Math.max(0, ST.clips.length - 1);
  }
  const inClip = s => ST.clips.findIndex(c => s >= c.a - 0.02 && s < c.b);
  const volAt = s => { const i = inClip(s); return i < 0 ? 1 : ST.clips[i].vol; };
  function gapFix(v) {
    if (!hasClips()) return true;
    const t = v.currentTime;
    if (inClip(t) >= 0) return true;
    const nx = ST.clips.find(c => c.a > t);
    if (!nx) return false;
    v.currentTime = nx.a;
    return true;
  }

  function paintChips() {
    const box = $('mediaChips');
    if (!ST.file && !ST.url) { box.innerHTML = '<span>ဗီဒီယို မရွေးရသေးပါ</span>'; return; }
    const chips = [fmtT(edDur()), `${ST.w || 1280}×${ST.h || 720}`];
    if (ST.file) chips.push((ST.file.size / 1048576).toFixed(1) + ' MB');
    if (ST.clips.length > 1) chips.push(`✂ ${ST.clips.length} clips`);
    box.innerHTML = chips.map(c => `<span>${esc(c)}</span>`).join('');
  }

  function drawTimeline() {
    const edTl = $('edTl'), edTrack = $('edTrack'), edClips = $('edClips'), edRule = $('edRule');
    if (!edTl || !hasClips()) return;
    const W = edTl.clientWidth || 300, dur = Math.max(1, edDur()), pps = ST.pps;
    edTrack.style.width = dur * pps + 'px';
    edTrack.style.transform = `translate3d(${W / 2 - ST.curEt * pps}px,0,0)`;
    let o = 0, ch = '';
    ST.clips.forEach((c, i) => {
      const l = c.b - c.a, sel = i === ST.selClip ? ' sel' : '';
      ch += `<div class="ed-clip${sel}" style="left:${o * pps}px;width:${Math.max(2, l * pps)}px"></div>`;
      o += l;
    });
    edClips.innerHTML = ch;
    const step = [1, 2, 5, 10, 15, 30, 60, 120, 300].find(s => s * pps >= 55) || 300;
    let rh = '';
    for (let t = 0; t <= dur; t += step) rh += `<span style="left:${t * pps}px">${fmtT(t)}</span>`;
    edRule.innerHTML = rh;
    $('edTime').textContent = `${fmtP(ST.curEt)} / ${fmtT(dur)}`;
    const selC = ST.clips[ST.selClip];
    if (selC) {
      $('edClipVol').value = Math.round(selC.vol * 100);
      $('edClipVolVal').textContent = Math.round(selC.vol * 100) + '%';
    }
  }

  function loadMediaSource(srcUrl, name, fileObj) {
    if (ST.url && ST.url.startsWith('blob:')) URL.revokeObjectURL(ST.url);
    Object.assign(ST, { file: fileObj || null, url: srcUrl, subs: [], cues: [], plan: [], mixed: null, undo: [], redo: [], curEt: 0 });
    const edV = $('edVideo');
    edV.src = srcUrl;
    UI.prog('Step 1 · Media Load', null, name);
    edV.onloadedmetadata = () => {
      ST.srcDur = edV.duration || 0; ST.dur = ST.srcDur;
      ST.w = edV.videoWidth || 1280; ST.h = edV.videoHeight || 720;
      ST.clips = ST.srcDur > 0 ? [{ a: 0, b: ST.srcDur, vol: 1 }] : [];
      $('edBox').hidden = !ST.clips.length;
      ST.pps = clamp(320 / Math.max(ST.dur, 1), 4, 80);
      paintChips();
      drawTimeline();
      UI.markStep(1, `${fmtT(ST.dur)} · ${ST.w}×${ST.h}`, '00:01');
      UI.prog('Step 1 · Ready', 1, name);
      addAct(`Loaded media: ${name}`);
      UI.log(`✓ Media loaded: ${name} (${fmtT(ST.dur)}, ${ST.w}×${ST.h})`);
      drawPreview();
    };
    edV.onerror = () => {
      UI.prog('Step 1 · Error', 1, 'Preview unavailable');
      UI.log('⚠ Browser cannot preview this media container directly, but you can still proceed if audio decodes.');
    };
  }

  function initStep1() {
    const dz = $('dropzone'), vf = $('videoFile'), edV = $('edVideo');
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', e => {
      e.preventDefault(); dz.classList.remove('over');
      if (e.dataTransfer.files.length) loadMediaSource(URL.createObjectURL(e.dataTransfer.files[0]), e.dataTransfer.files[0].name, e.dataTransfer.files[0]);
    });
    vf.addEventListener('change', e => {
      const f = e.target.files[0];
      if (f) loadMediaSource(URL.createObjectURL(f), f.name, f);
    });
    $('btnAddUrl').addEventListener('click', () => {
      const u = $('videoUrl').value.trim();
      if (!u) return UI.toast('Paste a valid URL');
      loadMediaSource(u, u.split('/').pop().split('?')[0] || 'URL_Video.mp4', null);
    });

    $('edPlay').addEventListener('click', () => {
      if (edV.paused) { edV.currentTime = e2s(ST.curEt); edV.play().catch(() => {}); }
      else edV.pause();
    });
    edV.addEventListener('play', () => {
      $('edPlay').innerHTML = '<i class="fa-solid fa-pause"></i>';
      const tick = () => {
        if (edV.paused) return;
        if (!gapFix(edV)) { edV.pause(); ST.curEt = edDur(); drawTimeline(); return; }
        ST.curEt = clamp(s2e(edV.currentTime), 0, edDur());
        ST.selClip = eIdx(ST.curEt);
        edV.volume = clamp(volAt(edV.currentTime), 0, 1);
        drawTimeline();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    edV.addEventListener('pause', () => { $('edPlay').innerHTML = '<i class="fa-solid fa-play"></i>'; });

    let dragTl = null;
    $('edTl').addEventListener('pointerdown', e => {
      if (!hasClips()) return;
      edV.pause();
      dragTl = { x: e.clientX, et: ST.curEt };
      try { $('edTl').setPointerCapture(e.pointerId); } catch {}
    });
    $('edTl').addEventListener('pointermove', e => {
      if (!dragTl) return;
      ST.curEt = clamp(dragTl.et - (e.clientX - dragTl.x) / ST.pps, 0, edDur());
      ST.selClip = eIdx(ST.curEt);
      edV.currentTime = e2s(ST.curEt);
      drawTimeline();
    });
    $('edTl').addEventListener('pointerup', () => { dragTl = null; });

    $('edSplit').addEventListener('click', () => {
      if (!hasClips()) return;
      const i = eIdx(ST.curEt), c = ST.clips[i], s = e2s(ST.curEt);
      if (s - c.a < 0.15 || c.b - s < 0.15) return UI.toast('Too close to clip edge');
      ST.undo.push(JSON.stringify(ST.clips)); ST.redo = [];
      ST.clips.splice(i, 1, { a: c.a, b: s, vol: c.vol }, { a: s, b: c.b, vol: c.vol });
      paintChips(); drawTimeline(); UI.toast('Clip split!');
    });
    $('edDel').addEventListener('click', () => {
      if (ST.clips.length < 2) return UI.toast('Need at least 2 clips to delete');
      ST.undo.push(JSON.stringify(ST.clips)); ST.redo = [];
      const i = eIdx(ST.curEt);
      ST.clips.splice(i, 1);
      ST.dur = edDur(); ST.curEt = clamp(ST.curEt, 0, ST.dur);
      edV.currentTime = e2s(ST.curEt);
      paintChips(); drawTimeline(); UI.toast('Clip deleted');
    });
    $('edUndo').addEventListener('click', () => {
      if (!ST.undo.length) return;
      ST.redo.push(JSON.stringify(ST.clips));
      ST.clips = JSON.parse(ST.undo.pop()); ST.dur = edDur();
      paintChips(); drawTimeline();
    });
    $('edRedo').addEventListener('click', () => {
      if (!ST.redo.length) return;
      ST.undo.push(JSON.stringify(ST.clips));
      ST.clips = JSON.parse(ST.redo.pop()); ST.dur = edDur();
      paintChips(); drawTimeline();
    });
    $('edVolBtn').addEventListener('click', () => { $('edVolBox').hidden = !$('edVolBox').hidden; });
    $('edClipVol').addEventListener('input', e => {
      const c = ST.clips[ST.selClip];
      if (!c) return;
      c.vol = +e.target.value / 100;
      $('edClipVolVal').textContent = e.target.value + '%';
    });
    $('edZoomIn').addEventListener('click', () => { ST.pps = clamp(ST.pps * 1.5, 4, 180); drawTimeline(); });
    $('edZoomOut').addEventListener('click', () => { ST.pps = clamp(ST.pps / 1.5, 4, 180); drawTimeline(); });
  }

  // ---------------- Step 2: Audio Decoder, VAD & Multi-Worker Transcription ----------------
  function createWavBlob(pcmBuf, sr = 24000, ch = 1) {
    const hdr = new ArrayBuffer(44), dv = new DataView(hdr);
    const wStr = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    wStr(0, 'RIFF'); dv.setUint32(4, 36 + pcmBuf.byteLength, true); wStr(8, 'WAVE'); wStr(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true);
    wStr(36, 'data'); dv.setUint32(40, pcmBuf.byteLength, true);
    return new Blob([hdr, pcmBuf], { type: 'audio/wav' });
  }

  function sliceTo16kWav(buf, aSec, bSec, gain = 1) {
    const sr = buf.sampleRate, chN = buf.numberOfChannels, s0 = Math.max(0, Math.floor(aSec * sr)), s1 = Math.min(buf.length, Math.ceil(bSec * sr));
    const len = Math.max(1, s1 - s0), mono = new Float32Array(len);
    for (let c = 0; c < chN; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) mono[i] += d[s0 + i] / chN; }
    const ratio = sr / 16000, outLen = Math.max(1, Math.floor(len / ratio)), pcm = new Int16Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const p = i * ratio, j = Math.floor(p), f = p - j;
      const v = clamp(((mono[j] || 0) + ((mono[j + 1] || mono[j] || 0) - (mono[j] || 0)) * f) * gain, -1, 1);
      pcm[i] = v < 0 ? v * 32768 : v * 32767;
    }
    return createWavBlob(pcm.buffer, 16000, 1);
  }

  async function decodeEditedAudio() {
    if (!ST.file) throw new Error('Audio decode requires a local video/audio file (Step 1).');
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    let buf;
    try { buf = await ctx.decodeAudioData(await ST.file.arrayBuffer()); } finally { try { await ctx.close(); } catch {} }
    if (!hasClips() || (ST.clips.length === 1 && ST.clips[0].a === 0 && Math.abs(ST.clips[0].b - ST.srcDur) < 0.05)) return buf;
    const sr = buf.sampleRate, chN = buf.numberOfChannels;
    const parts = ST.clips.map(c => [Math.max(0, Math.round(c.a * sr)), Math.min(buf.length, Math.round(c.b * sr))]);
    const total = parts.reduce((n, [a, b]) => n + Math.max(0, b - a), 0);
    if (!total) return buf;
    const out = new AudioBuffer({ length: total, numberOfChannels: chN, sampleRate: sr });
    for (let c = 0; c < chN; c++) {
      const src = buf.getChannelData(c), dst = out.getChannelData(c);
      let off = 0;
      parts.forEach(([a, b]) => { if (b > a) { dst.set(src.subarray(a, b), off); off += b - a; } });
    }
    return out;
  }

  function speechEnv(buf) {
    const step = 0.1, win = Math.max(1, Math.floor(buf.sampleRate * step)), frames = Math.ceil(buf.length / win);
    const rms = new Float32Array(frames), ch = buf.getChannelData(0);
    for (let f = 0; f < frames; f++) {
      const a = f * win, b = Math.min(buf.length, a + win);
      let s = 0; for (let i = a; i < b; i++) s += ch[i] * ch[i];
      rms[f] = Math.sqrt(s / Math.max(1, b - a));
    }
    const sorted = Float32Array.from(rms).sort();
    const thresh = Math.max(0.012, (sorted[Math.floor(sorted.length * 0.2)] || 0.003) * 2.5);
    const mask = new Uint8Array(frames);
    let sp = 0;
    for (let f = 0; f < frames; f++) if (rms[f] >= thresh) { mask[f] = 1; sp++; }
    return { duration: buf.duration, step, mask, speechSec: sp * step };
  }

  function txPool() {
    const pool = [], pref = App.txEngine || 'auto';
    const add = (lsKey, p) => lsGet(lsKey).split(/[\n,]+/).map(s => s.trim()).filter(Boolean).forEach(k => pool.push({ provider: p, key: k }));
    if (pref === 'auto' || pref === 'groq') add('neoyangon_groq_keys', 'groq');
    if (pref === 'auto' || pref === 'assemblyai') add('neoyangon_assembly_keys', 'assemblyai');
    if (pref === 'auto' || pref === 'gladia') add('neoyangon_gladia_keys', 'gladia');
    return pool;
  }

  async function txChunk(wav, offset, lang, cred, timeoutSec) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), timeoutSec * 1000);
    try {
      if (cred.provider === 'groq') {
        const fd = new FormData();
        fd.append('file', wav, 'chunk.wav'); fd.append('model', 'whisper-large-v3-turbo');
        fd.append('response_format', 'verbose_json'); fd.append('timestamp_granularities[]', 'segment');
        if (lang !== 'auto') fd.append('language', lang);
        const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + cred.key }, body: fd, signal: ctl.signal });
        if (!r.ok) throw new Error(`Groq ${r.status}`);
        const d = await r.json();
        return (d.segments || []).map(s => ({ start: offset + (s.start || 0), end: offset + (s.end || 0), text: (s.text || '').trim() })).filter(s => s.text);
      }
      if (cred.provider === 'assemblyai') {
        const up = await fetch('https://api.assemblyai.com/v2/upload', { method: 'POST', headers: { Authorization: cred.key }, body: wav, signal: ctl.signal });
        if (!up.ok) throw new Error(`AssemblyAI Up ${up.status}`);
        const { upload_url } = await up.json();
        const body = { audio_url: upload_url, speech_models: ['universal-2'] };
        if (lang !== 'auto') body.language_code = lang; else body.language_detection = true;
        const tx = await fetch('https://api.assemblyai.com/v2/transcript', { method: 'POST', headers: { Authorization: cred.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
        if (!tx.ok) throw new Error(`AssemblyAI Tx ${tx.status}`);
        const { id } = await tx.json();
        for (let i = 0; i < 45; i++) {
          await sleep(2500);
          const p = await (await fetch(`https://api.assemblyai.com/v2/transcript/${id}`, { headers: { Authorization: cred.key }, signal: ctl.signal })).json();
          if (p.status === 'completed') {
            const sr = await fetch(`https://api.assemblyai.com/v2/transcript/${id}/srt`, { headers: { Authorization: cred.key }, signal: ctl.signal });
            return parseSrt(await sr.text()).map(c => { const t = cueTimes(c); return { start: offset + t.start, end: offset + t.end, text: c.textLines.join(' ') }; });
          }
          if (p.status === 'error') throw new Error(p.error || 'AssemblyAI failed');
        }
        throw new Error('AssemblyAI timeout');
      }
      if (cred.provider === 'gladia') {
        const fd = new FormData(); fd.append('audio', wav, 'chunk.wav');
        const up = await fetch('https://api.gladia.io/v2/upload', { method: 'POST', headers: { 'x-gladia-key': cred.key }, body: fd, signal: ctl.signal });
        if (!up.ok) throw new Error(`Gladia Up ${up.status}`);
        const { audio_url } = await up.json();
        const body = { audio_url, subtitles: true, subtitles_config: { formats: ['srt'] }, language_config: lang !== 'auto' ? { languages: [lang] } : { detect_language: true } };
        const init = await fetch('https://api.gladia.io/v2/pre-recorded', { method: 'POST', headers: { 'x-gladia-key': cred.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
        if (!init.ok) throw new Error(`Gladia Init ${init.status}`);
        const { result_url } = await init.json();
        for (let i = 0; i < 45; i++) {
          await sleep(2500);
          const p = await (await fetch(result_url, { headers: { 'x-gladia-key': cred.key }, signal: ctl.signal })).json();
          if (p.status === 'done') {
            const srt = p?.result?.transcription?.subtitles?.find(x => x.format === 'srt')?.subtitles || '';
            return parseSrt(srt).map(c => { const t = cueTimes(c); return { start: offset + t.start, end: offset + t.end, text: c.textLines.join(' ') }; });
          }
          if (p.status === 'error') throw new Error('Gladia failed');
        }
        throw new Error('Gladia timeout');
      }
      throw new Error('Unsupported provider');
    } finally { clearTimeout(tm); }
  }

  function renderSegLists() {
    const q2 = ($('seg2Search').value || '').trim().toLowerCase();
    const list2 = $('segs2List');
    let s2Count = 0;
    list2.innerHTML = ST.subs.map((s, i) => {
      const txt = (s.textLines || []).join(' ');
      if (q2 && !txt.toLowerCase().includes(q2)) return '';
      s2Count++;
      const t = cueTimes(s);
      return `<div class="seg-item">
        <div class="seg-head">
          <span>#${i + 1} &bull; ${t ? fmtSrtT(t.start) + ' → ' + fmtSrtT(t.end) : esc(s.timeLine)}</span>
          <button type="button" class="btn btn-soft btn-sm" onclick="window._rsPlayOrg(${i})"><i class="fa-solid fa-play"></i> Seek</button>
        </div>
        <textarea class="in" rows="2" onchange="window._rsEditSrc(${i}, this.value)">${esc(txt)}</textarea>
      </div>`;
    }).join('') || '<p style="color:var(--mute);font-size:13px;">No segments yet. Click "စာထုတ်မည်" or import an .SRT file.</p>';
    $('seg2Stat').textContent = `Segments: ${ST.subs.length}` + (q2 ? ` (Showing ${s2Count})` : '');
    $('srtRawBox').value = buildSrt(ST.subs, false);

    // Step 3 list
    const q3 = ($('seg3Search').value || '').trim().toLowerCase();
    const fChip = document.querySelector('[data-f3].on');
    const f3 = fChip ? fChip.dataset.f3 : 'all';
    const CAST_OPTS = [['', 'ပင်မအသံ'], ['nm', 'Narrator ♂'], ['nf', 'Narrator ♀'], ['am', 'Adult ♂'], ['af', 'Adult ♀'], ['km', 'Child ♂'], ['kf', 'Child ♀'], ['cm', 'Char ♂'], ['cf', 'Char ♀']];
    let trN = 0, unN = 0, sh3 = 0;
    const rCnt = { n: 0, m: 0, f: 0 };
    $('segs3List').innerHTML = ST.subs.map((s, i) => {
      const src = (s.textLines || []).join(' '), tr = s.translatedText || '';
      if (tr.trim()) trN++; else unN++;
      const role = s.role || 'n'; rCnt[role] = (rCnt[role] || 0) + 1;
      let ok = f3 === 'all' ? true : f3 === 'un' ? !tr.trim() : role === f3;
      if (q3 && !(src + ' ' + tr).toLowerCase().includes(q3)) ok = false;
      if (!ok) return '';
      sh3++;
      const t = cueTimes(s);
      return `<div class="seg-item">
        <div class="seg-head">
          <span>#${i + 1} &bull; ${t ? fmtT(t.start) : ''}</span>
          <button type="button" class="btn btn-soft btn-sm" onclick="window._rsPlayOrg(${i})"><i class="fa-solid fa-play"></i> org</button>
        </div>
        <div style="font-size:12.5px;color:#cbd5e1;">${esc(src)}</div>
        <textarea class="in" rows="2" placeholder="မြန်မာဘာသာပြန်..." oninput="window._rsEditTr(${i}, this.value)">${esc(tr)}</textarea>
        <div class="row" style="justify-content:space-between;margin:0;">
          <div class="role-row">
            <span class="role-pill ${role === 'n' ? 'on' : ''}" onclick="window._rsSetRole(${i},'n')">Narrator</span>
            <span class="role-pill ${role === 'm' ? 'on' : ''}" onclick="window._rsSetRole(${i},'m')">♂ ယောက်ျား</span>
            <span class="role-pill ${role === 'f' ? 'on' : ''}" onclick="window._rsSetRole(${i},'f')">♀ မိန်းမ</span>
          </div>
          <select class="in" style="width:auto;padding:5px 10px;font-size:12px;" onchange="window._rsSetCast(${i}, this.value)">
            ${CAST_OPTS.map(([k, l]) => `<option value="${k}" ${(s.cast || '') === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
      </div>`;
    }).join('') || '<p style="color:var(--mute);font-size:13px;">No matching segments.</p>';

    $('seg3Stat').textContent = `Total: ${ST.subs.length} · Translated: ${trN} · Remaining: ${unN}` + (q3 || f3 !== 'all' ? ` · Showing: ${sh3}` : '');
    $('roleSummary').textContent = `Narrator ${rCnt.n} · ♂ ${rCnt.m} · ♀ ${rCnt.f}`;
    refreshPartSelect();
  }

  window._rsEditSrc = (i, val) => { if (ST.subs[i]) ST.subs[i].textLines = val.split('\n'); };
  window._rsEditTr = (i, val) => { if (ST.subs[i]) ST.subs[i].translatedText = val; };
  window._rsSetRole = (i, r) => { if (ST.subs[i]) { ST.subs[i].role = r; renderSegLists(); } };
  window._rsSetCast = (i, c) => { if (ST.subs[i]) { ST.subs[i].cast = c; } };

  let orgAudioV = null, orgTimer = 0;
  window._rsPlayOrg = i => {
    const s = ST.subs[i], t = cueTimes(s);
    if (!t || !ST.url) return UI.toast('Import video in Step 1 first');
    clearInterval(orgTimer);
    if (!orgAudioV) { orgAudioV = document.createElement('video'); orgAudioV.playsInline = true; }
    if (orgAudioV.src !== ST.url) orgAudioV.src = ST.url;
    orgAudioV.currentTime = e2s(Math.max(0, t.start - 0.1));
    orgAudioV.play().catch(() => {});
    orgTimer = setInterval(() => {
      if (s2e(orgAudioV.currentTime) >= t.end + 0.15 || orgAudioV.paused) { orgAudioV.pause(); clearInterval(orgTimer); }
    }, 60);
  };

  function initStep2() {
    $('srtImportFile').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      ST.subs = parseSrt(await f.text());
      renderSegLists();
      UI.markStep(2, `${ST.subs.length} segments`, '00:01');
      UI.log(`✓ Imported ${ST.subs.length} cues from ${f.name}`);
    });
    $('srtRawBox').addEventListener('input', e => { ST.subs = parseSrt(e.target.value); });
    $('seg2Search').addEventListener('input', renderSegLists);
    $('btnTxDl').addEventListener('click', () => { if (ST.subs.length) saveBlob(new Blob([buildSrt(ST.subs)], { type: 'text/plain;charset=utf-8' }), 'transcript.srt'); });
    $('btnTxCopy').addEventListener('click', () => copyTxt(buildSrt(ST.subs), 'SRT'));
    $('btnTxStop').addEventListener('click', () => { ST.txAbort = true; });

    $('btnTranscribe').addEventListener('click', async () => {
      const pool = txPool(), t0 = Date.now();
      if (!pool.length || !ST.file) {
        // Sample fallback when testing without API keys / video file
        ST.subs = parseSrt(`1\n00:00:01,000 --> 00:00:04,500\nIn a world controlled by machines, one hero discovers the hidden truth.\n\n2\n00:00:05,000 --> 00:00:09,200\nHe only has twenty-four hours to save everyone before the signal shuts down.\n\n3\n00:00:09,800 --> 00:00:13,400\nIf we miss that window, the entire city goes dark forever.`);
        renderSegLists();
        UI.markStep(2, `${ST.subs.length} segments (Demo)`, '00:01');
        UI.log('ℹ [Demo SRT] Add Groq/AssemblyAI/Gladia key in API Settings + Video in Step 1 for live transcription.');
        return;
      }

      ST.txAbort = false; $('btnTranscribe').disabled = true; $('btnTxStop').hidden = false;
      try {
        UI.prog('Step 2 · Decoding Audio', null, ST.file.name);
        const buf = await decodeEditedAudio();
        ST.dur = buf.duration;
        const env = speechEnv(buf);
        const chunkSec = Math.max(15, parseInt($('txChunk').value, 10) || 60);
        const workers = Math.max(1, parseInt($('txWorkers').value, 10) || 3);
        const timeoutSec = Math.max(15, parseInt($('txTimeout').value, 10) || 120);
        const retries = Math.max(0, parseInt($('txRetries').value, 10) || 2);
        const lang = $('txLang').value;

        const chunks = [];
        for (let t = 0; t < buf.duration; t += chunkSec) chunks.push({ a: t, b: Math.min(buf.duration, t + chunkSec) });
        const results = new Array(chunks.length).fill([]);
        let cursor = 0, done = 0, rr = 0;

        async function worker() {
          while (!ST.txAbort) {
            const idx = cursor++; if (idx >= chunks.length) return;
            const c = chunks[idx], wav = sliceTo16kWav(buf, c.a, c.b);
            for (let a = 0; a <= retries && !ST.txAbort; a++) {
              const cred = pool[(rr++) % pool.length];
              try { results[idx] = await txChunk(wav, c.a, lang, cred, timeoutSec); break; }
              catch (err) { UI.log(`⚠ Chunk ${idx + 1} (${cred.provider}): ${err.message}`); await sleep(backoff(a)); }
            }
            done++;
            UI.prog('Step 2 · Transcribing', done / chunks.length, `${done} / ${chunks.length} chunks`);
          }
        }

        await Promise.all(Array.from({ length: Math.min(workers, chunks.length) }, worker));
        const all = results.flat().sort((x, y) => x.start - y.start);
        ST.subs = all.map((s, i) => ({ originalIndex: String(i + 1), timeLine: `${fmtSrtT(s.start)} --> ${fmtSrtT(s.end)}`, textLines: [s.text] }));
        ST.ctx = { buf, env };
        renderSegLists();
        const sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
        UI.markStep(2, `${ST.subs.length} segments`, fmtT(sec));
        UI.prog('Step 2 · Complete', 1, `${ST.subs.length} segments`);
        addAct(`Transcribed ${ST.subs.length} segments`);
      } catch (err) {
        UI.log('✗ Transcribe Error: ' + err.message);
      } finally {
        $('btnTranscribe').disabled = false; $('btnTxStop').hidden = true;
      }
    });

    $('btnTxCheck').addEventListener('click', () => {
      if (!ST.subs.length || !ST.ctx?.env) return UI.toast('Run live transcription first');
      const env = ST.ctx.env, cov = new Uint8Array(env.mask.length);
      ST.subs.forEach(s => { const t = cueTimes(s); if (!t) return; for (let i = Math.floor(t.start / env.step); i <= Math.min(cov.length - 1, Math.ceil(t.end / env.step)); i++) cov[i] = 1; });
      let hit = 0; for (let i = 0; i < cov.length; i++) if (env.mask[i] && cov[i]) hit++;
      const pct = env.speechSec > 0 ? Math.min(100, (hit * env.step / env.speechSec) * 100).toFixed(1) : '100.0';
      $('txReport').hidden = false;
      $('txReport').innerHTML = `<b>Coverage: ${pct}%</b> (${ST.subs.length} cues across ${Math.round(env.speechSec)}s detected speech)`;
    });

    $('btnTxRetry').addEventListener('click', () => $('btnTranscribe').click());
  }

  // ---------------- Step 3: Gemini 15-Prompt Translation, Roles & 8-Cast ----------------
  const STYLE_DESC = {
    translate: 'Translate faithfully into natural spoken {lang}, keeping original meaning and tone.',
    retell: 'Retell as an engaging third-person movie recap narrator in natural spoken {lang}.',
    short: 'Retell in short, punchy movie-recap wording shorter than the source line.',
    dialogue: 'Write natural spoken character dialogue with fitting pronouns/emotion, or third-person narration.',
    casual: 'Retell in relaxed, friendly everyday spoken {lang}.',
    detailed: 'Retell with clear rich detail so listeners fully understand who does what and why.',
    fast: 'Fast-paced, high-energy action narration, cutting filler.',
    cinematic: 'Cinematic film-trailer narrator rhythm, vivid and atmospheric.',
    emotional: 'Heartfelt emotional narration matching the mood of each scene.',
    dramatic: 'Dramatic, suspenseful movie-recap style highlighting tension and twists.',
    comedy: 'Light, witty, playful humorous movie-recap narration.',
    literal: 'Literal yet natural spoken {lang} keeping every fact, name and order.',
    explainer: 'Clear explainer narration simplifying complex plot details.',
    hybrid: 'Consistent narrator voice shifting smoothly between tense, emotional, or light moments.'
  };

  function geminiKeys() {
    return lsGet('neoyangon_gemini_keys').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
  }

  function buildPrompt(lines, style, lang) {
    const instr = style === 'custom'
      ? ($('tlCustomPrompt').value.trim() || STYLE_DESC.translate)
      : (STYLE_DESC[style] || STYLE_DESC.translate).replace(/\{lang\}/g, lang);
    return `${instr}\nInput has ${lines.length} numbered lines. Return ONLY a JSON array of ${lines.length} objects: [{"id":1,"text":"..."}]. No markdown.\n\n` +
      lines.map((l, i) => `${i + 1}. ${l}`).join('\n');
  }

  function partBounds() {
    const n = ST.subs.length, ch = parseInt($('tlChunk').value, 10) || (n <= 300 ? Math.max(1, n) : Math.ceil(n / Math.ceil(n / 300)));
    const k = parseInt($('tlPart').value, 10) || 0;
    return [Math.min(k * ch, n), Math.min((k + 1) * ch, n)];
  }

  function refreshPartSelect() {
    const sel = $('tlPart'), n = ST.subs.length;
    const ch = parseInt($('tlChunk').value, 10) || (n <= 300 ? Math.max(1, n) : Math.ceil(n / Math.ceil(n / 300)));
    const parts = Math.max(1, Math.ceil(n / Math.max(1, ch)));
    const keep = +sel.value || 0;
    sel.innerHTML = '';
    for (let k = 0; k < parts; k++) {
      const o = document.createElement('option');
      o.value = k; o.textContent = `Part ${k + 1}/${parts} (#${k * ch + 1}-${Math.min((k + 1) * ch, n)})`;
      sel.appendChild(o);
    }
    sel.value = Math.min(keep, parts - 1);
  }

  function parseJsonList(raw) {
    let t = String(raw || '').replace(/^\uFEFF/, '').trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
    const s = t.indexOf('['), e = t.lastIndexOf(']');
    if (s >= 0 && e > s) return JSON.parse(t.slice(s, e + 1));
    throw new Error('Could not find JSON array in response');
  }

  let _gIdx = 0;
  async function callGeminiJson(prompt, timeoutSec = 60) {
    const keys = geminiKeys(), model = $('tlModel').value || 'gemini-3.8-flash';
    if (!keys.length) throw new Error('Gemini API key missing (open API Settings)');
    let lastErr = null;
    for (let a = 0; a < 3; a++) {
      const key = keys[_gIdx % keys.length];
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), timeoutSec * 1000);
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          signal: ctl.signal,
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.35 } })
        });
        clearTimeout(tm);
        if (!r.ok) { _gIdx++; throw new Error(`HTTP ${r.status}`); }
        const data = await r.json(), txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return parseJsonList(txt);
      } catch (err) { clearTimeout(tm); lastErr = err; _gIdx++; await sleep(backoff(a)); }
    }
    throw lastErr || new Error('Gemini failed');
  }

  function initStep3() {
    $('seg3Search').addEventListener('input', renderSegLists);
    document.querySelectorAll('[data-f3]').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-f3]').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      renderSegLists();
    }));

    $('btnTlStop').addEventListener('click', () => { ST.tlAbort = true; });
    $('btnCopyPrompt').addEventListener('click', () => {
      if (!ST.subs.length) return UI.toast('No transcript yet');
      const [a, b] = partBounds(), lines = ST.subs.slice(a, b).map(s => (s.textLines || []).join(' '));
      copyTxt(buildPrompt(lines, App.promptStyle, $('tlTarget').value), 'Prompt + Lines');
    });

    $('btnImportJson').addEventListener('click', () => {
      try {
        const arr = parseJsonList($('tlPasteJson').value), [a, b] = partBounds();
        arr.forEach((x, i) => {
          const idx = x && x.id ? Number(x.id) - 1 : i;
          if (a + idx >= a && a + idx < b && ST.subs[a + idx]) {
            ST.subs[a + idx].translatedText = typeof x === 'string' ? x : String(x.text || x.translation || '');
          }
        });
        $('tlPasteJson').value = '';
        renderSegLists();
        UI.markStep(3, $('tlTarget').value, '00:01');
        UI.toast('JSON imported!');
      } catch (err) { UI.toast('Invalid JSON: ' + err.message); }
    });

    async function runTranslate(onlyMissing = false) {
      if (!ST.subs.length) return UI.toast('Transcribe in Step 2 first');
      const t0 = Date.now(), keys = geminiKeys();
      if (!keys.length) {
        const demo = ['စက်ရုပ်များ ထိန်းချုပ်ထားသော ကမ္ဘာတွင် သူရဲကောင်းတစ်ဦးသည် ဖုံးကွယ်ထားသော အမှန်တရားကို ရှာတွေ့ခဲ့သည်။', 'Signal မပိတ်ခင် လူတိုင်းကို ကယ်တင်ရန် သူ့တွင် ၂၄ နာရီသာ ရှိတော့သည်။', 'အချိန်မီ မကယ်နိုင်ပါက တစ်မြို့လုံး ထာဝရ အမှောင်ကျသွားလိမ့်မည်။'];
        ST.subs.forEach((s, i) => { if (!onlyMissing || !(s.translatedText || '').trim()) s.translatedText = demo[i % demo.length]; });
        renderSegLists();
        UI.markStep(3, 'Demo Burmese', '00:01');
        UI.log('ℹ [Demo Translation] Add Gemini key in API Settings for live translation.');
        return;
      }

      ST.tlAbort = false; $('btnTranslate').disabled = true; $('btnTlStop').hidden = false;
      try {
        const idxs = ST.subs.map((s, i) => (!onlyMissing || !(s.translatedText || '').trim()) ? i : -1).filter(i => i >= 0);
        const ch = parseInt($('tlChunk').value, 10) || 40;
        const workers = Math.max(1, parseInt($('tlWorkers').value, 10) || 3);
        const to = Math.max(10, parseInt($('tlTimeout').value, 10) || 60);
        const batches = [];
        for (let i = 0; i < idxs.length; i += ch) batches.push(idxs.slice(i, i + ch));

        let cursor = 0, done = 0;
        async function worker() {
          while (!ST.tlAbort) {
            const bIdx = cursor++; if (bIdx >= batches.length) return;
            const b = batches[bIdx], lines = b.map(i => (ST.subs[i].textLines || []).join(' '));
            try {
              const arr = await callGeminiJson(buildPrompt(lines, App.promptStyle, $('tlTarget').value), to);
              arr.forEach((x, k) => {
                const pos = x && x.id ? Number(x.id) - 1 : k;
                if (pos >= 0 && pos < b.length) ST.subs[b[pos]].translatedText = typeof x === 'string' ? x : String(x.text || '');
              });
            } catch (err) { UI.log(`⚠ Translate batch ${bIdx + 1}: ${err.message}`); }
            done++;
            UI.prog('Step 3 · Translating', done / batches.length, `${done} / ${batches.length} batches`);
          }
        }
        await Promise.all(Array.from({ length: Math.min(workers, batches.length) }, worker));
        renderSegLists();
        UI.markStep(3, $('tlTarget').value, fmtT(Math.max(1, Math.round((Date.now() - t0) / 1000))));
        UI.prog('Step 3 · Complete', 1, `${ST.subs.length} lines`);
        addAct(`Translated ${ST.subs.length} lines (${App.promptStyle})`);
      } finally { $('btnTranslate').disabled = false; $('btnTlStop').hidden = true; }
    }

    $('btnTranslate').addEventListener('click', () => runTranslate(false));
    $('btnTlRetry').addEventListener('click', () => runTranslate(true));
    $('btnTlStrip').addEventListener('click', () => {
      ST.subs.forEach(s => { if (s.translatedText) s.translatedText = s.translatedText.replace(/[။၊!?]/g, ' ').replace(/\s+/g, ' ').trim(); });
      renderSegLists(); UI.toast('Punctuation stripped');
    });
    $('btnTlSpeed').addEventListener('click', () => {
      let fixed = 0;
      ST.subs.forEach(s => {
        const t = cueTimes(s); if (!t || !s.translatedText) return;
        const cps = countReadable(s.translatedText) / Math.max(0.5, t.end - t.start);
        if (cps > 18) fixed++;
      });
      UI.toast(fixed ? `${fixed} fast lines detected — shorten text or enable Keep Length WSOLA` : 'All reading speeds look good!');
    });
    $('btnTlDl').addEventListener('click', () => saveBlob(new Blob([buildSrt(ST.subs, true)], { type: 'text/plain;charset=utf-8' }), 'translated.my.srt'));
    $('btnTlCopy').addEventListener('click', () => copyTxt(buildSrt(ST.subs, true), 'Translated SRT'));

    $('btnRoleAi').addEventListener('click', async () => {
      if (!ST.subs.length) return;
      try {
        const lines = ST.subs.map((s, i) => `${i + 1}. ${(s.textLines || []).join(' ')} || ${s.translatedText || ''}`).join('\n');
        const arr = await callGeminiJson(`Label each movie recap line as "N" (Narrator), "M" (Male dialogue), or "F" (Female dialogue). Return ONLY JSON array of strings length ${ST.subs.length}.\n\n${lines}`);
        arr.forEach((r, i) => { if (ST.subs[i]) ST.subs[i].role = /^m/i.test(r) ? 'm' : /^f/i.test(r) ? 'f' : 'n'; });
        renderSegLists(); UI.toast('AI Role Split complete!');
      } catch (e) { UI.toast(e.message); }
    });
    $('btnRoleCopy').addEventListener('click', () => copyTxt(ST.subs.map((s, i) => `${i + 1}. ${(s.textLines || []).join(' ')}`).join('\n'), 'Lines'));
    $('btnRoleClear').addEventListener('click', () => { ST.subs.forEach(s => { s.role = 'n'; }); renderSegLists(); });

    $('btnCastAi').addEventListener('click', async () => {
      if (!ST.subs.length) return;
      try {
        const lines = ST.subs.map((s, i) => `${i + 1}. ${(s.textLines || []).join(' ')} || ${s.translatedText || ''}`).join('\n');
        const arr = await callGeminiJson(`Label each line with one code: "NM","NF","AM","AF","KM","KF","CM","CF". Return ONLY JSON array of ${ST.subs.length} strings.\n\n${lines}`);
        arr.forEach((c, i) => { if (ST.subs[i]) ST.subs[i].cast = String(c).toLowerCase().slice(0, 2); });
        renderSegLists(); UI.toast('AI 8-Cast Split complete!');
      } catch (e) { UI.toast(e.message); }
    });
    $('btnCastCopy').addEventListener('click', () => copyTxt(ST.subs.map((s, i) => `${i + 1}. ${(s.textLines || []).join(' ')}`).join('\n'), 'Lines'));
    $('btnCastClear').addEventListener('click', () => { ST.subs.forEach(s => { delete s.cast; }); renderSegLists(); });
  }

  // ---------------- Step 4: Voice Over, WSOLA & Audio Mixer ----------------
  function wsolaStretch(x, sr, rate) {
    if (!(rate > 1.01)) return x;
    const outLen = Math.max(1, Math.floor(x.length / rate)), N = Math.round(sr * 0.03) & ~1, H = N >> 1, seek = Math.round(sr * 0.01);
    if (x.length < N * 3) return x.slice(0, outLen);
    const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    const out = new Float32Array(outLen + N), norm = new Float32Array(outLen + N); let prev = 0;
    for (let k = 0; k * H < outLen; k++) {
      let pos = 0;
      if (k) {
        const ideal = Math.round(k * H * rate), ref = prev + H; let best = -1e9; pos = ideal;
        for (let d = -seek; d <= seek; d += 2) {
          const p = ideal + d; if (p < 0 || p + H > x.length) continue;
          let xy = 0, yy = 1e-9; for (let i = 0; i < H; i += 4) { const a = x[ref + i] || 0, b = x[p + i]; xy += a * b; yy += b * b; }
          const sc = xy / Math.sqrt(yy); if (sc > best) { best = sc; pos = p; }
        }
      }
      const at = k * H;
      for (let i = 0; i < N && pos + i < x.length; i++) { out[at + i] += x[pos + i] * win[i]; norm[at + i] += win[i]; }
      prev = pos;
    }
    for (let i = 0; i < outLen; i++) if (norm[i] > 1e-3) out[i] /= norm[i];
    return out.slice(0, outLen);
  }

  async function synthTtsClip(text, voiceId, speed, pitch) {
    const edgeUrl = lsGet('neoyangon_edge_tts_url').trim();
    if (voiceId.startsWith('edge:') && edgeUrl) {
      const ratePct = clamp(Math.round((speed - 1) * 100), -50, 100);
      const r = await fetch(edgeUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: voiceId.slice(5), rate: `${ratePct >= 0 ? '+' : ''}${ratePct}%`, pitch: `${pitch >= 0 ? '+' : ''}${pitch}Hz` })
      });
      if (!r.ok) throw new Error(`Edge Worker ${r.status}`);
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      try { const b = await ctx.decodeAudioData(await r.arrayBuffer()); return { f: b.getChannelData(0), sr: b.sampleRate, rateApplied: true }; }
      finally { try { await ctx.close(); } catch {} }
    }

    const keys = geminiKeys();
    if (!voiceId.startsWith('edge:') && voiceId !== 'system' && keys.length) {
      const key = keys[(_gIdx++) % keys.length];
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceId } } } }
        })
      });
      if (!r.ok) throw new Error(`Gemini TTS ${r.status}`);
      const d = await r.json(), b64 = d?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!b64) throw new Error('Empty Gemini TTS audio');
      const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const i16 = new Int16Array(raw.buffer, 0, raw.byteLength >> 1), f = new Float32Array(i16.length);
      for (let i = 0; i < i16.length; i++) f[i] = i16[i] / 32768;
      return { f, sr: 24000, rateApplied: false };
    }

    // Fallback synthesized tone/timing envelope when running offline without Edge/Gemini TTS keys
    const sr = 24000, dur = clamp(countReadable(text) / 11 / speed, 0.7, 12), f = new Float32Array(Math.floor(sr * dur));
    for (let i = 0; i < f.length; i++) f[i] = Math.sin(2 * Math.PI * 190 * i / sr) * 0.03 * Math.sin(Math.PI * i / f.length);
    return { f, sr, rateApplied: true };
  }

  function initStep4() {
    let lastWav = null;
    $('btnVoStop').addEventListener('click', () => { ST.voAbort = true; });
    $('btnVoDlWav').addEventListener('click', () => { if (lastWav) saveBlob(lastWav, 'voiceover.wav'); });

    $('btnVoice').addEventListener('click', async () => {
      const lines = ST.subs.filter(s => (s.translatedText || (s.textLines || []).join('')).trim());
      if (!lines.length) return UI.toast('No script in Step 2/3');
      ST.voAbort = false; $('btnVoice').disabled = true; $('btnVoStop').hidden = false;
      const t0 = Date.now(), voice = $('voVoice').value, speed = +$('voSpeed').value || 1, pitch = +$('voPitch').value || 0;
      const pause = +$('voPause').value || 0.18, keep = $('keepLenOn').checked, maxK = +$('keepMaxSpd').value || 1.5;

      try {
        const clips = new Array(lines.length).fill(null);
        const workers = Math.max(1, parseInt($('voWorkers').value, 10) || 3);
        let cursor = 0, done = 0;
        async function worker() {
          while (!ST.voAbort) {
            const i = cursor++; if (i >= lines.length) return;
            const txt = (lines[i].translatedText || lines[i].textLines.join(' ')).trim();
            try { clips[i] = await synthTtsClip(txt, voice, speed, pitch); }
            catch (e) { UI.log(`⚠ Line ${i + 1} TTS: ${e.message}`); }
            done++;
            UI.prog('Step 4 · Generating Voice', done / lines.length, `${done} / ${lines.length}`);
          }
        }
        await Promise.all(Array.from({ length: Math.min(workers, lines.length) }, worker));

        // Assemble timeline
        const SR = 24000, cues = [], plan = [], place = [];
        const D = edDur() || ST.dur || lines.length * 4;
        if (keep && D > 0) {
          let cur = 0;
          lines.forEach((s, i) => {
            const c = clips[i]; if (!c) return;
            const tm = cueTimes(s), want = tm ? tm.start : cur, rawLen = c.f.length / c.sr / (c.rateApplied ? 1 : speed);
            const start = Math.max(want, cur), avail = (i + 1 < lines.length && cueTimes(lines[i + 1]) ? cueTimes(lines[i + 1]).start - 0.05 : D) - start;
            const stretch = rawLen > avail ? clamp(rawLen / Math.max(avail, 0.2), 1, maxK) : 1;
            const f = stretch > 1.01 ? wsolaStretch(c.f, c.sr, stretch) : c.f;
            const dur = f.length / c.sr / (c.rateApplied ? 1 : speed);
            place.push({ f, sr: c.sr, start, rate: c.rateApplied ? 1 : speed });
            cues.push({ a: start, b: start + dur, text: (s.translatedText || s.textLines.join(' ')).trim() });
            cur = start + dur + 0.05;
          });
          plan.push({ o: 0, len: D, va: 0, vb: D });
          ST.keep = true;
        } else {
          let cur = 0;
          lines.forEach((s, i) => {
            const c = clips[i]; if (!c) return;
            const tm = cueTimes(s), dur = c.f.length / c.sr / (c.rateApplied ? 1 : speed);
            place.push({ f: c.f, sr: c.sr, start: cur, rate: c.rateApplied ? 1 : speed });
            cues.push({ a: cur, b: cur + dur, text: (s.translatedText || s.textLines.join(' ')).trim() });
            plan.push({ o: cur, len: dur, va: tm ? tm.start : cur, vb: tm ? tm.end : cur + dur });
            cur += dur + pause;
          });
          ST.keep = false;
        }

        const totalSec = Math.max(1, keep ? D : (cues[cues.length - 1]?.b || 1) + 0.5);
        const oc = new OfflineAudioContext(1, Math.ceil(totalSec * SR), SR);
        place.forEach(p => {
          const b = oc.createBuffer(1, p.f.length, p.sr); b.copyToChannel(p.f, 0);
          const src = oc.createBufferSource(); src.buffer = b; src.playbackRate.value = p.rate;
          src.connect(oc.destination); src.start(p.start);
        });
        ST.mixed = await oc.startRendering();
        ST.cues = cues; ST.plan = plan;
        const ch = ST.mixed.getChannelData(0), pcm = new Int16Array(ch.length);
        for (let k = 0; k < ch.length; k++) { const v = clamp(ch[k], -1, 1); pcm[k] = v < 0 ? v * 32768 : v * 32767; }
        lastWav = createWavBlob(pcm.buffer, SR, 1);
        if (ST.voUrl) URL.revokeObjectURL(ST.voUrl);
        ST.voUrl = URL.createObjectURL(lastWav);
        $('voAudio').src = ST.voUrl; $('voPlayerBox').hidden = false; $('btnVoDlWav').hidden = false;
        $('voDoneText').textContent = `✓ Generated ${cues.length} lines · ${fmtT(ST.mixed.duration)}`;
        UI.markStep(4, fmtT(ST.mixed.duration), fmtT(Math.max(1, Math.round((Date.now() - t0) / 1000))));
        UI.prog('Step 4 · Complete', 1, fmtT(ST.mixed.duration));
        renderSrtEditList();
        addAct(`Generated Voice Over (${cues.length} cues)`);
      } catch (err) { UI.log('✗ Voice Error: ' + err.message); }
      finally { $('btnVoice').disabled = false; $('btnVoStop').hidden = true; }
    });
  }

  // ---------------- Step 5: Canvas Preview, SRT Edit & MP4 Render ----------------
  const LOOK_CSS = { none: '', vivid: 'saturate(1.55) contrast(1.1)', warm: 'sepia(0.3) saturate(1.25)', cool: 'sepia(0.22) hue-rotate(165deg)', moody: 'contrast(1.25) brightness(0.84)', bw: 'grayscale(1) contrast(1.05)' };

  function getDims(base) {
    const r = App.renderSettings.ratio;
    const [rw, rh] = r === 'orig' ? [ST.w || 16, ST.h || 9] : r.split(':').map(Number);
    return [(rw >= rh ? base : Math.round(base * rw / rh)) & ~1, (rw >= rh ? Math.round(base * rh / rw) : base) & ~1];
  }

  function wrapMM(g, txt, maxW) {
    const lines = []; let cur = ''; const mk = /[\u102B-\u103E]/;
    for (const ch of String(txt || '')) {
      if (g.measureText(cur + ch).width > maxW && cur && !mk.test(ch)) { lines.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function paintFrame(g, W, H, v, t, subText) {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const look = LOOK_CSS[App.renderSettings.look] || '';
    if (v && v.videoWidth) {
      const vw = v.videoWidth, vh = v.videoHeight, fill = App.renderSettings.fill;
      if (fill === 'blur') {
        const s = Math.max(W / vw, H / vh);
        g.save(); g.filter = (look ? look + ' ' : '') + `blur(${Math.round(W / 32)}px) brightness(0.65)`;
        g.drawImage(v, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s); g.restore();
      }
      const z = $('fuZoom').checked ? 1 + 0.08 * Math.sin(t * 0.8) : 1;
      const s2 = (fill === 'crop' ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh)) * z;
      g.save(); g.filter = look || 'none';
      if ($('fuMirror').checked) { g.translate(W, 0); g.scale(-1, 1); }
      g.drawImage(v, (W - vw * s2) / 2, (H - vh * s2) / 2, vw * s2, vh * s2);
      g.restore();
    } else {
      const gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, '#071330'); gr.addColorStop(1, '#1c0f38');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#00ff88'; g.font = `700 ${Math.round(H * 0.06)}px Padauk,sans-serif`; g.textAlign = 'center';
      g.fillText('🎬 Movie Recap Studio Preview', W / 2, H * 0.48);
    }

    ST.overlays.forEach(ov => {
      if (ov.type === 'blur') {
        g.save(); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(ov.x * W - W * 0.25, ov.y * H - H * 0.05, W * 0.5, H * 0.1); g.restore();
      } else {
        g.save(); g.font = `700 ${Math.round(H * 0.048)}px Padauk,sans-serif`; g.textAlign = 'center';
        g.lineWidth = 4; g.strokeStyle = '#000'; g.fillStyle = '#ffd34d';
        g.strokeText(ov.text, ov.x * W, ov.y * H); g.fillText(ov.text, ov.x * W, ov.y * H); g.restore();
      }
    });

    const wm = $('wmText').value.trim();
    if (wm) {
      g.save(); g.globalAlpha = 0.55; g.font = `700 ${Math.round(H * 0.036)}px Inter,sans-serif`;
      g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(wm, W - 18, 36); g.restore();
    }

    if ($('fuSubBtn').checked && (t % 20) < 5) {
      g.save(); g.fillStyle = '#ff181b'; g.fillRect(24, H - 56, 136, 32);
      g.fillStyle = '#fff'; g.font = '700 14px Inter,sans-serif'; g.textAlign = 'center';
      g.fillText('SUBSCRIBE', 92, H - 35); g.restore();
    }

    if ($('subEnable').value === '1' && subText) {
      const fs = Math.round(H * 0.042 * (+$('subSize').value || 100) / 100), lh = fs * 1.4;
      g.save(); g.font = `700 ${fs}px Padauk,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
      const lines = wrapMM(g, subText, W * 0.88);
      let y = H * (+$('subPosY').value || 90) / 100 - (lines.length - 1) * lh;
      lines.forEach(l => {
        g.lineWidth = Math.max(2, fs * 0.16); g.strokeStyle = '#000'; g.strokeText(l, W / 2, y);
        g.fillStyle = '#fff'; g.fillText(l, W / 2, y); y += lh;
      });
      g.restore();
    }
  }

  function renderSrtEditList() {
    const box = $('srtEditList');
    if (!box) return;
    box.innerHTML = ST.cues.map((c, i) => `
      <div class="seg-item">
        <div class="seg-head"><span>#${i + 1} &bull; ${fmtSrtT(c.a)} → ${fmtSrtT(c.b)}</span></div>
        <input class="in" value="${esc(c.text)}" oninput="window._rsEditCue(${i}, this.value)" />
      </div>
    `).join('') || '<p style="color:var(--mute);font-size:13px;">Run Step 4 Voice Over first to edit timeline cues.</p>';
  }
  window._rsEditCue = (i, v) => { if (ST.cues[i]) { ST.cues[i].text = v; drawPreview(); } };

  let pvVid = null, pvPlaying = false, pvRaf = 0, pvT = 0;
  function drawPreview() {
    const cv = $('renderCanvas'), g = cv.getContext('2d');
    const [W, H] = getDims(640);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const cue = ST.cues.find(c => pvT >= c.a && pvT < c.b) || ST.subs.map(s => { const t = cueTimes(s); return t ? { a: t.start, b: t.end, text: s.translatedText || s.textLines.join(' ') } : null; }).find(c => c && pvT >= c.a && pvT < c.b);
    paintFrame(g, W, H, pvVid, pvT, cue ? cue.text : 'စာတန်းထိုး နမူာ စာသား');
    const tot = Math.max(1, ST.mixed ? ST.mixed.duration : edDur() || 10);
    $('prevSeek').value = Math.round((pvT / tot) * 1000);
    $('prevTime').textContent = `${fmtT(pvT)} / ${fmtT(tot)}`;
  }
  window.drawRenderPreview = drawPreview;

  function initStep5() {
    pvVid = document.createElement('video'); pvVid.muted = true; pvVid.playsInline = true;
    $('btnAddOverlay').addEventListener('click', () => {
      const t = $('ovTextIn').value.trim(); if (!t) return;
      ST.overlays.push({ type: 'text', text: t, x: 0.5, y: 0.14 });
      $('ovTextIn').value = ''; drawPreview();
    });
    $('btnAddBlur').addEventListener('click', () => { ST.overlays.push({ type: 'blur', x: 0.5, y: 0.88 }); drawPreview(); });
    $('prevSeek').addEventListener('input', e => {
      const tot = Math.max(1, ST.mixed ? ST.mixed.duration : edDur() || 10);
      pvT = (+e.target.value / 1000) * tot;
      if (ST.url) { if (pvVid.src !== ST.url) pvVid.src = ST.url; pvVid.currentTime = e2s(pvT); }
      drawPreview();
    });
    $('btnPrevPlay').addEventListener('click', () => {
      pvPlaying = !pvPlaying;
      $('btnPrevPlay').innerHTML = `<i class="fa-solid fa-${pvPlaying ? 'pause' : 'play'}"></i>`;
      if (pvPlaying && ST.url) { if (pvVid.src !== ST.url) pvVid.src = ST.url; pvVid.play().catch(() => {}); }
      else pvVid.pause();
      const loop = () => {
        if (!pvPlaying) return;
        pvT += 1 / 30;
        if (pvT > Math.max(1, ST.mixed ? ST.mixed.duration : edDur() || 10)) pvT = 0;
        drawPreview();
        pvRaf = requestAnimationFrame(loop);
      };
      if (pvPlaying) requestAnimationFrame(loop); else cancelAnimationFrame(pvRaf);
    });
    $('btnFs').addEventListener('click', () => {
      const cv = $('renderCanvas');
      if (document.fullscreenElement) document.exitFullscreen();
      else cv.requestFullscreen?.().catch(() => {});
    });

    async function doRender(fast) {
      if (!ST.url && !ST.mixed) return UI.toast('Import video in Step 1 first');
      const t0 = Date.now(), resMap = { '480': 854, '720': 1280, '1080': 1920 };
      const [W, H] = getDims(resMap[App.renderSettings.size] || 1280);
      const bpp = { small: 0.04, balanced: 0.065, high: 0.11 }[App.renderSettings.quality] || 0.065;
      const BR = Math.round(clamp(W * H * 30 * bpp, 5e5, 14e6));
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
      const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.src = ST.url || '';
      if (ST.url) await new Promise(ok => { v.onloadeddata = ok; v.onerror = ok; });

      const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
      const dest = ac.createMediaStreamDestination();
      const vs = ac.createBufferSource();
      if (ST.mixed) { vs.buffer = ST.mixed; vs.connect(dest); }

      const bgmF = $('bgmFile').files[0];
      let ms = null;
      if (bgmF) {
        ms = ac.createBufferSource(); ms.buffer = await ac.decodeAudioData(await bgmF.arrayBuffer());
        ms.loop = true; const gn = ac.createGain(); gn.gain.value = +$('bgmVol').value || 0.15;
        ms.connect(gn); gn.connect(dest);
      }

      const stream = cv.captureStream(30);
      dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
      const mime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: BR } : { videoBitsPerSecond: BR });
      const parts = []; rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };

      const plan = ST.plan.length ? ST.plan : [{ o: 0, len: edDur() || 5, va: 0, vb: edDur() || 5 }];
      const total = plan[plan.length - 1].o + plan[plan.length - 1].len;
      let stopped = false, pi = -1;
      $('btnRender').disabled = true; $('btnFastRender').disabled = true; $('btnRenderStop').disabled = false;
      $('btnRenderStop').onclick = () => { stopped = true; };

      const done = new Promise(ok => { rec.onstop = ok; });
      rec.start(1000);
      const startAt = ac.currentTime + 0.1;
      if (ST.mixed) vs.start(startAt);
      if (ms) ms.start(startAt);
      if (ST.url) v.play().catch(() => {});

      function tick() {
        const ot = ac.currentTime - startAt;
        if (stopped || ot >= total + 0.1) {
          v.pause(); try { vs.stop(); ms?.stop(); } catch {} rec.stop(); return;
        }
        while (pi + 1 < plan.length && ot >= plan[pi + 1].o) {
          const p = plan[++pi]; v.playbackRate = clamp((p.vb - p.va) / Math.max(p.len, 0.1), 0.5, 3);
        }
        const cue = ST.cues.find(c => ot >= c.a && ot < c.b);
        paintFrame(g, W, H, v, Math.max(0, ot), cue ? cue.text : '');
        UI.prog(fast ? 'Step 5 · Fast Rendering' : 'Step 5 · Rendering', clamp(ot / total, 0, 1), `${fmtT(Math.max(0, ot))} / ${fmtT(total)}`);
        requestAnimationFrame(tick);
      }
      tick();
      await done;
      ac.close();
      $('btnRender').disabled = false; $('btnFastRender').disabled = false; $('btnRenderStop').disabled = true;

      const ext = (rec.mimeType || mime).includes('mp4') ? 'mp4' : 'webm';
      const vblob = new Blob(parts, { type: (rec.mimeType || mime || 'video/webm').split(';')[0] });
      if (ST.outUrl) URL.revokeObjectURL(ST.outUrl);
      ST.outUrl = URL.createObjectURL(vblob);

      const out = $('renderOut'); out.innerHTML = '';
      const vid = document.createElement('video'); vid.controls = true; vid.playsInline = true;
      vid.src = ST.outUrl; vid.style.cssText = 'width:100%;border-radius:14px;background:#000;';
      out.appendChild(vid);
      const bar = document.createElement('div'); bar.className = 'row';
      const dl = document.createElement('button'); dl.className = 'btn btn-green'; dl.textContent = `⬇ Download .${ext}`;
      dl.onclick = () => saveBlob(vblob, `movie-recap.${ext}`);
      bar.appendChild(dl);
      if (ST.cues.length) {
        const ds = document.createElement('button'); ds.className = 'btn btn-soft'; ds.textContent = '⬇ .SRT';
        ds.onclick = () => saveBlob(new Blob([cuesToSrt(ST.cues)], { type: 'text/plain;charset=utf-8' }), 'recap.srt');
        bar.appendChild(ds);
      }
      out.appendChild(bar);
      UI.markStep(5, `${(vblob.size / 1048576).toFixed(1)} MB`, fmtT(Math.max(1, Math.round((Date.now() - t0) / 1000))));
      UI.prog('Step 5 · Render Complete', 1, `${(vblob.size / 1048576).toFixed(1)} MB`);
      addAct(`Rendered ${ext.toUpperCase()} (${(vblob.size / 1048576).toFixed(1)} MB)`);
    }

    $('btnRender').addEventListener('click', () => doRender(false));
    $('btnFastRender').addEventListener('click', () => doRender(true));
  }

  // ---------------- IndexedDB Projects ----------------
  function openDB() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('MovieRecapStudioDB', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }

  async function renderProjectsList() {
    const box = $('projectsList');
    try {
      const db = await openDB();
      const tx = db.transaction('projects', 'readonly'), req = tx.objectStore('projects').getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => b.id - a.id);
        box.innerHTML = list.length ? list.map(p => `
          <div class="seg-item">
            <div class="seg-head">
              <span>🎬 ${esc(p.name)} (${p.subs.length} cues)</span>
              <div class="row" style="margin:0;">
                <button class="btn btn-soft btn-sm" onclick="window._rsLoadProj(${p.id})">Open</button>
                <button class="btn btn-danger btn-sm" onclick="window._rsDelProj(${p.id})">Del</button>
              </div>
            </div>
            <small style="color:var(--mute);">${esc(p.date)}</small>
          </div>
        `).join('') : '<p style="color:var(--mute);font-size:13px;">No saved projects yet.</p>';
      };
    } catch {}
  }

  window._rsLoadProj = async id => {
    const db = await openDB(), req = db.transaction('projects', 'readonly').objectStore('projects').get(id);
    req.onsuccess = () => {
      const p = req.result; if (!p) return;
      ST.subs = p.subs || []; ST.cues = p.cues || [];
      renderSegLists(); renderSrtEditList(); UI.goStep(2); UI.toast('Project loaded: ' + p.name);
    };
  };

  window._rsDelProj = async id => {
    const db = await openDB(), tx = db.transaction('projects', 'readwrite');
    tx.objectStore('projects').delete(id);
    tx.oncomplete = () => renderProjectsList();
  };

  function initProjects() {
    $('btnSaveProject').addEventListener('click', async () => {
      const db = await openDB(), tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put({
        id: Date.now(), name: ST.file ? ST.file.name : 'Recap_Project',
        subs: ST.subs, cues: ST.cues, date: new Date().toLocaleString()
      });
      tx.oncomplete = () => { renderProjectsList(); UI.toast('Saved to IndexedDB!'); };
    });
    $('btnClearHistory').addEventListener('click', () => { ST.hist = []; addAct('History cleared'); });
    renderProjectsList();
  }

  window.addEventListener('DOMContentLoaded', () => {
    initStep1();
    initStep2();
    initStep3();
    initStep4();
    initStep5();
    initProjects();
    renderSegLists();
  });
})();