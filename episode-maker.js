// Episode Maker — cuts one long MP4/MOV/M4V into N-minute episodes WITHOUT re-encoding, 100% inside the browser.
// No ffmpeg, no CDN, no download of engine files: it reads the file's index (the "moov" box), picks the keyframe
// at/before every N-minute mark, and writes each episode as a new MP4 that points at slices of the original file.
// The 9-hour source is never loaded into memory (only its index is), and an episode is a lazy Blob of file slices.
// Limits: MP4 / MOV / M4V only (H.264 / HEVC + AAC etc.). MKV / WEBM / fragmented MP4 are refused with a message.

// ======================================= 1. MP4 splitter =======================================
const Mp4Split = (function () {
  'use strict';
  const u32 = (d, o) => d.getUint32(o);
  const u64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4);
  const cc = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
  const dv = a => new DataView(a.buffer, a.byteOffset, a.byteLength);
  const bytes = async (blob, a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());

  function concat(list) {
    let n = 0; list.forEach(a => { n += a.length; });
    const out = new Uint8Array(n); let o = 0; list.forEach(a => { out.set(a, o); o += a.length; });
    return out;
  }
  function box(type, payload) {
    const out = new Uint8Array(8 + payload.length), d = dv(out);
    d.setUint32(0, out.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(payload, 8); return out;
  }
  function words(vals) { const out = new Uint8Array(vals.length * 4), d = dv(out); vals.forEach((v, i) => d.setUint32(i * 4, v >>> 0)); return out; }

  // child boxes of buf[start, end)
  function kids(buf, start, end) {
    const d = dv(buf), out = []; let p = start;
    while (p + 8 <= end) {
      let size = u32(d, p), hdr = 8; const type = cc(d, p + 4);
      if (size === 1) { if (p + 16 > end) break; size = u64(d, p + 8); hdr = 16; } else if (size === 0) size = end - p;
      if (size < hdr || p + size > end) break;
      out.push({ type, start: p, body: p + hdr, end: p + size }); p += size;
    }
    return out;
  }
  async function topLevel(file) {
    const out = []; let p = 0;
    while (p + 8 <= file.size && out.length < 100000) {
      const h = dv(await bytes(file, p, Math.min(p + 16, file.size)));
      let size = u32(h, 0), hdr = 8; const type = cc(h, 4);
      if (size === 1) { if (h.byteLength < 16) break; size = u64(h, 8); hdr = 16; } else if (size === 0) size = file.size - p;
      if (size < hdr) break;
      out.push({ type, start: p, size, hdr }); p += size;
    }
    return out;
  }

  // ---- read one track's sample tables ----
  function parseTrak(m, trak) {
    const d = dv(m), find = (b, t) => kids(m, b.body, b.end).find(c => c.type === t);
    const tkhd = find(trak, 'tkhd'), mdia = find(trak, 'mdia'); if (!tkhd || !mdia) return null;
    const mdhd = find(mdia, 'mdhd'), hdlr = find(mdia, 'hdlr'), minf = find(mdia, 'minf'); if (!mdhd || !hdlr || !minf) return null;
    const kind = cc(d, hdlr.body + 8); if (kind !== 'vide' && kind !== 'soun') return null;
    const stbl = find(minf, 'stbl'); if (!stbl) return null;
    const S = {}; kids(m, stbl.body, stbl.end).forEach(c => { S[c.type] = c; });
    if (!S.stsd || !S.stts || !S.stsc || !S.stsz || !(S.stco || S.co64)) return null;
    const mv = m[mdhd.body], ts = u32(d, mdhd.body + (mv === 1 ? 20 : 12));
    const tv = m[tkhd.body], id = u32(d, tkhd.body + (tv === 1 ? 20 : 12));
    if (!ts) return null;

    // sizes
    const zb = S.stsz.body, fixed = u32(d, zb + 4), n = u32(d, zb + 8), sizes = new Uint32Array(n);
    if (fixed) sizes.fill(fixed); else for (let i = 0; i < n; i++) sizes[i] = u32(d, zb + 12 + i * 4);
    // durations -> dts
    const dur = new Uint32Array(n), dts = new Float64Array(n);
    { const b = S.stts.body, c = u32(d, b + 4); let i = 0;
      for (let e = 0; e < c && i < n; e++) { const k = u32(d, b + 8 + e * 8), dl = u32(d, b + 12 + e * 8); for (let j = 0; j < k && i < n; j++) dur[i++] = dl; }
      if (i < n) { const last = i ? dur[i - 1] : 1; while (i < n) dur[i++] = last; }
      let t = 0; for (let k = 0; k < n; k++) { dts[k] = t; t += dur[k]; } }
    // composition offsets
    let ctts = null, cttsVer = 0;
    if (S.ctts) { const b = S.ctts.body, c = u32(d, b + 4); cttsVer = m[b]; ctts = new Int32Array(n); let i = 0;
      for (let e = 0; e < c && i < n; e++) { const k = u32(d, b + 8 + e * 8), o = d.getInt32(b + 12 + e * 8); for (let j = 0; j < k && i < n; j++) ctts[i++] = o; } }
    // sync samples (null = every sample is a keyframe)
    let sync = null;
    if (S.stss) { const b = S.stss.body, c = u32(d, b + 4); sync = new Uint32Array(c); for (let i = 0; i < c; i++) sync[i] = u32(d, b + 8 + i * 4) - 1; }
    // chunk offsets -> per-sample file offsets
    const co = S.co64 || S.stco, cb = co.body, nc = u32(d, cb + 4), is64 = !!S.co64;
    const sb = S.stsc.body, sn = u32(d, sb + 4), sc = [];
    for (let e = 0; e < sn; e++) sc.push([u32(d, sb + 8 + e * 12), u32(d, sb + 12 + e * 12)]);
    const offs = new Float64Array(n); let si = 0, e = 0;
    for (let c = 1; c <= nc && si < n; c++) {
      while (e + 1 < sc.length && sc[e + 1][0] <= c) e++;
      let o = is64 ? u64(d, cb + 8 + (c - 1) * 8) : u32(d, cb + 8 + (c - 1) * 4);
      const per = sc[e] ? sc[e][1] : 1;
      for (let j = 0; j < per && si < n; j++) { offs[si] = o; o += sizes[si]; si++; }
    }
    if (si < n) return null;
    const raw = b => m.slice(b.start, b.end);
    return { kind, id, ts, n, sizes, dur, dts, ctts, cttsVer, sync, offs,
      stsd: raw(S.stsd), hdlr: raw(hdlr), mdhd: raw(mdhd), tkhd: raw(tkhd),
      minfExtra: kids(m, minf.body, minf.end).filter(c => c.type !== 'stbl').map(raw),
      mediaDur: dts[n - 1] + dur[n - 1] || 0 };
  }

  async function parse(file) {
    const top = await topLevel(file);
    const mo = top.find(b => b.type === 'moov');
    if (!mo) throw new Error('moov မတွေ့ပါ — ဒါ MP4/MOV ဖိုင် မဟုတ်ပါ (MKV/WEBM ဆိုရင် MP4 အရင်ပြောင်းပါ)');
    if (top.some(b => b.type === 'moof')) throw new Error('Fragmented MP4 (moof) မထောက်ပံ့ပါ');
    if (mo.size > 400 * 1048576) throw new Error('moov ကြီးလွန်းသည်');
    const m = await bytes(file, mo.start, mo.start + mo.size), d = dv(m);
    const ft = top.find(b => b.type === 'ftyp');
    const ftyp = ft && ft.size < 4096 ? await bytes(file, ft.start, ft.start + ft.size) : box('ftyp', concat([new TextEncoder().encode('isom'), words([512]), new TextEncoder().encode('isomiso2mp41')]));
    const mk = kids(m, mo.hdr, m.length);
    if (mk.some(c => c.type === 'mvex')) throw new Error('Fragmented MP4 (mvex) မထောက်ပံ့ပါ');
    const mvhd = mk.find(c => c.type === 'mvhd'); if (!mvhd) throw new Error('mvhd မတွေ့ပါ');
    const mvRaw = m.slice(mvhd.start, mvhd.end), mvVer = m[mvhd.body];
    const movieTs = u32(d, mvhd.body + (mvVer === 1 ? 20 : 12));
    const tracks = mk.filter(c => c.type === 'trak').map(t => parseTrak(m, t)).filter(Boolean);
    if (!tracks.length) throw new Error('video/audio track မတွေ့ပါ (codec သို့မဟုတ် format မထောက်ပံ့)');
    const vid = tracks.find(t => t.kind === 'vide') || tracks[0];
    const duration = Math.max(...tracks.map(t => t.mediaDur / t.ts));
    return { ftyp, mvhd: mvRaw, movieTs, tracks, vid, duration, size: file.size };
  }

  // ---- choose cut points: the keyframe at/before every N-minute mark ----
  function lastLE(arr, x) { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid] <= x) { r = mid; lo = mid + 1; } else hi = mid - 1; } return r; }
  function firstGE(arr, x) { let lo = 0, hi = arr.length - 1, r = arr.length; while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid] >= x) { r = mid; hi = mid - 1; } else lo = mid + 1; } return r; }

  function segments(model, minutes, mergeTail) {
    const v = model.vid, len = minutes * 60, vTotal = v.mediaDur / v.ts, starts = [];
    for (let k = 0; ; k++) {
      const target = k * len; if (k > 0 && target >= vTotal - 0.5) break;
      let i = lastLE(v.dts, target * v.ts);
      if (v.sync) { const j = lastLE(v.sync, i); i = j >= 0 ? v.sync[j] : v.sync[0]; }
      if (i < 0) i = 0;
      if (starts.length && i <= starts[starts.length - 1]) continue; // keyframes further apart than N minutes
      starts.push(i);
    }
    const times = starts.map(i => v.dts[i] / v.ts);
    if (starts.length > 1 && vTotal - times[times.length - 1] < (mergeTail ? len / 2 : 2)) { starts.pop(); times.pop(); } // short tail joins the previous episode
    const segs = [];
    for (let k = 0; k < starts.length; k++) {
      const T = times[k], endT = k + 1 < starts.length ? times[k + 1] : vTotal;
      segs.push({ start: T, end: endT, ranges: model.tracks.map(t => {
        if (t === v) return [starts[k], k + 1 < starts.length ? starts[k + 1] : t.n];
        const s = firstGE(t.dts, T * t.ts - 0.5);
        const e = k + 1 < starts.length ? firstGE(t.dts, times[k + 1] * t.ts - 0.5) : t.n;
        return [s, e];
      }) });
    }
    return segs;
  }

  // ---- write one episode as a Blob ----
  function patch(raw, hdrLen, ver, durOff32, durOff64, value) {
    const out = raw.slice(), d = dv(out);
    if (ver === 1) { d.setUint32(durOff64, Math.floor(value / 4294967296)); d.setUint32(durOff64 + 4, value % 4294967296); } else d.setUint32(durOff32, Math.min(value, 4294967295));
    return out;
  }
  function rle(vals, from, to) { // [[count, value], ...]
    const out = []; for (let i = from; i < to; i++) { const last = out[out.length - 1]; if (last && last[1] === vals[i]) last[0]++; else out.push([1, vals[i]]); }
    return out;
  }
  function chunksOf(t, s, e) { // group consecutive samples that sit back-to-back in the source file
    const out = []; let cur = null;
    for (let i = s; i < e; i++) {
      if (cur && t.offs[i] === cur.off + cur.len) { cur.len += t.sizes[i]; cur.count++; }
      else { cur = { off: t.offs[i], len: t.sizes[i], count: 1, rel: 0 }; out.push(cur); }
    }
    return out;
  }

  function cut(model, file, seg) {
    const parts = model.tracks.map((t, i) => ({ t, s: seg.ranges[i][0], e: seg.ranges[i][1] })).filter(p => p.e > p.s);
    if (!parts.length) throw new Error('ဒီအပိုင်းမှာ sample မရှိပါ');
    parts.forEach(p => { p.chunks = chunksOf(p.t, p.s, p.e); });
    // lay all chunks out in source-file order, merging neighbours into as few slices as possible
    const all = []; parts.forEach(p => p.chunks.forEach(c => all.push(c))); all.sort((a, b) => a.off - b.off);
    const slices = []; let pos = 0, last = null;
    all.forEach(c => { c.rel = pos; pos += c.len; if (last && last.end === c.off) { last.end += c.len; } else { last = { start: c.off, end: c.off + c.len }; slices.push(last); } });
    const total = pos, big = total > 4000000000, mdatHdr = total + 8 > 4294967295 ? 16 : 8;

    const mdhdDur = p => { let x = 0; for (let i = p.s; i < p.e; i++) x += p.t.dur[i]; return x; };
    const build = base => {
      let movieDur = 0;
      const traks = parts.map(p => {
        const { t, s, e } = p, md = mdhdDur(p), mdVer = t.mdhd[8], tkVer = t.tkhd[8];
        const tdur = Math.round(md / t.ts * model.movieTs); movieDur = Math.max(movieDur, tdur);
        const stts = rle(t.dur, s, e), sttsB = new Uint32Array(2 + stts.length * 2); sttsB[1] = stts.length; stts.forEach((r, i) => { sttsB[2 + i * 2] = r[0]; sttsB[3 + i * 2] = r[1]; });
        const pieces = [t.stsd, box('stts', words(Array.from(sttsB)))];
        if (t.ctts) {
          const c = rle(t.ctts, s, e), v = [t.cttsVer << 24, c.length]; c.forEach(r => { v.push(r[0], r[1]); });
          pieces.push(box('ctts', words(v)));
        }
        if (t.sync) { const ss = []; const a = firstGE(t.sync, s), b = firstGE(t.sync, e); for (let i = a; i < b; i++) ss.push(t.sync[i] - s + 1); pieces.push(box('stss', words([0, ss.length].concat(ss)))); }
        // stsc: samples per chunk
        const sc = []; p.chunks.forEach((c, i) => { const l = sc[sc.length - 1]; if (!l || l[1] !== c.count) sc.push([i + 1, c.count, 1]); });
        pieces.push(box('stsc', words([0, sc.length].concat(...sc))));
        const sz = new Uint32Array(3 + (e - s)); sz[2] = e - s; for (let i = s; i < e; i++) sz[3 + i - s] = t.sizes[i];
        pieces.push(box('stsz', words(Array.from(sz))));
        if (big) { const o = new Uint8Array(8 + p.chunks.length * 8), d = dv(o); d.setUint32(4, p.chunks.length); p.chunks.forEach((c, i) => { const a = base + c.rel; d.setUint32(8 + i * 8, Math.floor(a / 4294967296)); d.setUint32(12 + i * 8, a % 4294967296); }); pieces.push(box('co64', o)); }
        else pieces.push(box('stco', words([0, p.chunks.length].concat(p.chunks.map(c => base + c.rel)))));
        const minf = box('minf', concat(t.minfExtra.concat([box('stbl', concat(pieces))])));
        const mdhd = patch(t.mdhd, 8, mdVer, 24, 32, md);
        const mdia = box('mdia', concat([mdhd, t.hdlr, minf]));
        const tkhd = patch(t.tkhd, 8, tkVer, 28, 36, tdur);
        const list = [tkhd];
        const lead = t.ctts ? t.ctts[s] : 0; // keep B-frame streams starting at time 0
        if (lead > 0) { const el = new Uint8Array(20), d = dv(el); d.setUint32(4, 1); d.setUint32(8, tdur); d.setInt32(12, lead); d.setUint16(16, 1); list.push(box('edts', box('elst', el))); }
        list.push(mdia);
        return box('trak', concat(list));
      });
      const mv = model.mvhd, mvVer = mv[8];
      return box('moov', concat([patch(mv, 8, mvVer, 24, 32, movieDur)].concat(traks)));
    };
    const moov0 = build(0), base = model.ftyp.length + moov0.length + mdatHdr, moov = build(base);
    const mh = new Uint8Array(mdatHdr), md = dv(mh);
    if (mdatHdr === 8) md.setUint32(0, total + 8); else { md.setUint32(0, 1); md.setUint32(8, Math.floor((total + 16) / 4294967296)); md.setUint32(12, (total + 16) % 4294967296); }
    mh.set([0x6d, 0x64, 0x61, 0x74], 4);
    const blob = new Blob([model.ftyp, moov, mh].concat(slices.map(r => file.slice(r.start, r.end))), { type: 'video/mp4' });
    blob._plan = { head: [model.ftyp, moov, mh], slices, file }; // lets materialize() read the source file directly
    return blob;
  }

  // read [a, b) of a File/Blob. A NotReadableError is retried (0.5 s, 2 s, 4.5 s); on the 3rd try a FileReader is used
  // instead of Blob.arrayBuffer() (a different code path in the browser); the failing offset is attached to the error
  async function readRange(src, a, b) {
    for (let t = 0; ; t++) {
      try { return await src.slice(a, b).arrayBuffer(); }
      catch (e) {
        if (!e || e.name !== 'NotReadableError') throw e;
        if (t === 2 && typeof FileReader !== 'undefined') {
          try { return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error || e); fr.readAsArrayBuffer(src.slice(a, b)); }); } catch (e2) { /* retry / give up below */ }
        }
        if (t >= 3) { e.offset = a; throw e; }
        await new Promise(r => setTimeout(r, 500 * (t + 1) * (t + 1)));
      }
    }
  }
  // Copy an episode into a plain in-memory Blob, 8 MB at a time. The episode's header is copied as-is and the video data
  // is read straight from slices of the ORIGINAL file (the same kind of read the start-up probe does), because reading it
  // back through the combined lazy Blob fails with NotReadableError on some Android phones.
  async function materialize(blob, shouldStop, onBytes) {
    const STEP = 8 * 1048576, parts = []; let got = 0;
    const plan = blob._plan;
    const jobs = plan ? plan.slices.map(r => [plan.file, r.start, r.end]) : [[blob, 0, blob.size]];
    if (plan) plan.head.forEach(h => { parts.push(h.slice().buffer); got += h.length; });
    for (const [src, s, e] of jobs) {
      for (let o = s; o < e; o += STEP) {
        if (shouldStop && shouldStop()) throw new Error('ရပ်လိုက်သည်');
        const buf = await readRange(src, o, Math.min(o + STEP, e));
        parts.push(buf); got += buf.byteLength; if (onBytes) onBytes(buf.byteLength);
      }
    }
    if (got !== blob.size) throw new Error('ဖတ်ရသည့် byte မညီပါ (' + got + ' / ' + blob.size + ')');
    return new Blob(parts, { type: blob.type || 'video/mp4' });
  }

  // Save an episode WITHOUT holding it in memory: the service worker (sw.js) reads the source file piece by piece and
  // streams it to the browser's downloader. Throws code 'NOSW' when no (new) service worker is controlling the page.
  async function streamSave(blob, name, shouldStop, onBytes) {
    const plan = blob._plan, nosw = () => { const e = new Error('service worker မရှိ'); e.code = 'NOSW'; return e; };
    if (!plan || typeof navigator === 'undefined' || !navigator.serviceWorker || !navigator.serviceWorker.controller) throw nosw();
    const reg = await navigator.serviceWorker.getRegistration(); if (!reg) throw nosw();
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36), ch = new MessageChannel();
    const ready = await new Promise(res => {
      const t = setTimeout(() => res(false), 2000);
      ch.port1.onmessage = ev => { if (ev.data && ev.data.t === 'ready') { clearTimeout(t); res(true); } };
      try { navigator.serviceWorker.controller.postMessage({ type: 'ep-job', id, name, size: blob.size, head: plan.head, slices: plan.slices, file: plan.file }, [ch.port2]); } catch (e) { clearTimeout(t); res(false); }
    });
    if (!ready) throw nosw();
    return new Promise((resolve, reject) => {
      let last = 0, first = false, skipped = 0, ping, stopT, firstT, fr = null;
      const end = (fn, v) => { clearTimeout(firstT); clearInterval(ping); clearInterval(stopT); ch.port1.onmessage = null; setTimeout(() => { if (fr) fr.remove(); }, 1500); fn(v); };
      ch.port1.onmessage = ev => {
        const m = ev.data || {};
        if (m.t === 'prog') { first = true; if (onBytes) onBytes(m.n - last); last = m.n; }
        else if (m.t === 'warn') skipped = m.skipped || 0;
        else if (m.t === 'done') end(resolve, skipped);
        else if (m.t === 'err') { const e = new Error(m.msg || 'stream error'); e.name = m.name || 'Error'; if (m.offset != null) e.offset = m.offset; end(reject, e); }
      };
      ping = setInterval(() => { try { ch.port1.postMessage('ping'); } catch (e) { /* ignore */ } }, 8000); // keeps the worker awake
      stopT = setInterval(() => { if (shouldStop && shouldStop()) { try { ch.port1.postMessage('cancel'); } catch (e) { /* ignore */ } end(reject, new Error('ရပ်လိုက်သည်')); } }, 400);
      firstT = setTimeout(() => { if (!first) end(reject, new Error('Download မစပါ — Chrome က ဒေါင်းလုဒ် ခွင့်ပြုချက် တောင်းနေနိုင်ပါတယ်')); }, 90000);
      // a hidden iframe (not <a download>, which skips the service worker) so the request goes through sw.js
      fr = document.createElement('iframe'); fr.style.display = 'none'; fr.setAttribute('aria-hidden', 'true');
      fr.src = reg.scope + '__epdl/' + id + '/' + encodeURIComponent(name); document.body.appendChild(fr);
    });
  }

  return { parse, segments, cut, materialize, streamSave };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Mp4Split;
