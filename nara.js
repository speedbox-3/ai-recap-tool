// ============================================================================
// nara.js — Browser Port for Nara Mini v1 (Offline Myanmar ONNX TTS)
// Model: YeeNyunn/nara-mini-v1 (mirror: amkyawdev/nara-mini-v1-voices) [Apache-2.0]
// Exposes window.NaraTTS matching recap-studio.js & tts-voice-picker.js
// ============================================================================
(function (global) {
  'use strict';

  const VOICES = [
    ['shoon', 'Shoon'],
    ['thazin', 'Thazin'],
    ['ko-banyar', 'Ko Banyar'],
    ['htet-myat', 'Htet Myat']
  ];

  const SIZE_MB = 181;
  const CACHE_NAME = 'nara-mini-v1-voices';
  const SAMPLE_RATE = 24000;
  const PREVIEW_TEXT = 'မင်္ဂလာပါ။ ဒီအသံနဲ့ ဇာတ်လမ်းအကျဉ်းကို ပြောပြပါမယ်။';

  const MODEL_MIRRORS = [
    'https://huggingface.co/amkyawdev/nara-mini-v1-voices/resolve/main/onnx',
    'https://huggingface.co/YeeNyunn/nara-mini-v1/resolve/main/onnx'
  ];

  const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js';
  const FILES = ['voice.json', 'encoder.onnx', 'decoder.onnx'];

  const state = {
    ortLoaded: false,
    backend: '',
    activeId: '',
    voiceMeta: null,
    encSession: null,
    decSession: null
  };

  const cacheKey = (id, file) => `https://nara.local/onnx/${id}/${file}`;

  function nameOf(id) {
    const hit = VOICES.find(([v]) => v === id);
    return hit ? hit[1] : String(id || '');
  }

  // ---------------- 1. Cache API Storage ----------------
  async function openVoiceCache() {
    if (!('caches' in global)) throw new Error('Cache API is not supported in this browser');
    return caches.open(CACHE_NAME);
  }

  async function isCached(id) {
    try {
      const cache = await openVoiceCache();
      const hits = await Promise.all(FILES.map(f => cache.match(cacheKey(id, f))));
      return hits.every(Boolean);
    } catch {
      return false;
    }
  }

  async function remove(id) {
    const cache = await openVoiceCache();
    await Promise.all(FILES.map(f => cache.delete(cacheKey(id, f))));
    if (state.activeId === id) {
      await releaseSessions();
    }
  }

  async function fetchWithMirrors(id, file) {
    let lastErr = null;
    for (const base of MODEL_MIRRORS) {
      try {
        const res = await fetch(`${base}/${id}/${file}`, { mode: 'cors' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error(`Failed to fetch ${file}`);
  }

  async function download(id, onProgress) {
    if (!VOICES.some(([v]) => v === id)) throw new Error(`Unknown Nara voice: ${id}`);
    const cache = await openVoiceCache();
    const totalExpected = SIZE_MB * 1024 * 1024;
    let downloadedBytes = 0;

    for (const file of FILES) {
      if (await cache.match(cacheKey(id, file))) continue;
      if (onProgress) onProgress(`Downloading ${nameOf(id)} (${file})...`, Math.min(99, Math.round((downloadedBytes / totalExpected) * 100)));

      const res = await fetchWithMirrors(id, file);
      if (!res.body || !res.body.getReader) {
        const buf = await res.arrayBuffer();
        downloadedBytes += buf.byteLength;
        await cache.put(cacheKey(id, file), new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } }));
        continue;
      }

      const reader = res.body.getReader();
      const chunks = [];
      let fileBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        fileBytes += value.byteLength;
        downloadedBytes += value.byteLength;
        if (onProgress) {
          const pct = Math.min(99, Math.round((downloadedBytes / totalExpected) * 100));
          onProgress(`${nameOf(id)} · ${file} (${(downloadedBytes / 1048576).toFixed(1)} MB)`, pct);
        }
      }

      const merged = new Uint8Array(fileBytes);
      let off = 0;
      for (const c of chunks) { merged.set(c, off); off += c.byteLength; }

      const mime = file.endsWith('.json') ? 'application/json' : 'application/octet-stream';
      await cache.put(cacheKey(id, file), new Response(merged.buffer, { headers: { 'Content-Type': mime } }));
    }

    if (onProgress) onProgress(`✓ ${nameOf(id)} ready offline`, 100);
  }

  // ---------------- 2. ONNX Runtime Web Loader ----------------
  function getThreads() {
    const raw = parseInt((() => { try { return localStorage.getItem('neoyangon_nara_threads'); } catch { return ''; } })() || '2', 10);
    const max = navigator.hardwareConcurrency || 4;
    return global.crossOriginIsolated ? Math.max(1, Math.min(raw || 2, max)) : 1;
  }

  async function ensureOrt(onStatus) {
    if (global.ort && global.ort.InferenceSession) {
      state.ortLoaded = true;
      return global.ort;
    }
    if (onStatus) onStatus('Loading ONNX Runtime Web...');
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = ORT_CDN;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Failed to load onnxruntime-web CDN'));
      document.head.appendChild(s);
    });
    if (!global.ort) throw new Error('onnxruntime-web failed to initialize');
    global.ort.env.wasm.numThreads = getThreads();
    state.ortLoaded = true;
    return global.ort;
  }

  async function checkEngine(onStatus) {
    const ort = await ensureOrt(onStatus);
    const hasGpu = typeof navigator !== 'undefined' && !!navigator.gpu;
    const threads = ort.env.wasm.numThreads || 1;
    state.backend = hasGpu ? `webgpu / wasm (${threads}t)` : `wasm (${threads} thread${threads > 1 ? 's' : ''})`;
    return state.backend;
  }

  async function releaseSessions() {
    try { await state.encSession?.release?.(); } catch {}
    try { await state.decSession?.release?.(); } catch {}
    state.encSession = null;
    state.decSession = null;
    state.voiceMeta = null;
    state.activeId = '';
  }

  async function prepare(id, onStatus) {
    if (state.activeId === id && state.encSession && state.decSession) return;
    await releaseSessions();
    const ort = await ensureOrt(onStatus);

    if (!(await isCached(id))) {
      await download(id, onStatus);
    }

    if (onStatus) onStatus(`Loading ${nameOf(id)} ONNX models...`);
    const cache = await openVoiceCache();
    const [metaRes, encRes, decRes] = await Promise.all([
      cache.match(cacheKey(id, 'voice.json')),
      cache.match(cacheKey(id, 'encoder.onnx')),
      cache.match(cacheKey(id, 'decoder.onnx'))
    ]);
    if (!metaRes || !encRes || !decRes) throw new Error('Cached voice pack incomplete');

    const [voiceMeta, encBuf, decBuf] = await Promise.all([
      metaRes.json(),
      encRes.arrayBuffer(),
      decRes.arrayBuffer()
    ]);

    const eps = typeof navigator !== 'undefined' && navigator.gpu ? ['webgpu', 'wasm'] : ['wasm'];
    const opts = { executionProviders: eps, graphOptimizationLevel: 'all' };

    state.encSession = await ort.InferenceSession.create(encBuf, opts);
    state.decSession = await ort.InferenceSession.create(decBuf, opts);
    state.voiceMeta = voiceMeta;
    state.activeId = id;
    if (onStatus) onStatus(`✓ ${nameOf(id)} ready`);
  }

  // ---------------- 3. Burmese Text Normalization & Symbol Mapping ----------------
  const MM_DIGITS = { '၀': '0', '၁': '1', '၂': '2', '၃': '3', '၄': '4', '၅': '5', '၆': '6', '၇': '7', '၈': '8', '၉': '9' };
  const MM_NUM_WORDS = ['သုည', 'တစ်', 'နှစ်', 'သုံး', 'လေး', 'ငါး', 'ခြောက်', 'ခုနစ်', 'ရှစ်', 'ကိုး'];

  function normalizeBurmeseText(text) {
    let s = String(text || '').trim();
    // Convert Myanmar digits to spoken words digit-by-digit / basic numbers
    s = s.replace(/[၀-၉]+/g, m =>
      [...m].map(ch => MM_NUM_WORDS[Number(MM_DIGITS[ch])] || ch).join(' ')
    );
    s = s.replace(/။/g, '. ').replace(/၊/g, ', ').replace(/\s+/g, ' ').trim();
    return s;
  }

  function mapTextToTokenIds(text, meta) {
    const vocab = meta.vocab || meta.symbols || meta.symbol_to_id || {};
    const norm = normalizeBurmeseText(text);
    const ids = [0]; // SOS / pad token
    const padId = vocab['<pad>'] ?? vocab[' '] ?? 0;

    for (const ch of norm) {
      if (vocab[ch] !== undefined) {
        ids.push(vocab[ch]);
      } else if (vocab[ch.toLowerCase()] !== undefined) {
        ids.push(vocab[ch.toLowerCase()]);
      } else if (/\s/.test(ch)) {
        ids.push(padId);
      }
    }
    ids.push(0); // EOS / pad token
    return BigInt64Array.from(ids.map(n => BigInt(n)));
  }

  function selectStyleVector(tokenCount, meta) {
    const styles = meta.styles || meta.style_vectors || meta.style;
    if (!styles || !styles.length) return new Float32Array(256);
    const bins = meta.length_bins || meta.bins || [15, 35, 65, 105, 155, 220, 320];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < Math.min(styles.length, bins.length); i++) {
      const d = Math.abs(tokenCount - bins[i]);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    const vec = Array.isArray(styles[bestIdx][0]) ? styles[bestIdx][0] : styles[bestIdx];
    return Float32Array.from(vec);
  }

  function floatToPcm16Buffer(f32) {
    const pcm = new Int16Array(f32.length);
    for (let i = 0; i < f32.length; i++) {
      const v = Math.max(-1, Math.min(1, f32[i]));
      pcm[i] = v < 0 ? v * 32768 : v * 32767;
    }
    return pcm.buffer;
  }

  // ---------------- 4. Synthesis (Local ONNX + Optional Nara Cloud Fallback) ----------------
  async function synth(text) {
    const clean = String(text || '').trim();
    if (!clean) throw new Error('Empty text');

    // Optional Cloud API fallback if user configured neoyangon_nara_api_key
    const apiKey = (() => { try { return localStorage.getItem('neoyangon_nara_api_key') || ''; } catch { return ''; } })();
    if (!state.encSession && apiKey) {
      const voice = state.activeId || 'shoon';
      const res = await fetch(`https://naraaudio.app/api/v1/text-to-speech/${encodeURIComponent(voice)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'nara-mini-1', text: clean })
      });
      if (!res.ok) throw new Error(`Nara API HTTP ${res.status}`);
      const ctx = new (global.AudioContext || global.webkitAudioContext)();
      try {
        const ab = await ctx.decodeAudioData(await res.arrayBuffer());
        return { pcmBuffer: floatToPcm16Buffer(ab.getChannelData(0)), sampleRate: ab.sampleRate };
      } finally {
        try { await ctx.close(); } catch {}
      }
    }

    if (!state.encSession || !state.decSession || !state.voiceMeta) {
      throw new Error('Nara voice not prepared — call NaraTTS.prepare(id) first');
    }

    const ort = global.ort;
    const tokenIds = mapTextToTokenIds(clean, state.voiceMeta);
    const styleVec = selectStyleVector(tokenIds.length, state.voiceMeta);

    // Build encoder feeds dynamically based on ONNX inputNames
    const encFeeds = {};
    for (const name of state.encSession.inputNames) {
      if (/token|input_id/i.test(name)) {
        encFeeds[name] = new ort.Tensor('int64', tokenIds, [1, tokenIds.length]);
      } else if (/style|ref/i.test(name)) {
        encFeeds[name] = new ort.Tensor('float32', styleVec, [1, styleVec.length]);
      } else if (/speed/i.test(name)) {
        encFeeds[name] = new ort.Tensor('float32', Float32Array.from([1.0]), [1]);
      }
    }

    const encOut = await state.encSession.run(encFeeds);

    // Wire encoder outputs -> decoder inputs dynamically
    const decFeeds = {};
    for (const name of state.decSession.inputNames) {
      if (encOut[name]) {
        decFeeds[name] = encOut[name];
      } else if (/style|ref/i.test(name)) {
        decFeeds[name] = new ort.Tensor('float32', styleVec, [1, styleVec.length]);
      } else {
        const matchKey = Object.keys(encOut).find(k => k.toLowerCase().includes(name.toLowerCase()));
        if (matchKey) decFeeds[name] = encOut[matchKey];
      }
    }

    const decOut = await state.decSession.run(decFeeds);
    const firstOut = decOut[state.decSession.outputNames[0]];
    const audioF32 = firstOut.data;

    return {
      pcmBuffer: floatToPcm16Buffer(audioF32),
      sampleRate: SAMPLE_RATE
    };
  }

  async function preview(id, onStatus) {
    await prepare(id, onStatus);
    return synth(PREVIEW_TEXT);
  }

  global.NaraTTS = {
    voices: VOICES,
    sizeMB: SIZE_MB,
    nameOf,
    isCached,
    download,
    remove,
    checkEngine,
    prepare,
    synth,
    preview
  };
})(window);