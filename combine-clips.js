/* =====================================================================================================
   combine-clips.js  —  Menu › Combine Clips
   Joins several MP4 clips into ONE file without re-encoding (same quality, no re-render):
   the clips' sample tables are merged into a new "moov" and the media data is copied byte-for-byte.
   Everything runs on the device — nothing is uploaded.

   Needs: all clips made with the same settings (same codec, size, fps, audio format).
   Output: a normal MP4 (moov first = fast start). Big output is written into the browser's private file
   storage (OPFS) with real progress; if that is not available the file is built lazily from the sources.
   Open it with: window.CombineClips.open()   (the Menu box fires the "combineclips:open" event).
   ===================================================================================================== */
(function () {
    'use strict';

    const IS_BROWSER = typeof document !== 'undefined' && typeof window !== 'undefined';
    if (IS_BROWSER && window.CombineClips) return;

    const MAX_CLIPS = 30;
    const CHUNK = 8 * 1048576;          // copy size per read
    const TWO32 = 4294967296;
    const CANCEL = { cancelled: true };
    const FRAG = 'FRAGMENTED';

    // =================================================================================================
    //  ENGINE  (pure functions — no DOM, can be tested in Node)
    // =================================================================================================
    const fcc = (b, p) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);
    const rd = async (file, a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
    const same = (a, b) => {
        if (!a || !b || a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
        return true;
    };

    // box with an empty body of the given length — returns {o, dv}; the body starts at byte 8
    function alloc(type, bodyLen) {
        const o = new Uint8Array(8 + bodyLen), dv = new DataView(o.buffer);
        dv.setUint32(0, o.length);
        for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i);
        return { o, dv };
    }
    // container box made of already-built parts
    function mk(type, parts) {
        let n = 0; for (const x of parts) n += x.length;
        const { o } = alloc(type, n); let p = 8;
        for (const x of parts) { o.set(x, p); p += x.length; }
        return o;
    }
    function setDur(raw, off, v, big) {
        const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
        if (big) { const hi = Math.floor(v / TWO32); dv.setUint32(off, hi); dv.setUint32(off + 4, v - hi * TWO32); }
        else dv.setUint32(off, Math.min(v, 0xFFFFFFFF));
    }
    function pushRun(cnt, val, c, v) {
        if (!c) return;
        if (val.length && val[val.length - 1] === v) cnt[cnt.length - 1] += c; else { cnt.push(c); val.push(v); }
    }

    // ---- reading boxes -----------------------------------------------------------------------------
    async function topBoxes(file) {
        const out = [], size = file.size; let pos = 0;
        while (pos + 8 <= size) {
            const h = await rd(file, pos, Math.min(pos + 16, size)), dv = new DataView(h.buffer);
            let sz = dv.getUint32(0), hdr = 8; const type = fcc(h, 4);
            if (sz === 1) { if (h.length < 16) break; sz = dv.getUint32(8) * TWO32 + dv.getUint32(12); hdr = 16; }
            else if (sz === 0) sz = size - pos;
            if (sz < hdr) break;
            out.push({ type, start: pos, size: Math.min(sz, size - pos), hdr });
            pos += sz;
        }
        return out;
    }
    function readBoxes(b, s, e) {
        const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
        let p = s;
        while (p + 8 <= e) {
            let sz = dv.getUint32(p), hdr = 8; const type = fcc(b, p + 4);
            if (sz === 1) { if (p + 16 > e) break; sz = dv.getUint32(p + 8) * TWO32 + dv.getUint32(p + 12); hdr = 16; }
            else if (sz === 0) sz = e - p;
            if (sz < hdr || p + sz > e) break;
            out.push({ type, start: p, end: p + sz, hdr });
            p += sz;
        }
        return out;
    }
    function parseElst(b, dv, y) {
        const q = y.start + y.hdr, ver = b[q], n = dv.getUint32(q + 4), out = []; let p = q + 8;
        for (let i = 0; i < n; i++) {
            if (ver === 1) { out.push({ seg: dv.getUint32(p) * TWO32 + dv.getUint32(p + 4), mt: dv.getInt32(p + 8) * TWO32 + dv.getUint32(p + 12), rate: dv.getUint32(p + 16) }); p += 20; }
            else { out.push({ seg: dv.getUint32(p), mt: dv.getInt32(p + 4), rate: dv.getUint32(p + 8) }); p += 12; }
        }
        return out;
    }
    function parseStbl(b, dv, stbl) {
        const T = { stsd: null, stts: new Uint32Array(0), ctts: null, stss: null, stsc: new Uint32Array(0), sizes: null, offs: null };
        for (const x of readBoxes(b, stbl.start + stbl.hdr, stbl.end)) {
            const q = x.start + x.hdr;
            if (x.type === 'stsd') {
                if (dv.getUint32(q + 4) !== 1) throw new Error('Sample entry တစ်ခုထက်ပိုပါတဲ့ video/audio ကို မပံ့ပိုးပါ');
                T.stsd = b.slice(x.start, x.end);
            } else if (x.type === 'stts' || x.type === 'ctts') {
                const n = dv.getUint32(q + 4), a = new Uint32Array(n * 2);
                for (let i = 0; i < n * 2; i++) a[i] = dv.getUint32(q + 8 + i * 4);
                if (x.type === 'stts') T.stts = a; else T.ctts = { ver: b[q], a };
            } else if (x.type === 'stss') {
                const n = dv.getUint32(q + 4), a = new Uint32Array(n);
                for (let i = 0; i < n; i++) a[i] = dv.getUint32(q + 8 + i * 4);
                T.stss = a;
            } else if (x.type === 'stsc') {
                const n = dv.getUint32(q + 4), a = new Uint32Array(n * 3);
                for (let i = 0; i < n * 3; i++) a[i] = dv.getUint32(q + 8 + i * 4);
                T.stsc = a;
            } else if (x.type === 'stsz') {
                const fixed = dv.getUint32(q + 4), n = dv.getUint32(q + 8), a = new Uint32Array(n);
                if (fixed) a.fill(fixed); else for (let i = 0; i < n; i++) a[i] = dv.getUint32(q + 12 + i * 4);
                T.sizes = a;
            } else if (x.type === 'stz2') {
                throw new Error('Compact sample size (stz2) ကို မပံ့ပိုးပါ');
            } else if (x.type === 'stco') {
                const n = dv.getUint32(q + 4), a = new Float64Array(n);
                for (let i = 0; i < n; i++) a[i] = dv.getUint32(q + 8 + i * 4);
                T.offs = a;
            } else if (x.type === 'co64') {
                const n = dv.getUint32(q + 4), a = new Float64Array(n);
                for (let i = 0; i < n; i++) a[i] = dv.getUint32(q + 8 + i * 8) * TWO32 + dv.getUint32(q + 12 + i * 8);
                T.offs = a;
            }
        }
        if (!T.stsd || !T.sizes || !T.offs) throw new Error('Video ရဲ့ sample table မပြည့်စုံပါ');
        return T;
    }
    function parseTrak(b, dv, trak) {
        const T = { handler: '', tkhd: null, elst: null, mdhd: null, hdlr: null, ts: 1000, minf: [], tbl: null };
        for (const x of readBoxes(b, trak.start + trak.hdr, trak.end)) {
            if (x.type === 'tkhd') T.tkhd = b.slice(x.start, x.end);
            else if (x.type === 'edts') { for (const y of readBoxes(b, x.start + x.hdr, x.end)) if (y.type === 'elst') T.elst = parseElst(b, dv, y); }
            else if (x.type === 'mdia') {
                for (const y of readBoxes(b, x.start + x.hdr, x.end)) {
                    if (y.type === 'mdhd') { T.mdhd = b.slice(y.start, y.end); T.ts = dv.getUint32(y.start + (b[y.start + 8] === 1 ? 28 : 20)); }
                    else if (y.type === 'hdlr') { T.hdlr = b.slice(y.start, y.end); T.handler = fcc(b, y.start + 16); }
                    else if (y.type === 'minf') {
                        for (const z of readBoxes(b, y.start + y.hdr, y.end)) {
                            if (z.type === 'stbl') { T.tbl = parseStbl(b, dv, z); T.minf.push(null); }
                            else T.minf.push(b.slice(z.start, z.end));
                        }
                    }
                }
            }
        }
        if (T.handler !== 'vide' && T.handler !== 'soun') return null;        // other tracks (timecode, GPS …) are left out
        if (!T.tkhd || !T.mdhd || !T.hdlr || !T.tbl) throw new Error('Track အချက်အလက် မပြည့်စုံပါ');
        T.tkhdTail = T.tkhd.slice(T.tkhd.length - 44);                         // matrix (rotation) + width + height
        let d = 0; for (let i = 0; i < T.tbl.stts.length; i += 2) d += T.tbl.stts[i] * T.tbl.stts[i + 1];
        T.mediaDur = d; T.n = T.tbl.sizes.length;
        return T;
    }
    function parseMoov(b) {
        const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
        const top = readBoxes(b, 0, b.length)[0];
        const I = { mvhd: null, mvTs: 1000, tracks: [] };
        for (const x of readBoxes(b, top.start + top.hdr, top.end)) {
            if (x.type === 'mvhd') { I.mvhd = b.slice(x.start, x.end); I.mvTs = dv.getUint32(x.start + (b[x.start + 8] === 1 ? 28 : 20)); }
            else if (x.type === 'mvex') throw new Error(FRAG);
            else if (x.type === 'trak') { const t = parseTrak(b, dv, x); if (t) I.tracks.push(t); }
        }
        if (!I.mvhd) throw new Error('mvhd မတွေ့ပါ');
        return I;
    }

    // Reads only what is needed (the box headers + the moov box) — fast even for a 1 GB+ file.
    async function analyzeFile(file) {
        if (!file || !file.size) throw new Error('File ဖတ်လို့မရပါ (အရွယ်အစား 0)');
        const top = await topBoxes(file);
        let moov = null, ftyp = null, moof = false; const mdats = [];
        for (const bx of top) {
            if (bx.type === 'moov') moov = bx;
            else if (bx.type === 'ftyp') ftyp = bx;
            else if (bx.type === 'moof') moof = true;
            else if (bx.type === 'mdat') mdats.push({ s: bx.start + bx.hdr, e: bx.start + bx.size });
        }
        if (moof) throw new Error('Fragmented MP4 (moof) ပုံစံကို မပံ့ပိုးပါ');
        if (!moov || !mdats.length) throw new Error('MP4 video မဟုတ်ပါ (moov/mdat မတွေ့ပါ) — .mp4 / .m4v / .mov သာ ပေါင်းလို့ရပါတယ်');
        const buf = await rd(file, moov.start, moov.start + moov.size);
        let I;
        try { I = parseMoov(buf); }
        catch (e) {
            if (e && e.message === FRAG) throw new Error('Fragmented MP4 ပုံစံကို မပံ့ပိုးပါ');
            if (e instanceof RangeError) throw new Error('File ထဲက အချက်အလက် ပျက်နေပါတယ်');
            throw e;
        }
        const vt = I.tracks.find(t => t.handler === 'vide');
        if (!vt) throw new Error('Video track မရှိပါ');
        I.file = file; I.mdats = mdats;
        I.ftyp = ftyp ? await rd(file, ftyp.start, ftyp.start + ftyp.size) : new Uint8Array(0);
        I.dur = vt.mediaDur / vt.ts;
        return I;
    }

    // ---- comparing two clips' codec settings (bitrate figures and VUI extras are allowed to differ) -------
    function stsdNorm(raw) {                                       // copy of stsd with the bitrate numbers zeroed
        const o = raw.slice(), dv = new DataView(o.buffer, o.byteOffset, o.byteLength);
        for (let i = 4; i + 16 <= o.length; i++) {                  // btrt box: size 20, 'btrt', bufferSize, maxBitrate, avgBitrate
            if (o[i] === 0x62 && o[i + 1] === 0x74 && o[i + 2] === 0x72 && o[i + 3] === 0x74 && dv.getUint32(i - 4) === 20) o.fill(0, i + 4, i + 16);
        }
        for (let i = 4; i + 8 < o.length; i++) {                    // esds: zero bufferSizeDB / maxBitrate / avgBitrate of the DecoderConfigDescriptor
            if (o[i] === 0x65 && o[i + 1] === 0x73 && o[i + 2] === 0x64 && o[i + 3] === 0x73) {
                let p = i + 8;                                      // after 'esds' + version/flags
                const tag = () => { const t = o[p++]; let len = 0, k = 0, c; do { c = o[p++]; len = (len << 7) | (c & 0x7f); k++; } while ((c & 0x80) && k < 4); return { t, len }; };
                if (o[p] === 0x03) { tag(); p += 3; }               // ES_Descriptor: ES_ID(2) + flags(1)
                if (o[p] === 0x04) { tag(); o.fill(0, p + 2, p + 13); }
                break;
            }
        }
        return o;
    }
    function videoSig(raw) {                                        // entry type + size + codec profile/level — what a decoder really needs
        const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
        if (raw.length < 110) return null;
        const e = 16, type = fcc(raw, e + 4), w = dv.getUint16(e + 32), h = dv.getUint16(e + 34);
        let cfg = '';
        for (const x of readBoxes(raw, e + 86, Math.min(raw.length, e + dv.getUint32(e)))) {
            const q = x.start + x.hdr, n = x.type;
            if (n === 'avcC') cfg = n + Array.from(raw.subarray(q, q + 4)).join('.');
            else if (n === 'hvcC') cfg = n + Array.from(raw.subarray(q, q + 13)).join('.');
            else if (n === 'av1C' || n === 'vpcC') cfg = n + Array.from(raw.subarray(q, x.end)).join('.');
        }
        return type + ':' + w + 'x' + h + ':' + cfg;
    }
    // null = can be joined with `a`; otherwise the reason (Burmese)
    function checkCompat(a, b) {
        if (a.tracks.length !== b.tracks.length) return 'Audio/Video track အရေအတွက် မတူပါ';
        for (let i = 0; i < a.tracks.length; i++) {
            const x = a.tracks[i], y = b.tracks[i];
            if (x.handler !== y.handler) return 'Track အမျိုးအစား မတူပါ';
            if (x.ts !== y.ts) return x.handler === 'vide' ? 'Video fps/timescale မတူပါ' : 'Audio sample rate မတူပါ';
            if (!same(stsdNorm(x.tbl.stsd), stsdNorm(y.tbl.stsd))) {
                if (x.handler === 'vide') { const sx = videoSig(x.tbl.stsd), sy = videoSig(y.tbl.stsd); if (!sx || sx !== sy) return 'Video format (codec / size) မတူပါ'; }
                else return 'Audio format မတူပါ';
            }
            if (!same(x.tkhdTail, y.tkhdTail)) return 'Video rotation / size မတူပါ';
        }
        return null;
    }

    // ---- building the joined file ------------------------------------------------------------------
    function mapOff(inf, off) {
        for (const m of inf.map) if (off >= m.s && off < m.e) return m.cum + (off - m.s);
        throw new Error('Sample data ရဲ့ နေရာ မမှန်ပါ (file ပျက်နေနိုင်ပါတယ်)');
    }
    function buildElst(ents) {
        let big = false;
        for (const e of ents) if (e.seg > 0x7FFFFFFF || e.mt > 0x7FFFFFFF) big = true;
        const { o, dv } = alloc('elst', 8 + ents.length * (big ? 20 : 12));
        o[8] = big ? 1 : 0; dv.setUint32(12, ents.length);
        let p = 16;
        for (const e of ents) {
            if (big) { dv.setBigUint64(p, BigInt(e.seg)); dv.setBigInt64(p + 8, BigInt(e.mt)); dv.setUint32(p + 16, e.rate); p += 20; }
            else { dv.setUint32(p, e.seg); dv.setInt32(p + 4, e.mt); dv.setUint32(p + 8, e.rate); p += 12; }
        }
        return mk('edts', [o]);
    }
    function buildTrak(infos, ti, ps, co64) {
        const tr = infos.map(i => i.tracks[ti]), t0 = tr[0], mvTs = infos[0].mvTs;

        // stts (time → sample durations)
        const sc = [], sd = []; let mediaDur = 0;
        for (const t of tr) { const a = t.tbl.stts; for (let i = 0; i < a.length; i += 2) { mediaDur += a[i] * a[i + 1]; pushRun(sc, sd, a[i], a[i + 1]); } }
        const stts = alloc('stts', 8 + sc.length * 8);
        stts.dv.setUint32(12, sc.length);
        for (let i = 0; i < sc.length; i++) { stts.dv.setUint32(16 + i * 8, sc[i]); stts.dv.setUint32(20 + i * 8, sd[i]); }

        // ctts (B-frame composition offsets)
        let ctts = null;
        if (tr.some(t => t.tbl.ctts)) {
            const cc = [], co = []; let ver = 0;
            for (const t of tr) {
                if (t.tbl.ctts) { if (t.tbl.ctts.ver === 1) ver = 1; const a = t.tbl.ctts.a; for (let i = 0; i < a.length; i += 2) pushRun(cc, co, a[i], a[i + 1]); }
                else pushRun(cc, co, t.n, 0);
            }
            ctts = alloc('ctts', 8 + cc.length * 8); ctts.o[8] = ver; ctts.dv.setUint32(12, cc.length);
            for (let i = 0; i < cc.length; i++) { ctts.dv.setUint32(16 + i * 8, cc[i]); ctts.dv.setUint32(20 + i * 8, co[i]); }
        }

        // stss (key frames)
        let stss = null;
        if (tr.some(t => t.tbl.stss)) {
            const list = []; let base = 0;
            for (const t of tr) {
                if (t.tbl.stss) for (let i = 0; i < t.tbl.stss.length; i++) list.push(t.tbl.stss[i] + base);
                else for (let i = 1; i <= t.n; i++) list.push(base + i);
                base += t.n;
            }
            stss = alloc('stss', 8 + list.length * 4); stss.dv.setUint32(12, list.length);
            for (let i = 0; i < list.length; i++) stss.dv.setUint32(16 + i * 4, list[i]);
        }

        // stsc (samples per chunk)
        const f = [], s = []; let chunkBase = 0;
        for (const t of tr) {
            const a = t.tbl.stsc;
            for (let i = 0; i < a.length; i += 3) { if (s.length && s[s.length - 1] === a[i + 1]) continue; f.push(a[i] + chunkBase); s.push(a[i + 1]); }
            chunkBase += t.tbl.offs.length;
        }
        const stsc = alloc('stsc', 8 + f.length * 12); stsc.dv.setUint32(12, f.length);
        for (let i = 0; i < f.length; i++) { stsc.dv.setUint32(16 + i * 12, f[i]); stsc.dv.setUint32(20 + i * 12, s[i]); stsc.dv.setUint32(24 + i * 12, 1); }

        // stsz (sample sizes)
        let n = 0; for (const t of tr) n += t.n;
        const stsz = alloc('stsz', 12 + n * 4); stsz.dv.setUint32(16, n);
        { let p = 20; for (const t of tr) { const a = t.tbl.sizes; for (let i = 0; i < a.length; i++, p += 4) stsz.dv.setUint32(p, a[i]); } }

        // stco / co64 (where each chunk lives in the new file)
        let nOff = 0; for (const t of tr) nOff += t.tbl.offs.length;
        const stco = alloc(co64 ? 'co64' : 'stco', 8 + nOff * (co64 ? 8 : 4)); stco.dv.setUint32(12, nOff);
        { let p = 16;
          for (let ci = 0; ci < infos.length; ci++) {
              const offs = infos[ci].tracks[ti].tbl.offs;
              for (let i = 0; i < offs.length; i++) {
                  const v = ps + mapOff(infos[ci], offs[i]);
                  if (co64) { const hi = Math.floor(v / TWO32); stco.dv.setUint32(p, hi); stco.dv.setUint32(p + 4, v - hi * TWO32); p += 8; }
                  else { if (v >= TWO32) throw new Error('Output file အရွယ်အစား ကြီးလွန်းနေပါတယ်'); stco.dv.setUint32(p, v); p += 4; }
              }
          } }

        const stbl = mk('stbl', [t0.tbl.stsd, stts.o, ...(stss ? [stss.o] : []), ...(ctts ? [ctts.o] : []), stsc.o, stsz.o, stco.o]);
        const minf = mk('minf', t0.minf.map(x => (x === null ? stbl : x)));

        const mdhd = t0.mdhd.slice(); setDur(mdhd, mdhd[8] === 1 ? 32 : 24, mediaDur, mdhd[8] === 1);
        const mdia = mk('mdia', [mdhd, t0.hdlr, minf]);

        // edit list: keep the first clip's (start offset / audio delay), stretch its last entry over the whole length
        let trackDur = Math.round(mediaDur * mvTs / t0.ts), edts = null;
        const el = t0.elst;
        if (el && el.length && el[el.length - 1].mt >= 0) {
            const last = el[el.length - 1]; let pre = 0;
            for (let i = 0; i < el.length - 1; i++) pre += el[i].seg;
            // video with B-frames: the start offset is a composition delay, so the window still ends at the full media length;
            // audio / no B-frames: the offset is skipped media (e.g. AAC priming), so it is taken off the end
            const seg = Math.max(0, Math.round((ctts ? mediaDur : mediaDur - last.mt) * mvTs / t0.ts));
            edts = buildElst(el.slice(0, -1).concat([{ seg, mt: last.mt, rate: last.rate }]));
            trackDur = pre + seg;
        }
        const tkhd = t0.tkhd.slice(); setDur(tkhd, tkhd[8] === 1 ? 36 : 28, trackDur, tkhd[8] === 1);
        return { bytes: mk('trak', [tkhd, ...(edts ? [edts] : []), mdia]), dur: trackDur };
    }
    function makeMoov(infos, ps, co64) {
        const traks = infos[0].tracks.map((_, ti) => buildTrak(infos, ti, ps, co64));
        const mvhd = infos[0].mvhd.slice();
        setDur(mvhd, mvhd[8] === 1 ? 32 : 24, Math.max(...traks.map(t => t.dur)), mvhd[8] === 1);
        return mk('moov', [mvhd, ...traks.map(t => t.bytes)]);
    }

    // infos: analyzeFile() results in the final order. Throws if the clips do not match.
    function buildPlan(infos, opts) {
        for (let i = 1; i < infos.length; i++) { const why = checkCompat(infos[0], infos[i]); if (why) throw new Error('Clip ' + (i + 1) + ': ' + why); }
        const ranges = []; let total = 0;
        infos.forEach((inf, ci) => {
            inf.map = [];
            for (const m of inf.mdats) { inf.map.push({ s: m.s, e: m.e, cum: total }); ranges.push({ ci, s: m.s, e: m.e }); total += m.e - m.s; }
        });
        const ftyp = infos[0].ftyp;
        const co64 = !!(opts && opts.co64) || (ftyp.length + 16 + total + 134217728) >= TWO32;
        let moov = makeMoov(infos, 0, co64);
        const ps = ftyp.length + moov.length + 16;                       // layout: ftyp · moov · mdat(header 16 bytes) · media data
        const again = makeMoov(infos, ps, co64);
        if (again.length !== moov.length) throw new Error('Internal error: moov size changed');
        moov = again;
        const mdatHdr = new Uint8Array(16), dv = new DataView(mdatHdr.buffer);
        dv.setUint32(0, 1); mdatHdr.set([0x6d, 0x64, 0x61, 0x74], 4); dv.setBigUint64(8, BigInt(16 + total));
        const clipBytes = infos.map(() => 0); for (const r of ranges) clipBytes[r.ci] += r.e - r.s;
        return { ftyp, moov, mdatHdr, ranges, total, clipBytes, size: ps + total };
    }

    // ---- writing ----------------------------------------------------------------------------------
    const OUT_NAME = 'combine-clips-out.mp4';
    async function opfsDir() {
        if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.getDirectory !== 'function') return null;
        return navigator.storage.getDirectory();
    }
    async function removeOut() { try { const r = await opfsDir(); if (r) await r.removeEntry(OUT_NAME); } catch (e) { /* nothing to remove */ } }
    async function openSink() {
        const root = await opfsDir();
        if (!root) throw new Error('private file storage မရှိပါ');
        try { await root.removeEntry(OUT_NAME); } catch (e) { /* no old file */ }
        const fh = await root.getFileHandle(OUT_NAME, { create: true });
        if (typeof fh.createWritable !== 'function') throw new Error('createWritable မရှိပါ');
        const w = await fh.createWritable(); let done = false;
        return {
            write: d => w.write(d),
            async finish() { await w.close(); done = true; const f = await fh.getFile(); return f.slice(0, f.size, 'video/mp4'); },
            async abort() { if (done) return; try { await w.abort(); } catch (e) { /* closed */ } try { await root.removeEntry(OUT_NAME); } catch (e) { /* gone */ } }
        };
    }
    // files: the clips' File objects in order.  onProg({done,total,ci,clipDone,clipTotal})  isCancelled(): bool
    async function writeOutput(plan, files, onProg, isCancelled, sinkFactory) {
        let sink = null;
        if (sinkFactory !== null) {
            try {
                let enough = true;
                if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
                    const est = await navigator.storage.estimate();
                    if (est && est.quota) enough = (est.quota - (est.usage || 0)) > plan.size * 1.03 + 64 * 1048576;
                }
                if (enough) sink = await (sinkFactory || openSink)();
            } catch (e) { sink = null; }
        }
        if (sink) {
            try {
                await sink.write(plan.ftyp); await sink.write(plan.moov); await sink.write(plan.mdatHdr);
                let done = 0; const cd = plan.clipBytes.map(() => 0);
                for (const r of plan.ranges) {
                    for (let p = r.s; p < r.e; p += CHUNK) {
                        if (isCancelled()) throw CANCEL;
                        const buf = await files[r.ci].slice(p, Math.min(p + CHUNK, r.e)).arrayBuffer();
                        await sink.write(buf);
                        done += buf.byteLength; cd[r.ci] += buf.byteLength;
                        onProg({ done, total: plan.total, ci: r.ci, clipDone: cd[r.ci], clipTotal: plan.clipBytes[r.ci] });
                    }
                }
                return { blob: await sink.finish(), mode: 'copy' };
            } catch (e) {
                await sink.abort();
                if (e === CANCEL) throw e;
                sink = null;                                              // private storage failed → build lazily instead
            }
        }
        if (isCancelled()) throw CANCEL;
        const parts = [plan.ftyp, plan.moov, plan.mdatHdr];
        for (const r of plan.ranges) parts.push(files[r.ci].slice(r.s, r.e));
        const last = plan.ranges.length ? plan.ranges[plan.ranges.length - 1].ci : 0;
        onProg({ done: plan.total, total: plan.total, ci: last, clipDone: plan.clipBytes[last] || 0, clipTotal: plan.clipBytes[last] || 0 });
        return { blob: new Blob(parts, { type: 'video/mp4' }), mode: 'lazy' };
    }

    if (!IS_BROWSER) {                                                    // Node test hook
        if (typeof module !== 'undefined') module.exports = { analyzeFile, checkCompat, buildPlan, writeOutput, CANCEL };
        return;
    }

    // =================================================================================================
    //  UI
    // =================================================================================================
    const LS_COUNTER = 'cc_name_counter';
    const pad = (n, l) => String(n).padStart(l || 2, '0');
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmtDur = sec => {
        sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
        return h ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
    };
    const fmtSize = b => {
        if (b >= 1073741824) return (b / 1073741824).toFixed(1) + ' GB';
        if (b >= 1048576) return Math.round(b / 1048576) + ' MB';
        return Math.max(1, Math.round(b / 1024)) + ' KB';
    };
    const fmtLeft = s => (s < 60 ? Math.max(0, Math.ceil(s)) + ' s left' : Math.floor(s / 60) + ' min ' + Math.ceil(s % 60) + ' s left');
    const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
    const autoName = () => 'AI Recap ' + pad(parseInt(lsGet(LS_COUNTER) || '0', 10) + 1, 4);

    const I = (body, extra) => {
        extra = extra || '';
        return '<svg viewBox="0 0 24 24" ' + (/width=/.test(extra) ? '' : 'width="22" height="22" ') + 'fill="none" stroke="currentColor" '
            + (/stroke-width=/.test(extra) ? '' : 'stroke-width="2.2" ') + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ' + extra + '>' + body + '</svg>';
    };
    const ICON = {
        back: I('<path d="M15 5l-7 7 7 7"/>'),
        plus: I('<path d="M12 5v14M5 12h14"/>'),
        x: I('<path d="M6 6l12 12M18 6L6 18"/>', 'width="18" height="18"'),
        up: I('<path d="M6 15l6-6 6 6"/>', 'width="18" height="18"'),
        down: I('<path d="M6 9l6 6 6-6"/>', 'width="18" height="18"'),
        bolt: I('<path d="M13 2L5 13.5h6L10 22l8-11.5h-6z" fill="currentColor" stroke="none"/>', 'width="18" height="18"'),
        layers: I('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/>', 'width="18" height="18"'),
        aspect: I('<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h3M17 14h-3"/>', 'width="18" height="18"'),
        phone: I('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M12 8v6m0 0l-2.5-2.5M12 14l2.5-2.5"/>', 'width="18" height="18"'),
        play: I('<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>', 'width="20" height="20"'),
        share: I('<circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.7l7.4-4M8.3 13.3l7.4 4"/>', 'width="20" height="20"'),
        save: I('<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/>', 'width="20" height="20"'),
        home: I('<path d="M3 11.5L12 4l9 7.5M5.5 10v10h13V10"/>', 'width="20" height="20"'),
        timer: I('<circle cx="12" cy="13.5" r="7"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5"/>', 'width="18" height="18"'),
        check: I('<path d="M5 12.5l4.5 4.5L19 7"/>', 'width="26" height="26" stroke-width="3"'),
        checkBig: I('<path d="M5 12.5l4.5 4.5L19 7"/>', 'width="64" height="64" stroke-width="2.6"'),
        film: I('<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M4 9h16M8 5l-2 4M13 5l-2 4M18 5l-2 4"/>', 'width="20" height="20"'),
        pencil: I('<path d="M4 20h4L19.5 8.5a2.1 2.1 0 000-3L18.5 4.5a2.1 2.1 0 00-3 0L4 16z"/>', 'width="18" height="18"'),
        clap: I('<rect x="4" y="9" width="16" height="11" rx="2" fill="currentColor" stroke="none"/><path d="M4 9l2.2-4.5h3L7 9M10.5 9l2.2-4.5h3L13.5 9M17 9l2.2-4.5H20V9" fill="currentColor" stroke="none"/>', 'width="22" height="22"'),
        reel: '<svg viewBox="0 0 32 24" width="30" height="23" fill="none" aria-hidden="true"><rect x="2.2" y="2.2" width="12.6" height="19.6" rx="4" stroke="#fff" stroke-width="2.4"/><rect x="17.2" y="2.2" width="12.6" height="19.6" rx="4" stroke="#fff" stroke-width="2.4"/><g fill="#fff"><circle cx="6.4" cy="7.2" r="1.35"/><circle cx="6.4" cy="12" r="1.35"/><circle cx="6.4" cy="16.8" r="1.35"/><circle cx="25.6" cy="7.2" r="1.35"/><circle cx="25.6" cy="12" r="1.35"/><circle cx="25.6" cy="16.8" r="1.35"/></g></svg>'
    };

    const CSS = `
.cc-root{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;background:#0a0a0b;color:#fff;font-family:'Inter','Roboto','Padauk','Myanmar Text',system-ui,sans-serif;-webkit-font-smoothing:antialiased;overscroll-behavior:contain;
  --card:#121214;--line:#25252a;--mut:#9a97a8;--g1:#e8212b;--g2:#ff7a2c;--grad:linear-gradient(135deg,#e8212b 0%,#ff7a2c 100%)}
.cc-root[hidden],.cc-root [hidden]{display:none!important}
.cc-root *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.cc-root button{font:inherit;color:inherit;cursor:pointer;margin:0}
.cc-root button:disabled{cursor:default}
.cc-screen{flex:1;min-height:0;display:flex;flex-direction:column;padding:max(env(safe-area-inset-top),12px) 14px max(env(safe-area-inset-bottom),14px)}
.cc-hd{display:flex;align-items:center;gap:12px;padding:2px 0 12px}
.cc-hd h1{flex:1;margin:0;font-size:20px;font-weight:800;letter-spacing:0}
.cc-ib{width:42px;height:42px;flex:none;display:grid;place-items:center;border-radius:14px;border:1px solid var(--line);background:var(--card);color:#fff}
.cc-cnt{padding:6px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--mut);font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
.cc-add{width:42px;height:42px;flex:none;display:grid;place-items:center;border:0;border-radius:14px;background:var(--grad);color:#fff;box-shadow:0 6px 16px rgba(232,33,43,.35)}
.cc-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch}
.cc-ft{flex:none;padding-top:10px}

/* empty state */
.cc-hero{position:relative;height:150px;border-radius:22px;overflow:hidden;border:1px solid #2a1a1a;background:radial-gradient(120% 140% at 50% 50%,#2a1414 0%,#150d0d 55%,#0e0b0b 100%);display:flex;align-items:center;justify-content:center}
.cc-strip{position:absolute;top:50%;width:38%;height:62px;margin-top:-31px;border-radius:10px}
.cc-strip::before,.cc-strip::after{content:"";position:absolute;left:6px;right:6px;height:7px;background:radial-gradient(circle,rgba(0,0,0,.5) 38%,transparent 42%) 0 0/13px 7px repeat-x}
.cc-strip::before{top:4px}.cc-strip::after{bottom:4px}
.cc-s1{left:9%;background:linear-gradient(135deg,#7d1219,#b7252b);box-shadow:0 0 30px rgba(232,33,43,.25)}
.cc-s2{right:9%;background:linear-gradient(135deg,#ff8a3d,#ffb45e);box-shadow:0 0 34px rgba(255,138,61,.45)}
.cc-spark{position:absolute;left:50%;top:50%;width:90px;height:90px;margin:-45px 0 0 -45px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.95) 0%,rgba(255,190,120,.55) 28%,rgba(255,120,50,0) 68%);animation:ccpulse 2.4s ease-in-out infinite}
@keyframes ccpulse{0%,100%{transform:scale(.85);opacity:.8}50%{transform:scale(1.1);opacity:1}}
.cc-ttl{margin:16px 0 2px;text-align:center;font-size:20px;font-weight:800}
.cc-sub{margin:0 0 14px;text-align:center;color:var(--mut);font-size:14px}
.cc-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}
.cc-st{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px;border-radius:16px;border:1px solid var(--line);background:var(--card);font-size:14px;font-weight:600}
.cc-st b{min-width:22px;height:22px;display:grid;place-items:center;border-radius:7px;background:var(--grad);font-size:12px;font-weight:800}
.cc-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cc-ti{display:flex;align-items:center;gap:10px;padding:10px;border-radius:16px;border:1px solid var(--line);background:var(--card);min-width:0}
.cc-ti i{flex:none;width:34px;height:34px;display:grid;place-items:center;border-radius:10px;background:rgba(255,122,44,.14);color:#ff8f4a;font-style:normal}
.cc-ti div{min-width:0;line-height:1.25}.cc-ti b{display:block;font-size:14px}.cc-ti small{display:block;color:var(--mut);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-cta{width:100%;height:56px;display:flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:20px;background:var(--grad);color:#fff;font-size:17px;font-weight:800;box-shadow:0 10px 26px rgba(232,33,43,.3)}
.cc-cta:active{transform:scale(.98)}

/* clip list */
.cc-row{display:flex;align-items:center;gap:10px;margin-bottom:8px;padding:10px;border-radius:18px;border:1px solid var(--line);background:var(--card)}
.cc-row.bad{border-color:#7a2226;background:#1a1011}
.cc-no{width:14px;flex:none;color:var(--mut);font-size:14px;text-align:center}
.cc-th{width:52px;height:44px;flex:none;display:grid;place-items:center;overflow:hidden;border-radius:10px;background:#1d1d21;color:#666}
.cc-th img{width:100%;height:100%;object-fit:cover;display:block}
.cc-mt{flex:1;min-width:0}.cc-mt b{display:block;font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-mt small{display:block;margin-top:2px;color:var(--mut);font-size:13px;font-variant-numeric:tabular-nums}
.cc-mt em{display:block;margin-top:3px;color:#ff6b6b;font-style:normal;font-size:12.5px;line-height:1.3}
.cc-mv{display:flex;flex-direction:column;flex:none}
.cc-mv button,.cc-rm{display:grid;place-items:center;border:0;background:transparent;color:#d8d6e0;padding:0}
.cc-mv button{width:30px;height:24px}.cc-mv button:disabled{color:#3a3a40}
.cc-rm{width:38px;height:38px;flex:none;border-radius:12px;background:#222226}

/* bottom panel */
.cc-pn{padding:14px;border-radius:20px;border:1px solid var(--line);background:var(--card)}
.cc-sts{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;margin-bottom:12px}
.cc-sts b{display:block;font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}
.cc-sts small{display:block;margin-top:2px;color:var(--mut);font-size:12.5px}
.cc-sts .free{color:#58d68d}
.cc-lb{display:block;margin:0 0 6px;color:var(--mut);font-size:13px}
.cc-nm{position:relative;margin-bottom:12px}
.cc-nm svg{position:absolute;left:14px;top:50%;margin-top:-9px;color:#ff8f4a;pointer-events:none}
.cc-nm span{position:absolute;right:14px;top:50%;margin-top:-10px;line-height:20px;color:var(--mut);font-size:14px;pointer-events:none}
#ccRoot input.cc-in{display:block;width:100%;height:46px;padding:0 54px 0 42px!important;border-radius:14px!important;border:1px solid var(--line)!important;background:#0d0d0f!important;color:#fff!important;font:inherit;font-size:15px;font-weight:600;outline:none!important;box-shadow:none!important}
#ccRoot input.cc-in:focus{border-color:#ff7a2c!important;outline:none!important;box-shadow:none!important}
.cc-go{width:100%;height:54px;display:flex;align-items:center;justify-content:center;border:0;border-radius:16px;background:var(--grad);color:#fff;font-size:17px;font-weight:800;position:relative;overflow:hidden}
.cc-go:disabled{background:#1b1b1f;color:#7b7886}
.cc-go:not(:disabled)::after{content:"";position:absolute;top:0;bottom:0;width:60px;left:-80px;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);animation:ccsweep 2.8s ease-in-out infinite}
@keyframes ccsweep{0%{left:-80px}60%,100%{left:110%}}

/* progress */
.cc-bt{text-align:center;margin:10px 0 14px;font-size:20px;font-weight:800}
.cc-bt::before{content:"";display:inline-block;width:10px;height:10px;margin-right:8px;border-radius:50%;background:#ff7a2c;vertical-align:1px}
.cc-orb{position:relative;width:min(70vw,270px);aspect-ratio:1;margin:0 auto 16px;border-radius:30%;overflow:hidden;background:#0f0f11;border:1px solid #2a2a2e;box-shadow:0 0 50px rgba(232,33,43,.25)}
.cc-liq{position:absolute;left:0;right:0;bottom:0;height:0;background:linear-gradient(180deg,#ff7a2c 0%,#e8212b 100%);transition:height .35s ease}
.cc-w{position:absolute;left:0;width:200%;height:18px;top:-17px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'%3E%3Cpath d='M0 10C12 0 38 0 50 10S88 20 100 10V20H0Z' fill='%23ff7a2c'/%3E%3C/svg%3E") 0 0/50% 100% repeat-x;animation:ccwave 2.6s linear infinite}
.cc-w2{top:-22px;opacity:.4;animation-duration:4.2s;animation-direction:reverse}
@keyframes ccwave{to{transform:translateX(-50%)}}
.cc-pct{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-shadow:0 2px 12px rgba(0,0,0,.45)}
.cc-pct b{font-size:64px;line-height:1;font-weight:800;font-variant-numeric:tabular-nums}
.cc-pct small{margin-top:8px;font-size:15px;color:#e9e7f0}
.cc-m3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}
.cc-m3 div{padding:12px 6px;text-align:center;border-radius:16px;border:1px solid var(--line);background:var(--card)}
.cc-m3 b{display:block;font-size:19px;font-weight:800;font-variant-numeric:tabular-nums}.cc-m3 small{color:var(--mut);font-size:13px}
.cc-cur{display:flex;align-items:center;gap:12px;padding:14px;border-radius:18px;border:1px solid var(--line);background:var(--card)}
.cc-cur>i{flex:none;width:46px;height:46px;display:grid;place-items:center;border-radius:14px;background:var(--grad);color:#fff}
.cc-cur div{flex:1;min-width:0}.cc-cur small{display:block;color:var(--mut);font-size:13px}.cc-cur b{display:block;margin:2px 0 8px;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-bar{height:5px;border-radius:3px;background:#26262a;overflow:hidden}.cc-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#e8212b,#ff7a2c);transition:width .3s}
.cc-dots{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin:14px 0}
.cc-dots span{width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:#1d1d21;color:#7b7886;font-size:14px;font-weight:700}
.cc-dots .on{background:var(--grad);color:#fff;box-shadow:0 4px 12px rgba(232,33,43,.4)}
.cc-dots .ok{background:#12271c;color:#58d68d}
.cc-note{margin:auto 0 12px;padding:0 10px;text-align:center;color:var(--mut);font-size:13px;line-height:1.6}
.cc-cancel{width:100%;height:52px;border-radius:16px;border:1px solid #34343a;background:transparent;font-size:16px;font-weight:700}

/* done */
.cc-ok{width:150px;height:150px;margin:6vh auto 18px;display:grid;place-items:center;border-radius:50%;background:var(--grad);color:#fff;box-shadow:0 0 60px rgba(232,33,43,.4);animation:ccpop .5s cubic-bezier(.2,1.4,.4,1) both}
@keyframes ccpop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
.cc-dn{margin:0 0 10px;text-align:center;font-size:25px;font-weight:800}
.cc-pill{display:flex;width:max-content;align-items:center;gap:6px;margin:0 auto 18px;padding:7px 16px;border-radius:14px;border:1px solid #6b3a1c;background:#24150c;color:#ff9a4a;font-size:14px;font-weight:700}
.cc-res{display:flex;align-items:center;gap:12px;padding:10px;margin-bottom:8px;border-radius:18px;border:1px solid var(--line);background:var(--card)}
.cc-res .cc-th{width:88px;height:58px;position:relative}
.cc-res .cc-th b{position:absolute;inset:0;display:grid;place-items:center;color:#fff}
.cc-res div{min-width:0}.cc-res b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cc-res small{display:block;margin-top:4px;color:var(--mut);font-size:13px}
.cc-b2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.cc-btn{height:54px;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:16px;border:1px solid #34343a;background:#0d0d0f;font-size:16px;font-weight:700}
.cc-btn.pri{border:0;background:var(--grad);box-shadow:0 8px 22px rgba(232,33,43,.28)}
.cc-btn.tint{border-color:#5a2e1a;background:#1b110c;color:#ffab72}
.cc-btn.wide{grid-column:1/-1}
.cc-sp{flex:1}

/* misc */
.cc-toast{position:absolute;left:16px;right:16px;bottom:max(env(safe-area-inset-bottom),18px);z-index:5;margin:0 auto;max-width:420px;padding:12px 16px;border-radius:14px;background:#26262b;border:1px solid #3a3a42;box-shadow:0 10px 30px rgba(0,0,0,.5);font-size:14px;line-height:1.5;text-align:center}
.cc-player{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;background:#000}
.cc-player video{flex:1;min-height:0;width:100%;background:#000}
.cc-player button{margin:10px 14px max(env(safe-area-inset-bottom),12px)}
@media(prefers-reduced-motion:reduce){.cc-root *,.cc-root *::before,.cc-root *::after{animation:none!important;transition:none!important}}
`;

    // ---- state ------------------------------------------------------------------------------------
    const S = { clips: [], seq: 0, screen: 'home', busy: false, cancel: false, name: '', free: null, result: null, pushed: false, ui: null };
    let root = null, thumbChain = Promise.resolve(), toastT = 0, rafId = 0;

    function buildRoot() {
        const st = document.createElement('style'); st.id = 'ccStyle'; st.textContent = CSS; document.head.appendChild(st);
        root = document.createElement('div'); root.className = 'cc-root'; root.id = 'ccRoot'; root.hidden = true;
        root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Combine Clips');
        root.innerHTML = `
<section class="cc-screen" data-s="home">
  <div class="cc-hd" role="banner">
    <button class="cc-ib" data-a="back" aria-label="Back">${ICON.back}</button>
    <h1>Combine Clips</h1>
    <span class="cc-cnt" data-r="cnt">0 / ${MAX_CLIPS}</span>
    <button class="cc-add" data-a="pick" data-r="plus" aria-label="Add videos" hidden>${ICON.plus}</button>
  </div>
  <div class="cc-body">
    <div data-r="empty">
      <div class="cc-hero"><span class="cc-strip cc-s1"></span><span class="cc-strip cc-s2"></span><span class="cc-spark"></span></div>
      <h2 class="cc-ttl">Join videos into one</h2>
      <p class="cc-sub">Same quality · no re-render</p>
      <div class="cc-steps"><div class="cc-st"><b>1</b>Pick videos</div><div class="cc-st"><b>2</b>Set order</div><div class="cc-st"><b>3</b>Save</div></div>
      <div class="cc-tiles">
        <div class="cc-ti"><i>${ICON.bolt}</i><div><b>Fast</b><small>No re-render</small></div></div>
        <div class="cc-ti"><i>${ICON.layers}</i><div><b>${MAX_CLIPS} clips</b><small>Any length</small></div></div>
        <div class="cc-ti"><i>${ICON.aspect}</i><div><b>Same size</b><small>e.g. all 9:16</small></div></div>
        <div class="cc-ti"><i>${ICON.phone}</i><div><b>To phone</b><small>Save or share</small></div></div>
      </div>
    </div>
    <div data-r="list" hidden></div>
  </div>
  <footer class="cc-ft">
    <button class="cc-cta" data-a="pick" data-r="cta">${ICON.plus} Pick from Gallery</button>
    <div class="cc-pn" data-r="panel" hidden>
      <div class="cc-sts"><div><b data-r="sLen">0:00</b><small>Length</small></div><div><b data-r="sSize">0 MB</b><small>Size</small></div><div><b class="free" data-r="sFree">–</b><small>Free</small></div></div>
      <label class="cc-lb" for="ccName">Video name (optional)</label>
      <div class="cc-nm">${ICON.pencil}<input class="cc-in" id="ccName" type="text" autocomplete="off" spellcheck="false" maxlength="80" data-r="name"><span>.mp4</span></div>
      <button class="cc-go" data-a="go" data-r="go" disabled>Add at least 2 clips</button>
    </div>
  </footer>
</section>

<section class="cc-screen" data-s="busy" hidden>
  <div class="cc-bt">Combining</div>
  <div class="cc-orb"><div class="cc-liq" data-r="liq"><span class="cc-w cc-w2"></span><span class="cc-w"></span></div><div class="cc-pct"><b data-r="pct">0%</b><small data-r="left">calculating…</small></div></div>
  <div class="cc-m3"><div><b data-r="el">0:00</b><small>Elapsed</small></div><div><b data-r="by">0 MB</b><small data-r="of">of 0 MB</small></div><div><b data-r="sp">–</b><small>Speed</small></div></div>
  <div class="cc-cur"><i>${ICON.clap}</i><div><small data-r="cl">Clip 1 of 1</small><b data-r="cn">…</b><div class="cc-bar"><i data-r="cb"></i></div></div></div>
  <div class="cc-dots" data-r="dots"></div>
  <p class="cc-note">Combine ပြီးတဲ့အထိ ဒီ screen ကို ဖွင့်ထားပါ · တခြား app ကို မကူးပါနဲ့</p>
  <button class="cc-cancel" data-a="cancel">Cancel</button>
</section>

<section class="cc-screen" data-s="done" hidden>
  <div class="cc-body">
    <div class="cc-ok">${ICON.checkBig}</div>
    <h2 class="cc-dn" data-r="dn">Video ready</h2>
    <div class="cc-pill">${ICON.timer}<span data-r="took">Done</span></div>
    <div class="cc-res"><div class="cc-th"><img data-r="rth" alt="" hidden><b>${ICON.play}</b></div><div><b data-r="rn">…</b><small data-r="rs">Save ကိုနှိပ်ပြီး ဖုန်းထဲသိမ်းပါ</small></div></div>
    <div class="cc-sts cc-m3"><div><b data-r="dc">0</b><small>Clips</small></div><div><b data-r="dl">0:00</b><small>Length</small></div><div><b data-r="dz">0 MB</b><small>Size</small></div></div>
    <div class="cc-b2">
      <button class="cc-btn pri" data-a="play">${ICON.play} Play</button>
      <button class="cc-btn" data-a="share">${ICON.share} Share</button>
      <button class="cc-btn tint wide" data-a="save">${ICON.save} Save to phone (.mp4)</button>
    </div>
  </div>
  <div class="cc-ft"><div class="cc-b2"><button class="cc-btn tint" data-a="more">${ICON.plus} Combine more</button><button class="cc-btn" data-a="home">${ICON.home} Home</button></div></div>
</section>

<div class="cc-toast" data-r="toast" hidden></div>
<div class="cc-player" data-r="player" hidden></div>
<input type="file" data-r="file" accept="video/*,.mp4,.m4v,.mov" multiple hidden>`;
        document.body.appendChild(root);
        const r = {}; root.querySelectorAll('[data-r]').forEach(el => { r[el.getAttribute('data-r')] = el; });
        S.ui = r;
        root.addEventListener('click', onClick);
        r.file.addEventListener('change', onPicked);
        r.name.addEventListener('input', () => { S.name = r.name.value; });
        window.addEventListener('popstate', onPop);
    }

    // ---- small UI helpers -------------------------------------------------------------------------
    function toast(msg, ms) {
        const t = S.ui.toast; t.textContent = msg; t.hidden = false; clearTimeout(toastT);
        toastT = setTimeout(() => { t.hidden = true; }, ms || 3800);
    }
    function show(screen) {
        S.screen = screen;
        root.querySelectorAll('.cc-screen').forEach(el => { el.hidden = el.getAttribute('data-s') !== screen; });
    }
    function updateFree() {
        if (!navigator.storage || !navigator.storage.estimate) { S.free = null; renderPanel(); return; }
        navigator.storage.estimate().then(e => { S.free = Math.max(0, (e.quota || 0) - (e.usage || 0)); renderPanel(); }).catch(() => { S.free = null; renderPanel(); });
    }
    function makeThumb(blob) {
        return new Promise(res => {
            let done = false; const v = document.createElement('video'), u = URL.createObjectURL(blob);
            const fin = x => { if (done) return; done = true; clearTimeout(tm); try { URL.revokeObjectURL(u); } catch (e) { /* ok */ } v.removeAttribute('src'); try { v.load(); } catch (e) { /* ok */ } res(x); };
            const tm = setTimeout(() => fin(null), 9000);
            v.muted = true; v.playsInline = true; v.preload = 'metadata';
            v.onloadeddata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 2); } catch (e) { fin(null); } };
            v.onseeked = () => {
                try {
                    const w = 140, h = Math.max(1, Math.round(w * (v.videoHeight || 9) / (v.videoWidth || 16)));
                    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
                    fin(c.toDataURL('image/jpeg', 0.72));
                } catch (e) { fin(null); }
            };
            v.onerror = () => fin(null);
            v.src = u;
        });
    }

    // ---- clips ------------------------------------------------------------------------------------
    function recheck() {
        const base = S.clips[0] && S.clips[0].info;
        S.clips.forEach((c, i) => { c.warn = (i > 0 && base && c.info) ? checkCompat(base, c.info) : null; });
    }
    function readyToCombine() {
        return S.clips.length >= 2 && S.clips.every(c => c.info && !c.err && !c.warn);
    }
    function onPicked(e) {
        const files = Array.from(e.target.files || []); e.target.value = '';
        if (!files.length) return;
        const room = MAX_CLIPS - S.clips.length;
        if (files.length > room) toast('Clip ' + MAX_CLIPS + ' ခုအထိပဲ ထည့်လို့ရပါတယ်');
        files.slice(0, Math.max(0, room)).forEach(f => {
            const c = { id: ++S.seq, file: f, name: f.name || ('video-' + S.seq + '.mp4'), size: f.size, info: null, err: null, warn: null, thumb: null };
            S.clips.push(c);
            analyzeFile(f).then(info => { c.info = info; }).catch(err => { c.err = (err && err.message) || 'ဖတ်လို့မရပါ'; })
                .then(() => { recheck(); renderHome(); });
            thumbChain = thumbChain.then(() => makeThumb(f)).then(t => { if (t) { c.thumb = t; renderHome(); } }).catch(() => { /* no thumbnail */ });
        });
        recheck(); renderHome(); updateFree();
    }

    // ---- rendering --------------------------------------------------------------------------------
    function renderHome() {
        const r = S.ui, n = S.clips.length;
        r.cnt.textContent = n + ' / ' + MAX_CLIPS;
        r.plus.hidden = n === 0 || n >= MAX_CLIPS;
        r.empty.hidden = n > 0; r.list.hidden = n === 0;
        r.cta.hidden = n > 0; r.panel.hidden = n === 0;
        if (n) {
            r.list.innerHTML = S.clips.map((c, i) => {
                const meta = c.info ? fmtDur(c.info.dur) + ' · ' + fmtSize(c.size) : (c.err ? fmtSize(c.size) : 'Reading… · ' + fmtSize(c.size));
                const note = c.err || c.warn;
                return `<div class="cc-row${note ? ' bad' : ''}" data-id="${c.id}"><span class="cc-no">${i + 1}</span>`
                    + `<span class="cc-th">${c.thumb ? '<img src="' + c.thumb + '" alt="">' : ICON.film}</span>`
                    + `<div class="cc-mt"><b>${esc(c.name)}</b><small>${meta}</small>${note ? '<em>' + esc(note) + '</em>' : ''}</div>`
                    + `<div class="cc-mv"><button data-a="up" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${ICON.up}</button><button data-a="down" ${i === n - 1 ? 'disabled' : ''} aria-label="Move down">${ICON.down}</button></div>`
                    + `<button class="cc-rm" data-a="rm" aria-label="Remove">${ICON.x}</button></div>`;
            }).join('');
        }
        renderPanel();
    }
    function renderPanel() {
        const r = S.ui, n = S.clips.length; if (!n) return;
        let len = 0, size = 0; S.clips.forEach(c => { size += c.size || 0; if (c.info) len += c.info.dur; });
        r.sLen.textContent = fmtDur(len); r.sSize.textContent = fmtSize(size);
        r.sFree.textContent = S.free == null ? '–' : fmtSize(S.free);
        if (!r.name.value && !S.name) { S.name = autoName(); }
        if (document.activeElement !== r.name) r.name.value = S.name;
        const reading = S.clips.some(c => !c.info && !c.err), bad = S.clips.some(c => c.err || c.warn);
        const ok = readyToCombine();
        r.go.disabled = !ok;
        r.go.textContent = ok ? 'Combine ' + n + ' clips' : (n < 2 ? 'Add at least 2 clips' : reading ? 'Reading clips…' : bad ? 'အနီရောင် clip ကို ဖယ်ပါ' : 'Add at least 2 clips');
    }

    // ---- actions ----------------------------------------------------------------------------------
    function onClick(e) {
        const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
        const a = b.getAttribute('data-a'), row = b.closest('.cc-row'), id = row ? +row.getAttribute('data-id') : 0;
        const idx = S.clips.findIndex(c => c.id === id);
        if (a === 'back' || a === 'home') requestClose();
        else if (a === 'pick') { if (S.clips.length >= MAX_CLIPS) toast('Clip ' + MAX_CLIPS + ' ခု ပြည့်ပါပြီ'); else S.ui.file.click(); }
        else if (a === 'rm' && idx >= 0) { S.clips.splice(idx, 1); recheck(); renderHome(); updateFree(); }
        else if ((a === 'up' && idx > 0) || (a === 'down' && idx >= 0 && idx < S.clips.length - 1)) {
            const j = a === 'up' ? idx - 1 : idx + 1; const t = S.clips[idx]; S.clips[idx] = S.clips[j]; S.clips[j] = t; recheck(); renderHome();
        }
        else if (a === 'go') run();
        else if (a === 'cancel') { S.cancel = true; toast('ရပ်နေပါတယ်…', 1500); }
        else if (a === 'play') playResult();
        else if (a === 'share') shareResult();
        else if (a === 'save') saveResult();
        else if (a === 'more') { S.clips = []; S.name = ''; S.ui.name.value = ''; show('home'); renderHome(); }
        else if (a === 'closeplay') closePlayer();
    }
    function sanitize(n) {
        n = String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.mp4$/i, '').trim();
        return n || autoName();
    }

    function setDots(ci, n) {
        const d = S.ui.dots; if (d.childElementCount !== n) d.innerHTML = Array.from({ length: n }, (_, i) => '<span>' + (i + 1) + '</span>').join('');
        Array.from(d.children).forEach((el, i) => {
            const k = i < ci ? 'ok' : (i === ci ? 'on' : ''); el.className = k; el.innerHTML = k === 'ok' ? ICON.check.replace('width="26" height="26"', 'width="17" height="17"') : String(i + 1);
        });
    }
    function paintProgress(p) {
        const r = S.ui, pct = Math.min(100, Math.floor(p.pct));
        r.pct.textContent = pct + '%'; r.liq.style.height = pct + '%'; r.liq.style.visibility = pct > 0 ? 'visible' : 'hidden';
        r.left.textContent = p.leftS == null ? 'calculating…' : fmtLeft(p.leftS);
        r.el.textContent = fmtDur(p.elapsed); r.by.textContent = fmtSize(p.done); r.of.textContent = 'of ' + fmtSize(p.total);
        r.sp.textContent = p.speed ? Math.round(p.speed / 1048576) + ' MB/s' : '–';
        r.cl.textContent = 'Clip ' + (p.ci + 1) + ' of ' + p.n; r.cn.textContent = S.clips[p.ci] ? S.clips[p.ci].name : '';
        r.cb.style.width = Math.min(100, p.clipPct) + '%';
        setDots(p.ci, p.n);
    }

    async function run() {
        if (S.busy || !readyToCombine()) return;
        S.busy = true; S.cancel = false; S.result = null;
        const clips = S.clips.slice(), n = clips.length, t0 = performance.now();
        const name = sanitize(S.ui.name.value || S.name);
        let wake = null;
        show('busy'); paintProgress({ pct: 0, leftS: null, elapsed: 0, done: 0, total: 0, speed: 0, ci: 0, n, clipPct: 0 });
        try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* optional */ }
        try {
            await removeOut();                                                   // old output of an earlier run
            const plan = buildPlan(clips.map(c => c.info));
            paintProgress({ pct: 0, leftS: null, elapsed: 0, done: 0, total: plan.total, speed: 0, ci: 0, n, clipPct: 0 });
            let last = { t: t0, d: 0 }, ema = 0;
            const files = clips.map(c => c.file), cache = { p: null };
            const flush = () => {
                rafId = 0; const p = cache.p; if (!p) return;
                const now = performance.now(), dt = (now - last.t) / 1000;
                if (dt >= 0.4) { const inst = (p.done - last.d) / dt; ema = ema ? ema * 0.6 + inst * 0.4 : inst; last = { t: now, d: p.done }; }
                const rem = p.total - p.done;
                paintProgress({ pct: p.total ? p.done / p.total * 100 : 100, leftS: ema > 0 ? rem / ema : null, elapsed: (now - t0) / 1000, done: p.done, total: p.total, speed: ema, ci: p.ci, n, clipPct: p.clipTotal ? p.clipDone / p.clipTotal * 100 : 100 });
            };
            const out = await writeOutput(plan, files, p => { cache.p = p; if (!rafId) rafId = requestAnimationFrame(flush); }, () => S.cancel);
            cache.p = { done: plan.total, total: plan.total, ci: n - 1, clipDone: 1, clipTotal: 1 }; flush();
            let len = 0; clips.forEach(c => { len += c.info.dur; });
            S.result = { blob: out.blob, mode: out.mode, name: name + '.mp4', size: out.blob.size, len, n, secs: Math.max(1, Math.round((performance.now() - t0) / 1000)) };
            lsSet(LS_COUNTER, String(parseInt(lsGet(LS_COUNTER) || '0', 10) + 1));
            showDone();
        } catch (err) {
            if (err === CANCEL) { toast('Combine ကို ရပ်လိုက်ပါပြီ'); }
            else toast('Combine မအောင်မြင်ပါ: ' + ((err && err.message) || err), 7000);
            show('home'); renderHome();
        } finally {
            S.busy = false; if (wake) { try { wake.release(); } catch (e) { /* ok */ } } updateFree();
        }
    }

    function showDone() {
        const r = S.ui, R = S.result;
        r.rn.textContent = R.name; r.dc.textContent = R.n; r.dl.textContent = fmtDur(R.len); r.dz.textContent = fmtSize(R.size);
        r.took.textContent = 'Done in ' + R.secs + ' s'; r.rth.hidden = true;
        r.rs.textContent = 'Save ကိုနှိပ်ပြီး ဖုန်းထဲသိမ်းပါ';
        show('done');
        makeThumb(R.blob).then(t => { if (t && S.result === R) { r.rth.src = t; r.rth.hidden = false; } });
    }

    // ---- result: play / share / save --------------------------------------------------------------
    function resultFile() {
        const R = S.result; if (!R) return null;
        return (typeof File === 'function') ? new File([R.blob], R.name, { type: 'video/mp4' }) : R.blob;
    }
    function playResult() {
        const R = S.result; if (!R) return;
        closePlayer(); const url = URL.createObjectURL(R.blob), p = S.ui.player;
        p.innerHTML = '<video controls playsinline autoplay></video><button class="cc-btn" data-a="closeplay">Close</button>';
        const v = p.querySelector('video'); v.src = url; p._url = url; p.hidden = false;
        v.onerror = () => toast('ဒီ browser မှာ ဒီ video ကို ဖွင့်မရပါ — Save လုပ်ပြီး Gallery မှာ ကြည့်ပါ', 6000);
    }
    function closePlayer() {
        const p = S.ui.player; if (!p || p.hidden) return;
        const v = p.querySelector('video'); if (v) { try { v.pause(); } catch (e) { /* ok */ } v.removeAttribute('src'); try { v.load(); } catch (e) { /* ok */ } }
        if (p._url) { try { URL.revokeObjectURL(p._url); } catch (e) { /* ok */ } p._url = null; }
        p.hidden = true; p.innerHTML = '';
    }
    async function shareResult() {
        const f = resultFile(); if (!f) return;
        try {
            if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: S.result.name });
            else toast('ဒီ browser မှာ Share မရပါ — Save to phone ကို သုံးပါ', 5000);
        } catch (e) { if (!e || e.name !== 'AbortError') toast('Share မရပါ: ' + ((e && e.message) || e) + ' — Save to phone ကို သုံးပါ', 6000); }
    }
    // Same download approach as the Recap tab: fresh blob URL per tap, link kept in the DOM, revoked late.
    async function saveResult() {
        const R = S.result; if (!R) return;
        if (typeof window.showSaveFilePicker === 'function') {
            try {
                const h = await window.showSaveFilePicker({ suggestedName: R.name, types: [{ description: 'MP4 video', accept: { 'video/mp4': ['.mp4'] } }] });
                const w = await h.createWritable(); await R.blob.stream().pipeTo(w); toast('သိမ်းပြီးပါပြီ ✓'); return;
            } catch (e) { if (e && e.name === 'AbortError') return; /* otherwise fall back to a normal download */ }
        }
        try {
            const u = URL.createObjectURL(R.blob), a = document.createElement('a');
            a.href = u; a.download = R.name; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click();
            setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 600000);
            toast('Download စတင်ပါပြီ (' + fmtSize(R.size) + ') — Downloads ထဲမှာ ကြည့်ပါ', 6000);
        } catch (err) {
            toast('Download မရပါ: ' + ((err && err.message) || err) + ' — Share ကို စမ်းကြည့်ပါ', 7000);
            try { window.open(URL.createObjectURL(R.blob), '_blank'); } catch (e2) { /* nothing else to try */ }
        }
    }

    // ---- open / close (phone Back button closes it too) -------------------------------------------
    function open() {
        if (!root) buildRoot();
        root.hidden = false;
        if (S.screen !== 'busy' && S.screen !== 'done') show('home');
        if (!S.pushed) { try { history.pushState({ cc: 1 }, ''); S.pushed = true; } catch (e) { /* no history */ } }
        renderHome(); updateFree();
    }
    function hide() { if (root) { closePlayer(); root.hidden = true; } }
    function requestClose() {
        if (S.busy && !window.confirm('Combine လုပ်နေဆဲပါ — ရပ်ပြီး ထွက်မလား?')) return;
        if (S.busy) S.cancel = true;
        if (S.pushed) { try { history.back(); return; } catch (e) { S.pushed = false; } }
        hide();
    }
    function onPop() {
        if (!root || root.hidden) { S.pushed = false; return; }
        S.pushed = false;
        if (S.busy && !window.confirm('Combine လုပ်နေဆဲပါ — ရပ်ပြီး ထွက်မလား?')) { try { history.pushState({ cc: 1 }, ''); S.pushed = true; } catch (e) { /* ok */ } return; }
        if (S.busy) S.cancel = true;
        hide();
    }

    window.CombineClips = { open, close: requestClose };
    window.addEventListener('combineclips:open', open);
    setTimeout(() => { if (!S.busy) removeOut(); }, 4000);                    // leftover output from an earlier visit
})();