if (typeof window !== 'undefined') window.Mp4Split = Mp4Split;

// ======================================= 2. page =======================================
(function () {
  'use strict';
  const root = typeof document !== 'undefined' && document.getElementById('episodeView');
  if (!root) return;

  const PRESETS = [2, 3, 5, 6, 7, 8, 9, 10];
  const $ = s => root.querySelector(s);
  const msg = e => String((e && e.message) || e);
  const notReadable = e => !!e && e.name === 'NotReadableError';
  const READ_HINT = 'Video ဖိုင်ကို ပြန်မဖတ်နိုင်တော့ပါ (Android က ခွင့်ပြုချက် ပိတ်လိုက်တာ၊ ဒါမှမဟုတ် ဖိုင် ပြောင်းသွားတာ ဖြစ်နိုင်ပါတယ်)။ "Change video" နှိပ်ပြီး ဖိုင်ကို ပြန်ရွေးပါ၊ ကြာချိန်ပေါ်လာတာနဲ့ ချက်ချင်း Cutter နှိပ်ပါ။';
  // test-read the source file at 0 / 25 / 50 / 75 / 100 % (the 50 % spot reads 8 MB like a real cut does)
  async function probeFile(f) {
    const spots = [0, 0.25, 0.5, 0.75, 1], mark = [];
    for (const p of spots) {
      const len = p === 0.5 ? 8 * 1048576 : 65536, a = Math.max(0, Math.min(Math.floor(f.size * p), f.size - len));
      try { await f.slice(a, a + len).arrayBuffer(); mark.push('✓'); } catch (e) { mark.push('✗'); }
    }
    return { bad: mark.indexOf('✗') >= 0, line: spots.map((p, i) => Math.round(p * 100) + '% ' + mark[i]).join(' · ') };
  }
  const pad = (n, w) => String(n).padStart(w, '0');
  const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + pad(m, 2) : m) + ':' + pad(s % 60, 2); };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mb = n => n >= 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : Math.round(n / 1048576) + ' MB';

  root.innerHTML = `
  <style>
    #episodeView{--e-bg:#120d0c;--e-card:#1c1513;--e-card2:#251b18;--e-line:#33261f;--e-ink:#f6eeea;--e-mute:#a99a93;--e-a:#ff5a2a;--e-b:#e5262d;--e-grad:linear-gradient(135deg,#e5262d,#ff7a1a)}
    #episodeView [hidden]{display:none!important}
    #episodeView .ep-app{max-width:520px;margin:0 auto;background:radial-gradient(120% 60% at 50% 0,#3a1b12 0,var(--e-bg) 60%);color:var(--e-ink);border-radius:24px;padding:18px 16px 22px;display:flex;flex-direction:column;gap:14px;min-height:62vh;border:1px solid var(--e-line);font-family:Inter,'Padauk',sans-serif}
    html[data-theme] #episodeView .ep-btn{background:var(--e-grad)!important;border:0!important;color:#fff!important;border-radius:16px!important;box-shadow:0 10px 26px rgba(229,38,45,.32)!important}
    html[data-theme] #episodeView .ep-btn.ghost{background:var(--e-card2)!important;border:1px solid var(--e-line)!important;box-shadow:none!important}
    html[data-theme] #episodeView .ep-btn.sm{border-radius:999px!important;box-shadow:none!important}
    html[data-theme] #episodeView .ep-btn:disabled{opacity:.4}
    html[data-theme] #episodeView .ep-chip{background:var(--e-card2)!important;color:var(--e-ink)!important;border:1px solid var(--e-line)!important;box-shadow:none!important;border-radius:999px!important}
    html[data-theme] #episodeView .ep-chip.on{background:var(--e-grad)!important;color:#fff!important;border-color:transparent!important}
    #episodeView .ep-top{display:flex;align-items:center;gap:10px;font-weight:700;font-size:17px}
    #episodeView .ep-top i{opacity:.8}
    #episodeView .ep-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;border:0;border-radius:16px;background:var(--e-grad);color:#fff;font-weight:700;font-size:17px;cursor:pointer;width:100%;box-shadow:0 10px 26px rgba(229,38,45,.32)}
    #episodeView .ep-btn:disabled{opacity:.4;box-shadow:none;cursor:not-allowed}
    #episodeView .ep-btn.ghost{background:var(--e-card2);box-shadow:none;border:1px solid var(--e-line);font-size:14px;min-height:46px;color:var(--e-ink)}
    #episodeView .ep-btn.sm{min-height:34px;width:auto;padding:0 14px;font-size:13px;border-radius:999px;box-shadow:none}
    #episodeView .ep-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
    #episodeView .ep-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;padding-top:6px}
    #episodeView .ep-fan{position:relative;width:260px;height:230px;margin-bottom:4px}
    #episodeView .ep-ph{position:absolute;bottom:0;width:112px;height:200px;border-radius:20px;border:3px solid #3b2c26;box-shadow:0 14px 30px rgba(0,0,0,.5)}
    #episodeView .ep-ph.a{left:10px;transform:rotate(-9deg);background:linear-gradient(#3b4a8f,#1b1f4d 55%,#6b2c1c)}
    #episodeView .ep-ph.c{right:10px;transform:rotate(9deg);background:linear-gradient(#2c7a52,#173f30 55%,#3c1f16)}
    #episodeView .ep-ph.b{left:74px;z-index:2;height:215px;background:linear-gradient(#b8452a,#5b1d17 55%,#1c0d0b);display:flex;align-items:center;justify-content:center}
    #episodeView .ep-ph.b i{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:24px}
    #episodeView .ep-hero h2{font-size:26px;font-weight:800;color:#ff8a3d;line-height:1.2}
    #episodeView .ep-hero p{font-size:14px;color:var(--e-mute)}
    #episodeView .ep-feat{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%}
    #episodeView .ep-feat div{background:var(--e-card);border:1px solid var(--e-line);border-radius:14px;padding:12px 6px;font-size:12px;color:var(--e-mute);display:flex;flex-direction:column;gap:6px;align-items:center}
    #episodeView .ep-feat b{color:var(--e-ink);font-size:13px}
    #episodeView .ep-feat i{color:var(--e-a);font-size:16px}
    #episodeView video{width:100%;max-height:260px;border-radius:16px;background:#000}
    #episodeView .ep-card{background:var(--e-card);border:1px solid var(--e-line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:12px}
    #episodeView .ep-card h3{font-size:12px;letter-spacing:.08em;color:var(--e-mute);font-weight:700}
    #episodeView label.ep-l{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--e-mute);font-weight:600}
    #episodeView label.ep-l input{background:transparent;color:var(--e-ink);border:1.5px solid var(--e-line);border-radius:12px;padding:12px;font-size:16px;outline:0;width:100%;box-sizing:border-box;min-width:0}
    #episodeView label.ep-l input:focus{border-color:var(--e-a)}
    #episodeView .ep-chips{display:flex;flex-wrap:wrap;gap:8px}
    #episodeView .ep-chip{min-height:34px;padding:0 14px;border-radius:999px;background:var(--e-card2);color:var(--e-ink);border:1px solid var(--e-line);font-size:13px;cursor:pointer}
    #episodeView .ep-chip.on{background:var(--e-grad);border-color:transparent;color:#fff}
    #episodeView .ep-chk{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:var(--e-ink)}
    #episodeView .ep-info{font-size:13px;color:var(--e-mute);line-height:1.6}
    #episodeView .ep-info b{color:var(--e-ink)}
    #episodeView .ep-note{font-size:12px;color:var(--e-mute);text-align:center}
    #episodeView .ep-cut{display:flex;flex-direction:column;align-items:center;gap:14px;padding-top:4px}
    #episodeView .ep-tag{display:inline-flex;align-items:center;gap:8px;font-weight:700}
    #episodeView .ep-tag i{width:9px;height:9px;border-radius:50%;background:var(--e-a);display:inline-block}
    #episodeView .ep-gauge{position:relative;width:170px;height:210px;border-radius:50px;background:var(--e-card);border:3px solid #3b2c26;overflow:hidden}
    #episodeView .ep-gauge i{position:absolute;left:0;right:0;bottom:0;height:0;background:linear-gradient(#ff7a1a,#e5262d);transition:height .3s}
    #episodeView .ep-gauge div{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:38px;font-weight:800}
    #episodeView .ep-gauge small{font-size:13px;font-weight:600;opacity:.85}
    #episodeView .ep-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%}
    #episodeView .ep-stats div{background:var(--e-card);border:1px solid var(--e-line);border-radius:14px;padding:10px 6px;text-align:center;font-size:11.5px;color:var(--e-mute)}
    #episodeView .ep-stats b{display:block;color:var(--e-ink);font-size:16px;margin-bottom:2px}
    #episodeView .ep-part{width:100%;background:var(--e-card);border:1px solid var(--e-line);border-radius:14px;padding:12px;font-size:13px}
    #episodeView .ep-part .bar{height:5px;border-radius:9px;background:var(--e-card2);margin-top:8px;overflow:hidden}
    #episodeView .ep-part .bar i{display:block;height:100%;width:0;background:var(--e-grad);transition:width .25s}
    #episodeView .ep-dots{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
    #episodeView .ep-dots b{min-width:24px;height:24px;border-radius:50%;background:var(--e-card2);color:var(--e-mute);font-size:12px;display:flex;align-items:center;justify-content:center}
    #episodeView .ep-dots b.on{background:var(--e-grad);color:#fff}
    #episodeView .ep-dots b.ok{background:#16a34a;color:#fff}
    #episodeView .ep-dots b.err{background:#dc2626;color:#fff}
    #episodeView .ep-ready{display:flex;align-items:center;gap:12px;font-size:21px;font-weight:800}
    #episodeView .ep-ring{width:46px;height:46px;border-radius:50%;border:3px solid var(--e-a);display:flex;align-items:center;justify-content:center;color:var(--e-a);font-size:20px}
    #episodeView .ep-ring.ok{background:var(--e-grad);color:#fff;border-color:transparent}
    #episodeView .ep-list{display:flex;flex-direction:column;gap:8px;max-height:340px;overflow:auto}
    #episodeView .ep-item{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;background:var(--e-card);border:1px solid var(--e-line)}
    #episodeView .ep-thumb{flex:0 0 74px;height:56px;border-radius:10px;background:var(--e-grad);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff}
    #episodeView .ep-item .t{flex:1;min-width:0;font-size:13px}
    #episodeView .ep-item .t b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #episodeView .ep-item .t span{color:var(--e-mute);font-size:12px}
    #episodeView .ep-item.err .t span{color:#f87171}
    #episodeView .ep-item.ok .t span.st{color:#4ade80}
  </style>
  <main class="relative z-20 w-full mx-auto flex-grow"><div class="ep-app">

    <!-- 1. pick -->
    <section id="epPick" class="ep-hero">
      <div class="ep-fan"><div class="ep-ph a"></div><div class="ep-ph c"></div><div class="ep-ph b"><i>+</i></div></div>
      <h2>One video.<br>Many episodes.</h2>
      <p>ဗီဒီယိုတစ်ခုကို စက္ကန့်ပိုင်းအတွင်း အပိုင်းလိုက် ဖြတ်ပါ</p>
      <button id="epDrop" type="button" class="ep-btn"><i class="fa-solid fa-film"></i> Choose from Gallery</button>
      <div class="ep-feat">
        <div><i class="fa-solid fa-circle-check"></i><b>Same quality</b>re-encode မလုပ်</div>
        <div><i class="fa-solid fa-bolt"></i><b>Very fast</b>စက္ကန့်ပိုင်း</div>
        <div><i class="fa-solid fa-download"></i><b>Each part saved</b>အပိုင်းတိုင်း သိမ်း</div>
      </div>
      <div class="ep-note">MP4 / MOV / M4V · ၉ နာရီလောက် ရှည်တာလည်း ရပါတယ်</div>
    </section>
    <input id="epFile" type="file" accept="video/mp4,video/quicktime,.mp4,.mov,.m4v" hidden>

    <!-- 2. edit -->
    <section id="epEdit" hidden style="display:flex;flex-direction:column;gap:14px">
      <div class="ep-top"><i class="fa-solid fa-scissors"></i> Episode Maker</div>
      <div>
        <video id="epVideo" controls playsinline preload="metadata"></video>
        <div class="ep-info" style="margin-top:8px"><b id="epName"></b><br>ကြာချိန် <b id="epDur">-</b> · <span id="epSize"></span></div>
        <button id="epChange" type="button" class="ep-btn ghost sm" style="margin-top:8px;margin-left:auto">Change video</button>
      </div>
      <div class="ep-card">
        <h3>SPLIT</h3>
        <label class="ep-l">Title<input id="epTitle" type="text" placeholder="ဥပမာ - MyMovie"></label>
        <label class="ep-l">Minutes (အပိုင်းတစ်ခုကြာချိန်)<input id="epMin" type="number" value="5" min="1" max="120" step="1" inputmode="numeric"></label>
        <div class="ep-chips" id="epChips">${PRESETS.map(m => `<button type="button" class="ep-chip${m === 5 ? ' on' : ''}" data-m="${m}">${m} မိနစ်</button>`).join('')}</div>
        <div class="ep-two">
          <label class="ep-l">စတင်မည့် EP<input id="epFrom" type="number" value="1" min="1" step="1" inputmode="numeric"></label>
          <label class="ep-l">ဆုံးမည့် EP<input id="epTo" type="number" placeholder="အားလုံး" min="1" step="1" inputmode="numeric"></label>
        </div>
        <label class="ep-chk"><input id="epMerge" type="checkbox" checked> နောက်ဆုံးအပိုင်း တိုနေရင် (တစ်ဝက်အောက်) ရှေ့အပိုင်းနဲ့ ပေါင်းမည်</label>
        <label class="ep-chk"><input id="epAuto" type="checkbox" checked> တစ်ပိုင်းပြီးတိုင်း အလိုအလျောက် ဒေါင်းလုဒ်လုပ်မည်</label>
        <div id="epPlan" class="ep-info">Video ရွေးပါ။</div>
      </div>
      <button id="epGo" type="button" class="ep-btn" disabled><i class="fa-solid fa-scissors"></i> Cutter</button>
      <div id="epHint" class="ep-info" style="text-align:center" hidden></div>
      <div class="ep-note">Splits without re-encoding. (Keyframe နား ဖြတ်သောကြောင့် အပိုင်းတိုင်း စက္ကန့်အနည်းငယ် ကွာနိုင်)</div>
    </section>

    <!-- 3. cutting -->
    <section id="epRun" hidden class="ep-cut">
      <div class="ep-tag"><i></i> Cutting</div>
      <div class="ep-gauge"><i id="epFill"></i><div><span id="epPct">0%</span><small id="epSub">Starting...</small></div></div>
      <div class="ep-stats">
        <div><b id="epEl">0:00</b>Elapsed</div>
        <div><b id="epMbs">0 MB</b>Saved</div>
        <div><b id="epSpd">-</b>Speed</div>
      </div>
      <div class="ep-part"><span id="epPartT">Part 1</span><div class="bar"><i id="epPartBar"></i></div></div>
      <div class="ep-dots" id="epDots"></div>
      <div id="epStatus" class="ep-info" style="text-align:center"></div>
      <button id="epStop" type="button" class="ep-btn ghost"><i class="fa-solid fa-stop"></i> Cancel</button>
    </section>

    <!-- 4. result -->
    <section id="epDone" hidden style="display:flex;flex-direction:column;gap:14px">
      <div class="ep-top"><i class="fa-solid fa-scissors"></i> Episode Maker</div>
      <div class="ep-ready"><div class="ep-ring" id="epRing"><i class="fa-solid fa-check"></i></div><span id="epReady">0 episodes ready</span></div>
      <div class="ep-stats">
        <div><b id="epTotal">-</b>Total</div>
        <div><b id="epSizeAll">-</b>Size</div>
        <div><b id="epTook">-</b>Took</div>
      </div>
      <div id="epList" class="ep-list"></div>
      <div id="epDoneNote" class="ep-info" style="text-align:center"></div>
      <button id="epAll" type="button" class="ep-btn"><i class="fa-solid fa-download"></i> Download all</button>
      <div class="ep-two">
        <button id="epAnother" type="button" class="ep-btn ghost"><i class="fa-solid fa-scissors"></i> Cut another</button>
        <button id="epAgain" type="button" class="ep-btn ghost"><i class="fa-solid fa-pen"></i> Edit again</button>
      </div>
    </section>
  </div></main>`;

  // ---------- state ----------
  let file = null, model = null, objUrl = '', running = false, stopFlag = false, parsing = false, segCache = null, results = [];
  const show = id => { ['epPick', 'epEdit', 'epRun', 'epDone'].forEach(s => { $('#' + s).hidden = s !== id; }); window.scrollTo && window.scrollTo(0, 0); };

  const minutes = () => Math.max(1, Math.min(120, Math.floor(Number($('#epMin').value) || 0)));
  const plan = () => {
    if (!model) return [];
    const m = minutes(), mg = $('#epMerge').checked; if (!segCache || segCache.m !== m || segCache.mg !== mg || segCache.model !== model) segCache = { m, mg, model, segs: Mp4Split.segments(model, m, mg) };
    return segCache.segs;
  };
  const range = p => {
    const from = Math.max(1, Math.floor(Number($('#epFrom').value) || 1)), toRaw = Math.floor(Number($('#epTo').value) || 0);
    const to = toRaw ? Math.min(toRaw, p.length) : p.length; return [from, to];
  };
  function refresh() {
    const p = plan(), [from, to] = range(p), n = Math.max(0, to - from + 1);
    $('#epChips').querySelectorAll('.ep-chip').forEach(b => b.classList.toggle('on', Number(b.dataset.m) === Number($('#epMin').value)));
    if (!parsing && model) $('#epPlan').innerHTML = `ကြာချိန် <b>${clock(model.duration)}</b> ÷ <b>${minutes()} မိနစ်</b> = စုစုပေါင်း <b>${p.length} အပိုင်း</b>${n !== p.length ? ` · အခု ဖြတ်မည့်ဟာ <b>EP${pad(from, 2)} – EP${pad(to, 2)}</b> (${n} ခု)` : ''}`;
    $('#epGo').disabled = running || parsing || !model || !n;
  }

  // ---------- file ----------
  async function setFile(f) {
    if (!f || running) return;
    if (objUrl) URL.revokeObjectURL(objUrl);
    file = f; model = null; segCache = null; results = []; $('#epList').innerHTML = ''; $('#epHint').hidden = true;
    objUrl = URL.createObjectURL(f);
    $('#epVideo').src = objUrl;
    show('epEdit');
    $('#epName').textContent = f.name; $('#epSize').textContent = mb(f.size);
    $('#epDur').textContent = '...';
    if (!$('#epTitle').value.trim()) $('#epTitle').value = f.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60);
    parsing = true; $('#epPlan').textContent = 'Video ဖိုင်ကို စစ်နေသည်...'; refresh();
    try { model = await Mp4Split.parse(f); $('#epDur').textContent = clock(model.duration); }
    catch (e) { $('#epDur').textContent = 'မဖတ်နိုင်'; $('#epPlan').innerHTML = '<b style="color:#f87171">' + esc(msg(e)) + '</b>'; }
    parsing = false; refresh();
  }
  $('#epDrop').addEventListener('click', () => $('#epFile').click());
  $('#epChange').addEventListener('click', () => { if (!running) $('#epFile').click(); });
  $('#epFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; setFile(f); });
  $('#epChips').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { $('#epMin').value = b.dataset.m; refresh(); } });
  ['#epMin', '#epFrom', '#epTo'].forEach(s => $(s).addEventListener('input', refresh));
  $('#epMerge').addEventListener('change', refresh);

  // ---------- saving ----------
  const save = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 45000); };
  // result card: Download button on every episode (also in auto mode) so a failed episode can be saved again by hand.
  function addCard(r) {
    const d = document.createElement('div'); d.className = 'ep-item ' + (r.err ? 'err' : 'ok');
    d.innerHTML = `<div class="ep-thumb"><span>EP ${pad(r.i, 2)}</span><span>${clock(r.seg.end - r.seg.start)}</span></div>
      <div class="t"><b>${esc(r.name)}</b><span>${clock(r.seg.start)} → ${clock(r.seg.end)}</span> <span class="st">${r.err ? '' : '✓ ' + mb(r.blob.size)}</span>${r.err ? '<br><span>✗ ' + esc(r.err) + '</span>' : ''}${r.warn ? '<br><span style="color:#fbbf24">⚠ ' + esc(r.warn) + '</span>' : ''}</div>`;
    if (r.blob) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ep-btn sm'; b.textContent = 'Download';
      b.onclick = async () => {
        if (b.disabled) return; b.disabled = true; b.textContent = '...';
        try { const sv = await saveEpisode(r.blob, r.name); d.classList.remove('err'); d.classList.add('ok'); if (sv.skipped) $('#epDoneNote').textContent = 'ဖတ်မရတဲ့ ' + Math.ceil(sv.skipped / 1024) + ' KB ကို ကျော်ထားသည်'; }
        catch (e) { $('#epDoneNote').textContent = notReadable(e) ? READ_HINT : msg(e); }
        b.disabled = false; b.textContent = 'Download';
      };
      d.appendChild(b);
    }
    $('#epList').appendChild(d);
  }
  // streaming download through the service worker when available (no memory needed); otherwise copy into memory and save
  async function saveEpisode(blob, name, stop, onB) {
    try { const sk = await Mp4Split.streamSave(blob, name, stop, onB); return { sw: true, skipped: sk || 0 }; }
    catch (e) { if (!e || e.code !== 'NOSW') throw e; }
    save(await Mp4Split.materialize(blob, stop, onB), name);
    return { sw: false, skipped: 0 };
  }
  const tick = () => new Promise(r => setTimeout(r, 30));

  // ---------- cutting ----------
  async function run() {
    if (running || !file || !model) return;
    running = true; stopFlag = false; results = [];
    $('#epList').innerHTML = ''; $('#epDoneNote').textContent = ''; $('#epStop').disabled = false;
    $('#epFill').style.height = '0'; $('#epPct').textContent = '0%'; $('#epSub').textContent = 'Starting...'; $('#epPartBar').style.width = '0';
    $('#epEl').textContent = '0:00'; $('#epMbs').textContent = '0 MB'; $('#epSpd').textContent = '-';
    show('epRun'); refresh();
    const say = t => { $('#epStatus').textContent = t; };
    const segs = plan(), [from, to] = range(segs), total = to - from + 1;
    const title = ($('#epTitle').value.trim() || 'Episode').replace(/[\\/:*?"<>|]+/g, '_'), auto = $('#epAuto').checked, w = segs.length > 99 ? 3 : 2;
    const t0 = Date.now(); let ok = 0, lost = false, doneBytes = 0, planBytes = 0;
    $('#epDots').innerHTML = ''; for (let i = from; i <= to; i++) { const b = document.createElement('b'); b.textContent = i; b.dataset.i = i; $('#epDots').appendChild(b); }
    const dot = (i, c) => { const b = $('#epDots').querySelector('[data-i="' + i + '"]'); if (b) b.className = c; };
    const clockTimer = setInterval(() => { $('#epEl').textContent = clock((Date.now() - t0) / 1000); }, 500);
    const setPct = (pct, sub) => { $('#epFill').style.height = pct + '%'; $('#epPct').textContent = Math.round(pct) + '%'; if (sub) $('#epSub').textContent = sub; };
    const finish = () => { clearInterval(clockTimer); running = false; $('#epStop').disabled = true; refresh(); };

    say('Video ဖိုင်ကို ဖတ်လို့ရမရ စစ်နေသည်...');
    let pr = await probeFile(file);
    // A read that fails right away is sometimes only short-lived (Android re-opens the file a moment later), so wait and
    // test again a few times (1 s, 2 s, 3 s, 4 s, 5 s) before giving up; STOP ends the waiting at once.
    for (let t = 1; pr.bad && t <= 5 && !stopFlag; t++) {
      say('Video ဖိုင်ကို ပြန်ဖတ်ဖို့ ကြိုးစားနေသည်... (' + t + '/5)');
      await new Promise(r => setTimeout(r, 1000 * t));
      pr = await probeFile(file);
    }
    if (pr.bad) {
      finish(); show('epEdit');
      $('#epHint').hidden = false; $('#epHint').textContent = stopFlag ? 'ရပ်လိုက်ပါပြီ' : READ_HINT + '\nစစ်ချက်: ' + pr.line;
      return;
    }
    // build every episode first (instant: they are lazy slices of the source), so progress can be counted in bytes
    const items = [];
    for (let i = from; i <= to; i++) {
      const s = segs[i - 1], name = title + '_EP' + pad(i, w) + '.mp4'; let blob = null, err = '';
      try { blob = Mp4Split.cut(model, file, s); planBytes += blob.size; } catch (e) { err = msg(e); }
      items.push({ i, seg: s, name, blob, err });
    }
    for (let k = 0; k < items.length && !stopFlag; k++) {
      const it = items[k], n = k + 1;
      $('#epPartT').textContent = 'Part ' + n + ' of ' + total + ' · EP' + pad(it.i, w) + ' · ' + clock(it.seg.start) + ' – ' + clock(it.seg.end);
      $('#epPartBar').style.width = '0'; dot(it.i, 'on');
      say('EP' + pad(it.i, w) + ' ဖြတ်နေသည်... (' + n + '/' + total + ')');
      await tick();
      if (it.err) { dot(it.i, 'err'); results.push(it); continue; }
      let sv = null;
      try {
        if (auto) {
          say('EP' + pad(it.i, w) + ' ဖုန်းထဲ သိမ်းနေသည်... (' + n + '/' + total + ')');
          let mine = 0;
          sv = await saveEpisode(it.blob, it.name, () => stopFlag, got => {
            mine += got; doneBytes += got;
            const sec = Math.max(0.2, (Date.now() - t0) / 1000);
            setPct(planBytes ? Math.min(99, doneBytes / planBytes * 100) : 0, n + ' / ' + total);
            $('#epMbs').textContent = mb(doneBytes) ; $('#epSpd').textContent = (doneBytes / 1048576 / sec).toFixed(0) + ' MB/s';
            $('#epPartBar').style.width = Math.round(mine / it.blob.size * 100) + '%';
          });
          await new Promise(r => setTimeout(r, sv.sw ? 1200 : Math.max(1500, Math.round(it.blob.size / 1048576) * 40)));
        } else {
          setPct(n / total * 100, n + ' / ' + total); $('#epPartBar').style.width = '100%';
        }
        if (sv && sv.skipped) it.warn = 'ဖတ်မရတဲ့ ' + Math.ceil(sv.skipped / 1024) + ' KB ကို ကျော်ထားသည် (ဒီနေရာမှာ ပုံ/အသံ တစ်ချက် ချွတ်ယွင်းနိုင်)';
        dot(it.i, 'ok'); ok++; results.push(it);
      } catch (e) {
        it.err = notReadable(e) ? 'ဖိုင်ဖတ်မရ' + (e.offset != null ? ' @ ' + mb(e.offset) : '') : msg(e); dot(it.i, 'err'); results.push(it);
        if (notReadable(e)) { lost = true; stopFlag = true; }
      }
    }
    const took = (Date.now() - t0) / 1000; finish();
    setPct(100, 'Done');
    results.forEach(addCard);
    $('#epReady').textContent = ok ? ok + (ok === 1 ? ' episode ready' : ' episodes ready') : 'ဖြတ်လို့ မအောင်မြင်ပါ';
    $('#epRing').className = 'ep-ring' + (ok && ok === total ? ' ok' : '');
    $('#epTotal').textContent = clock(results.reduce((a, r) => a + (r.seg.end - r.seg.start), 0));
    $('#epSizeAll').textContent = mb(results.reduce((a, r) => a + (r.blob ? r.blob.size : 0), 0));
    $('#epTook').textContent = took < 60 ? Math.max(1, Math.round(took)) + ' s' : clock(took);
    $('#epDoneNote').textContent = lost ? READ_HINT : stopFlag ? 'ရပ်လိုက်ပါပြီ — ' + ok + ' ပိုင်း ပြီးခဲ့သည်' : (auto ? 'Download folder ထဲ ကြည့်ပါ — မရောက်ရင် အပိုင်းတစ်ခုချင်း Download နှိပ်ပါ' : 'အပိုင်းတစ်ခုချင်း Download နှိပ်ပါ');
    show('epDone');
  }
  $('#epGo').addEventListener('click', run);
  $('#epStop').addEventListener('click', () => { stopFlag = true; $('#epStatus').textContent = 'ရပ်နေသည်...'; });
  $('#epAll').addEventListener('click', async () => {
    const b = $('#epAll'); if (b.disabled) return; b.disabled = true;
    for (const r of results) {
      if (!r.blob) continue;
      try { await saveEpisode(r.blob, r.name); await new Promise(x => setTimeout(x, 1200)); }
      catch (e) { $('#epDoneNote').textContent = notReadable(e) ? READ_HINT : msg(e); break; }
    }
    b.disabled = false;
  });
  $('#epAgain').addEventListener('click', () => { show('epEdit'); refresh(); });
  $('#epAnother').addEventListener('click', () => { if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = ''; } file = null; model = null; segCache = null; results = []; $('#epTitle').value = ''; $('#epVideo').removeAttribute('src'); show('epPick'); });
  show('epPick');
  refresh();
})();
