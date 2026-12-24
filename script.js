// =============================================================
// NEO-YANGON 2026 TTS ENGINE — script.js
// Multi API Key rotation + Multi TTS Model rotation + Glossary
// =============================================================

// ---- DOM Element Cache ----
const textInput = document.getElementById('textInput');
const charCount = document.getElementById('charCount');
const clearBtn = document.getElementById('clearBtn');
const generateBtn = document.getElementById('generateBtn');
const stopGenerateBtn = document.getElementById('stopGenerateBtn');
const promptBtns = document.querySelectorAll('.prompt-btn');
const voiceSelect = document.getElementById('voiceSelect');
const voiceInfo = document.getElementById('voiceInfo');
const speedSlider = document.getElementById('speedSlider');
const speedVal = document.getElementById('speedVal');
const clarityBoostBtn = document.getElementById('clarityBoostBtn');
const clarityStatus = document.getElementById('clarityStatus');
const spatial3dBtn = document.getElementById('spatial3dBtn');
const spatialStatus = document.getElementById('spatialStatus');

const visualizer = document.getElementById('visualizer');
const visSpectrumBtn = document.getElementById('visSpectrumBtn');
const visWaveBtn = document.getElementById('visWaveBtn');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingMainText = document.getElementById('loadingMainText');
const loadingSubText = document.getElementById('loadingSubText');
const chunkProgressBarContainer = document.getElementById('chunkProgressBarContainer');
const chunkProgressBar = document.getElementById('chunkProgressBar');

const audioPlayer = document.getElementById('audioPlayer');
const customControls = document.getElementById('customControls');
const playPauseBtn = document.getElementById('playPauseBtn');
const progressTrack = document.getElementById('progressTrack');
const progressBar = document.getElementById('progressBar');
const timeCurrent = document.getElementById('timeCurrent');
const timeTotal = document.getElementById('timeTotal');
const downloadBtn = document.getElementById('downloadBtn');
const statusText = document.getElementById('statusText');

// Key / Model manager DOM
const apiKeysInput = document.getElementById('apiKeysInput');
const modelsInput = document.getElementById('modelsInput');
const saveKeysModelsBtn = document.getElementById('saveKeysModelsBtn');
const saveStatusMsg = document.getElementById('saveStatusMsg');
const keyCountBadge = document.getElementById('keyCountBadge');
const modelBadge = document.getElementById('modelBadge');
const toggleKeyPanelBtn = document.getElementById('toggleKeyPanelBtn');
const keyPanelBody = document.getElementById('keyPanelBody');

// Theme
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeLabel = document.getElementById('themeLabel');

// Glossary
const glossaryEnabledChk = document.getElementById('glossaryEnabledChk');
const glossaryTermInput = document.getElementById('glossaryTermInput');
const glossaryReplInput = document.getElementById('glossaryReplInput');
const glossaryAddBtn = document.getElementById('glossaryAddBtn');
const glossaryList = document.getElementById('glossaryList');
// Translator tab's copy of the Global Memory / Glossary panel — same underlying list
const transGlossaryEnabledChk = document.getElementById('transGlossaryEnabledChk');
const transGlossaryTermInput = document.getElementById('transGlossaryTermInput');
const transGlossaryReplInput = document.getElementById('transGlossaryReplInput');
const transGlossaryAddBtn = document.getElementById('transGlossaryAddBtn');
const transGlossaryList = document.getElementById('transGlossaryList');

// ---- State & Web Audio API Variables ----
let audioCtx;
let analyser;
let audioSource;
let clarityFilterNode;
let reverbWetNode;
let animationFrameId;

let currentAudioBlob = null;
let currentAudioObjectUrl = null; // tracks the last blob: URL handed to audioPlayer.src so we can revoke it (see handleSynthesizeAudio)
let isGenerating = false;
let ttsAborted = false;
let activeTtsControllers = [];
let TTS_CHUNK_TIMEOUT_SEC = 60;
let TTS_WORKERS = 3, TTS_MAX_RETRIES = 3, TTS_CHUNK_CHARS = 1200; // set from the Text-to-Speech tab by readTtsSettings() // per-chunk network timeout for the TTS engine — previously unbounded (see synthesizeChunk)
let visualizerMode = 'spectrum';
let clarityBoostActive = true;
let cyberReverbActive = false;

// ---- Default TTS Voice Presets ----
const VOICES = [
    { id: "edge:my-MM-ThihaNeural", name: "Thiha (ကျား) · Edge TTS", detail: "မြန်မာ အမျိုးသားအသံ — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    { id: "edge:my-MM-NilarNeural", name: "Nilar (မ) · Edge TTS", detail: "မြန်မာ အမျိုးသမီးအသံ — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    // Edge preset voices: the SAME Microsoft voice (Thiha / Nilar) with its pitch (Hz) and speed (%) shifted. id = edge:<voice>@<pitchHz>,<rate%>
    { id: "edge:my-MM-ThihaNeural@-20,-5", name: "သီဟ · အသံနက် · Edge TTS", detail: "Thiha အသံကို နိမ့်ပြီး နည်းနည်း နှေးအောင် ချိန်ထားသည် — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    { id: "edge:my-MM-ThihaNeural@15,5", name: "သီဟ · အသံပါး · Edge TTS", detail: "Thiha အသံကို မြင့်ပြီး နည်းနည်း မြန်အောင် ချိန်ထားသည် — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    { id: "edge:my-MM-ThihaNeural@-8,-12", name: "သီဟ · တည်ငြိမ် · Edge TTS", detail: "Thiha အသံကို တည်ငြိမ်နှေးကွေးအောင် ချိန်ထားသည် — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    { id: "edge:my-MM-NilarNeural@-10,-5", name: "နီလာ · အသံနူး · Edge TTS", detail: "Nilar အသံကို နူးညံ့အောင် ချိန်ထားသည် — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    { id: "edge:my-MM-NilarNeural@15,5", name: "နီလာ · အသံကြည် · Edge TTS", detail: "Nilar အသံကို မြင့်ပြီး နည်းနည်း မြန်အောင် ချိန်ထားသည် — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    { id: "edge:my-MM-NilarNeural@0,-12", name: "နီလာ · တည်ငြိမ် · Edge TTS", detail: "Nilar အသံကို တည်ငြိမ်နှေးကွေးအောင် ချိန်ထားသည် — Microsoft Edge (အခမဲ့၊ Gemini key မလို)" },
    { id: "Puck", name: "Puck (Upbeat & Energetic)", detail: "တက်ကြွပြီး ကြည်လင်သော အသံ (Energetic, high clarity)" },
    { id: "Charon", name: "Charon (Informative News)", detail: "သတင်းထုတ်ပြန်ချက်နှင့် တည်ငြိမ်သောအသံ (Clear news tone)" },
    { id: "Kore", name: "Kore (Firm & Direct)", detail: "ပြတ်သားပြီး အာဏာရှိသောအသံ (Direct & authoritative)" },
    { id: "Fenrir", name: "Fenrir (Dynamic Sci-Fi)", detail: "ဆိုက်ဘာပန့်ခ် စတိုင်လ် အားကောင်းသောအသံ (High dynamic range)" },
    { id: "Zephyr", name: "Zephyr (Smooth & Bright)", detail: "ချောမွေ့ပြီး သာယာသော အသံ (Smooth, bright tone)" },
    { id: "Leda", name: "Leda (Youthful & Casual)", detail: "ငယ်ရွယ်ပြီး လွတ်လပ်သော အသံ (Youthful, casual style)" },
    { id: "Aoede", name: "Aoede (Breezy & Warm)", detail: "နွေးထွေးပြီး ငြိမ့်ညောင်းသောအသံ (Relaxed & smooth)" },
    { id: "Algieba", name: "Algieba (Deep Resonant)", detail: "နက်ရှိုင်းပြီး တည်ငြိမ်သော အသံ (Deep, resonant tone)" }
];

// Default model list. gemini-2.5-flash-preview-tts / gemini-2.5-pro-preview-tts are the
// long-standing stable Gemini TTS IDs; gemini-3.1-flash-tts-preview is a newer streaming-
// capable TTS preview model. Model availability/naming can change and depends on what your
// key has access to — add or remove IDs (one per line) in the "TTS Model List" box in the
// UI at any time; rotation works across however many you list. If a model 404s for your
// key, just delete it from the list rather than relying on this default.
const DEFAULT_MODELS = [
    "gemini-2.5-flash-preview-tts",
    "gemini-2.5-pro-preview-tts",
    "gemini-3.1-flash-tts-preview"
];

// =============================================================
// LocalStorage-backed Key / Model / Glossary / Theme managers
// =============================================================
const LS_KEYS = 'neoyangon_gemini_keys';
const LS_KEY_IDX = 'neoyangon_key_idx';
const LS_MODELS = 'neoyangon_tts_models';
const LS_MODEL_IDX = 'neoyangon_model_idx';
const LS_GLOSSARY = 'neoyangon_glossary';
const LS_GLOSSARY_ENABLED = 'neoyangon_glossary_enabled';
const LS_CONTEXT_MEMORY = 'neoyangon_context_memory';
const LS_CONTEXT_MEMORY_ENABLED = 'neoyangon_context_memory_enabled';
const LS_THEME = 'neoyangon_theme';

function parseListInput(raw) {
    return raw.split(/[\n,]/).map(s => s.trim()).filter(Boolean);
}

// Safe localStorage helpers — in Safari private-mode / storage-disabled environments,
// every localStorage.getItem/setItem call throws, which previously took down the whole
// DOMContentLoaded init chain with no visible error and left the app completely unusable.
// These wrappers catch that: reads fall back to null (same as a missing key), writes
// silently no-op — the app keeps working for the current session, just without persistence.
function safeLsGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}
function safeLsSet(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
}

function getKeys() {
    return parseListInput(safeLsGet(LS_KEYS) || '');
}
function getModels() {
    const stored = safeLsGet(LS_MODELS);
    if (stored === null) return DEFAULT_MODELS.slice();
    const list = parseListInput(stored);
    return list.length ? list : DEFAULT_MODELS.slice();
}
function getIndex(key, len) {
    let idx = parseInt(safeLsGet(key) || '0', 10);
    if (isNaN(idx) || len === 0) idx = 0;
    return idx % Math.max(len, 1);
}
function setIndex(key, idx, len) {
    safeLsSet(key, String(len > 0 ? (idx % len) : 0));
}

function updateBadges() {
    const keys = getKeys();
    const models = getModels();
    keyCountBadge.textContent = keys.length;
    const mIdx = getIndex(LS_MODEL_IDX, models.length);
    modelBadge.textContent = models[mIdx] ? models[mIdx].replace('gemini-', '').replace('-preview-tts', '') : '-';
}

function loadKeysModelsIntoInputs() {
    apiKeysInput.value = (safeLsGet(LS_KEYS) || '').split(',').join('\n').trim();
    const storedModels = safeLsGet(LS_MODELS);
    modelsInput.value = storedModels ? parseListInput(storedModels).join('\n') : DEFAULT_MODELS.join('\n');
    updateBadges();
}

saveKeysModelsBtn.addEventListener('click', () => {
    safeLsSet(LS_KEYS, apiKeysInput.value.trim());
    safeLsSet(LS_MODELS, modelsInput.value.trim());
    setIndex(LS_KEY_IDX, 0, getKeys().length);
    setIndex(LS_MODEL_IDX, 0, getModels().length);
    updateBadges();
    saveStatusMsg.textContent = 'သိမ်းပြီးပါပြီ ✓';
    setTimeout(() => { saveStatusMsg.textContent = ''; }, 2500);
});

toggleKeyPanelBtn.addEventListener('click', () => {
    keyPanelBody.classList.toggle('hidden');
    const icon = toggleKeyPanelBtn.querySelector('i');
    icon.classList.toggle('fa-chevron-down');
    icon.classList.toggle('fa-chevron-up');
});

// =============================================================
// B13: session-level key health, shared by every Gemini picker below.
//  - 401/403 or a "key not valid" 400  -> key is blacklisted for this page session
//  - 429                               -> key sits out for its Retry-After (default 60s). If it gets a 429 AGAIN once that rest is over,
//                                         it sits out 12 minutes; a 429 after THAT marks it "out of quota for today" (until the daily quota
//                                         resets at midnight Pacific time). Any successful response clears the count. (Session only.)
// next()/advance() skip unhealthy keys. If EVERY key is unhealthy the filter is ignored so the
// app never deadlocks. Detected by watching responses to Gemini requests (no call-site changes).
const keyBlacklist = new Set();
const keyCooldownUntil = new Map();
const keyStrikes = new Map();         // key -> { n: number of 429 "rounds", t: time of the last one }
const keyExhaustedUntil = new Map();  // key -> time until which the key counts as out of quota for today
const KEY_REST_SHORT_MS = 60 * 1000, KEY_REST_LONG_MS = 12 * 60 * 1000, KEY_STRIKE_FORGET_MS = 30 * 60 * 1000;
function keyExhaustedToday(key) {
    const until = keyExhaustedUntil.get(key);
    return !!(until && until > Date.now());
}
function isKeyHealthy(key) {
    if (keyBlacklist.has(key)) return false;
    if (keyExhaustedToday(key)) return false;
    const until = keyCooldownUntil.get(key);
    return !(until && until > Date.now());
}
// Milliseconds until the daily quota resets (midnight, Pacific time).
function msUntilPacificMidnight() {
    try {
        const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date());
        const get = type => parseInt((parts.find(x => x.type === type) || {}).value, 10) || 0;
        const secs = (get('hour') % 24) * 3600 + get('minute') * 60 + get('second');
        return Math.max(60 * 1000, (86400 - secs) * 1000);
    } catch (e) { return 6 * 3600 * 1000; }
}
// A 429 came back for this key.
function noteKey429(key, retryAfterHeader) {
    const now = Date.now(), restUntil = keyCooldownUntil.get(key) || 0;
    // a request that was already on its way while the key started resting is not a new "round" — ignore it
    if (restUntil > now) return;
    let st = keyStrikes.get(key);
    if (!st || now - st.t > KEY_STRIKE_FORGET_MS) st = { n: 0, t: now };
    st.n++; st.t = now; keyStrikes.set(key, st);
    if (st.n === 1) {
        const ra = parseFloat(retryAfterHeader);
        keyCooldownUntil.set(key, now + (isFinite(ra) && ra > 0 ? ra * 1000 : KEY_REST_SHORT_MS));
    } else if (st.n === 2) {
        keyCooldownUntil.set(key, now + KEY_REST_LONG_MS);
        console.warn(`Gemini key …${key.slice(-4)} → 429 ထပ်ရပြန်လို့ ၁၂ မိနစ် နားထားပါသည်`);
    } else {
        const ms = msUntilPacificMidnight();
        keyExhaustedUntil.set(key, now + ms);
        keyCooldownUntil.set(key, now + ms);
        console.warn(`Gemini key …${key.slice(-4)} → ဒီနေ့ quota ကုန်ပြီ အဖြစ် မှတ်ထားပါသည်`);
    }
}
// true when every key is either invalid or out of quota for today (and at least one is out of quota)
function geminiQuotaGone() {
    const keys = getKeys();
    return keys.length > 0 && keys.every(k => keyBlacklist.has(k) || keyExhaustedToday(k)) && keys.some(keyExhaustedToday);
}
// If every usable key is resting, wait (checking once a second so Stop still works) until the first one is back.
async function waitForHealthyKey(isAborted, say) {
    let told = false;
    while (!isAborted()) {
        const keys = getKeys();
        if (!keys.length || keys.some(isKeyHealthy)) return;
        const resting = keys.filter(k => !keyBlacklist.has(k) && !keyExhaustedToday(k));
        if (!resting.length) return; // nothing will come back on its own (all invalid / out of quota)
        if (!told) {
            const secs = Math.max(1, Math.ceil((Math.min(...resting.map(k => keyCooldownUntil.get(k) || 0)) - Date.now()) / 1000));
            say(`Key အားလုံး ခဏနားနေပါသည် — ~${secs} စက္ကန့် စောင့်ပြီး ဆက်လုပ်ပါမည်`);
            told = true;
        }
        await sleep(1000);
    }
}
function pickHealthyKeyIdx(keys, startIdx) {
    for (let d = 0; d < keys.length; d++) {
        const idx = (startIdx + d) % keys.length;
        if (isKeyHealthy(keys[idx])) return idx;
    }
    return startIdx % keys.length;
}
(function installGeminiKeyHealthWatcher() {
    if (typeof window.fetch !== 'function' || window.__keyHealthWatcher) return;
    window.__keyHealthWatcher = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
        const res = await origFetch(input, init);
        try {
            const url = typeof input === 'string' ? input : (input && input.url) || '';
            if (url.includes('generativelanguage.googleapis.com')) {
                const m = url.match(/[?&]key=([^&]+)$/) || url.match(/[?&]key=([^&]+)/);
                const key = m ? decodeURIComponent(m[1]) : null;
                if (key) {
                    if (res.status === 401 || res.status === 403) {
                        keyBlacklist.add(key);
                        console.warn(`Gemini key …${key.slice(-4)} → HTTP ${res.status}: ဒီ session အတွက် ဖယ်ထားပါသည်`);
                    } else if (res.status === 429) {
                        noteKey429(key, res.headers.get('retry-after'));
                    } else if (res.ok) {
                        keyStrikes.delete(key); // a good answer: forget earlier 429s for this key
                    } else if (res.status === 400) {
                        const body = await res.clone().text();
                        if (/API_KEY_INVALID|API key not valid/i.test(body)) keyBlacklist.add(key);
                    }
                }
            }
        } catch (e) { /* health tracking must never break a request */ }
        return res;
    };
})();

// Shared round-robin "key + model" credential picker factory.
// Used by the TTS engine, Translator, AI Timestamp Fix / AI SRT Format, and Recap Studio —
// four tabs that each previously hand-copied an almost-identical next*/advance* pair (5
// copies total counting Transcribe's differently-shaped provider pool). Each tab keeps its
// own model list + model-index localStorage pointer, but all rotate across the same shared
// Gemini API key pool (LS_KEY_IDX). Consolidating here means a fix only has to happen once.
// advance() returns null when the key pool is empty (e.g. cleared mid-run) so callers can
// stop retrying instead of looping on undefined key/model.
function makeGeminiCredentialPicker(modelIdxKey, getModelsFn, noKeyMsg) {
    function next() {
        const keys = getKeys();
        const models = getModelsFn();
        if (keys.length === 0) throw new Error(noKeyMsg);

        const keyIdx = pickHealthyKeyIdx(keys, getIndex(LS_KEY_IDX, keys.length));
        const modelIdx = getIndex(modelIdxKey, models.length);

        // advance pointers for the NEXT call (round-robin across every request)
        setIndex(LS_KEY_IDX, keyIdx + 1, keys.length);
        if (keyIdx + 1 >= keys.length) {
            setIndex(modelIdxKey, modelIdx + 1, models.length);
        }
        updateBadges();

        return { key: keys[keyIdx], model: models[modelIdx], keyIdx, modelIdx, keys, models };
    }

    // Force-advance to a different credential (used after a failed attempt)
    function advance() {
        const keys = getKeys();
        const models = getModelsFn();
        if (keys.length === 0) return null;
        const keyIdx = getIndex(LS_KEY_IDX, keys.length);
        setIndex(LS_KEY_IDX, keyIdx + 1, keys.length);
        if (keyIdx + 1 >= keys.length) {
            const modelIdx = getIndex(modelIdxKey, models.length);
            setIndex(modelIdxKey, modelIdx + 1, models.length);
        }
        const healthyIdx = pickHealthyKeyIdx(keys, getIndex(LS_KEY_IDX, keys.length));
        setIndex(LS_KEY_IDX, healthyIdx, keys.length);
        updateBadges();
        return { key: keys[healthyIdx], model: models[getIndex(modelIdxKey, models.length)] };
    }

    return { next, advance };
}

const ttsCredentialPicker = makeGeminiCredentialPicker(
    LS_MODEL_IDX, getModels,
    'API key မထည့်ရသေးပါ — Key & Model Rotation panel တွင် Gemini API key အနည်းဆုံးတစ်ခု ထည့်ပါ။'
);
function nextCredential() { return ttsCredentialPicker.next(); }
function advanceCredential() { return ttsCredentialPicker.advance(); }

// =============================================================
// Glossary / Global Memory
// =============================================================
function getGlossary() {
    try {
        return JSON.parse(safeLsGet(LS_GLOSSARY) || '[]');
    } catch (e) { return []; }
}
function saveGlossary(list) {
    safeLsSet(LS_GLOSSARY, JSON.stringify(list));
}
function isGlossaryEnabled() {
    return safeLsGet(LS_GLOSSARY_ENABLED) !== 'false';
}

// Global Memory / Glossary is one shared list (LS_GLOSSARY) rendered into every
// glossary-list container present on the page — currently the TTS tab's #glossaryList
// and the Translator tab's #transGlossaryList. Editing from either tab updates both.
function renderGlossary() {
    const list = getGlossary();
    const containers = [glossaryList, transGlossaryList].filter(Boolean);

    containers.forEach(container => {
        container.innerHTML = '';
        if (list.length === 0) {
            container.innerHTML = '<p class="text-cyan-600/50 font-mono text-[10px]">စာရင်း ဗလာဖြစ်နေပါသည်။</p>';
            return;
        }
        list.forEach((entry, i) => {
            const row = document.createElement('div');
            row.className = 'glossary-row';
            row.innerHTML = `
                <span class="text-yellow-200 truncate">${escapeHtml(entry.term)}</span>
                <i class="fa-solid fa-arrow-right text-cyan-500 text-[10px]"></i>
                <span class="text-cyan-200 truncate flex-1">${escapeHtml(entry.replacement)}</span>
                <button data-idx="${i}" class="glossary-del-btn"><i class="fa-solid fa-xmark"></i></button>
            `;
            container.appendChild(row);
        });
    });

    document.querySelectorAll('.glossary-del-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx, 10);
            const list = getGlossary();
            list.splice(idx, 1);
            saveGlossary(list);
            renderGlossary();
        });
    });
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// Shared log-line factory — Translator, Transcribe, and Recap Studio each previously
// hand-copied the exact same 6-line function (only the target log-box element differed).
// Bound to a specific box at creation time so call sites (logTrans(msg), etc.) don't change.
function makeLogger(logBoxEl) {
    return function (msg, level) {
        const line = document.createElement('div');
        line.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
        line.className = level === 'ok' ? 'log-entry-ok' : level === 'warn' ? 'log-entry-warn' : level === 'err' ? 'log-entry-err' : '';
        logBoxEl.appendChild(line);
        logBoxEl.scrollTop = logBoxEl.scrollHeight;
    };
}

glossaryAddBtn.addEventListener('click', () => {
    const term = glossaryTermInput.value.trim();
    const repl = glossaryReplInput.value.trim();
    if (!term || !repl) return;
    const list = getGlossary();
    list.push({ term, replacement: repl });
    saveGlossary(list);
    glossaryTermInput.value = '';
    glossaryReplInput.value = '';
    renderGlossary();
});

glossaryEnabledChk.addEventListener('change', () => {
    safeLsSet(LS_GLOSSARY_ENABLED, glossaryEnabledChk.checked ? 'true' : 'false');
    if (transGlossaryEnabledChk) transGlossaryEnabledChk.checked = glossaryEnabledChk.checked;
});

if (transGlossaryAddBtn) {
    transGlossaryAddBtn.addEventListener('click', () => {
        const term = transGlossaryTermInput.value.trim();
        const repl = transGlossaryReplInput.value.trim();
        if (!term || !repl) return;
        const list = getGlossary();
        list.push({ term, replacement: repl });
        saveGlossary(list);
        transGlossaryTermInput.value = '';
        transGlossaryReplInput.value = '';
        renderGlossary();
    });
}

if (transGlossaryEnabledChk) {
    transGlossaryEnabledChk.addEventListener('change', () => {
        safeLsSet(LS_GLOSSARY_ENABLED, transGlossaryEnabledChk.checked ? 'true' : 'false');
        glossaryEnabledChk.checked = transGlossaryEnabledChk.checked;
    });
}

// Applies every glossary entry as a global (whole-conversation) find/replace pass
function applyGlossary(text) {
    if (!isGlossaryEnabled()) return text;
    const list = getGlossary();
    let output = text;
    list.forEach(({ term, replacement }) => {
        if (!term) return;
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(escaped, 'g');
        output = output.replace(re, () => replacement);
    });
    return output;
}

// =============================================================
// Theme Toggle
// =============================================================
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeLabel.textContent = theme === 'dark' ? 'DARK' : 'LIGHT';
    safeLsSet(LS_THEME, theme);
}

themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    applyTheme(current === 'dark' ? 'light' : 'dark');
});

// =============================================================
// Init
// =============================================================
window.addEventListener('DOMContentLoaded', () => {
    applyTheme(safeLsGet(LS_THEME) || 'dark');
    initVoices();
    loadKeysModelsIntoInputs();
    renderGlossary();
    glossaryEnabledChk.checked = isGlossaryEnabled();
    if (transGlossaryEnabledChk) transGlossaryEnabledChk.checked = isGlossaryEnabled();
    setupBackgroundCanvas();
    setupCanvasVisualizer();
    setupEventListeners();
    setStatus("SYSTEM READY // STANDBY", "text-emerald-400");
});

function initVoices() {
    voiceSelect.innerHTML = '';
    VOICES.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.name;
        voiceSelect.appendChild(opt);
    });
    updateVoiceInfo();
}

function updateVoiceInfo() {
    const selected = VOICES.find(v => v.id === voiceSelect.value);
    if (selected) {
        voiceInfo.innerHTML = `<i class="fa-solid fa-microchip text-pink-400"></i><span>${selected.detail}</span>`;
    }
}

function setStatus(msg, colorClass) {
    statusText.textContent = msg;
    statusText.className = `${colorClass} font-semibold`;
}

// Animated Background Hologram Grid Canvas
function setupBackgroundCanvas() {
    const bgCanvas = document.getElementById('bgGridCanvas');
    const ctx = bgCanvas.getContext('2d');

    function resizeBg() {
        bgCanvas.width = window.innerWidth;
        bgCanvas.height = window.innerHeight;
    }
    resizeBg();
    window.addEventListener('resize', resizeBg);

    const particles = Array.from({ length: 45 }, () => ({
        x: Math.random() * bgCanvas.width,
        y: Math.random() * bgCanvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        radius: Math.random() * 2 + 1,
        color: Math.random() > 0.5 ? 'rgba(0, 243, 255, ' : 'rgba(255, 0, 85, '
    }));

    // Respect prefers-reduced-motion (draw one still frame) and stop animating while the tab is hidden.
    const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    let reduceMotion = motionQuery.matches;
    let rafId = null;

    function drawBg() {
        ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 130) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = `rgba(0, 243, 255, ${0.12 - dist / 1100})`;
                    ctx.lineWidth = 0.6;
                    ctx.stroke();
                }
            }
        }

        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < 0 || p.x > bgCanvas.width) p.vx *= -1;
            if (p.y < 0 || p.y > bgCanvas.height) p.vy *= -1;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = p.color + '0.6)';
            ctx.fill();
        });

        rafId = (reduceMotion || document.hidden) ? null : requestAnimationFrame(drawBg);
    }
    drawBg();
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && rafId === null && !reduceMotion) drawBg();
    });
    if (motionQuery.addEventListener) {
        motionQuery.addEventListener('change', (e) => {
            reduceMotion = e.matches;
            if (!reduceMotion && rafId === null) drawBg();
        });
    }
}

function setupEventListeners() {
    textInput.addEventListener('input', () => {
        charCount.textContent = textInput.value.length;
    });

    clearBtn.addEventListener('click', () => {
        textInput.value = '';
        charCount.textContent = '0';
        textInput.focus();
    });

    promptBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            textInput.value = btn.dataset.text;
            charCount.textContent = textInput.value.length;
        });
    });

    voiceSelect.addEventListener('change', updateVoiceInfo);

    speedSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value).toFixed(1);
        speedVal.textContent = `${val}x`;
        audioPlayer.playbackRate = ttsSpeedBaked ? 1 : val;
    });

    clarityBoostBtn.addEventListener('click', () => {
        clarityBoostActive = !clarityBoostActive;
        clarityStatus.textContent = `Clarity Boost: ${clarityBoostActive ? 'ON' : 'OFF'}`;
        clarityBoostBtn.classList.toggle('border-yellow-400', clarityBoostActive);
        if (clarityFilterNode) {
            clarityFilterNode.gain.value = clarityBoostActive ? 3.5 : 0;
        }
    });

    spatial3dBtn.addEventListener('click', () => {
        cyberReverbActive = !cyberReverbActive;
        spatialStatus.textContent = `Cyber Reverb: ${cyberReverbActive ? 'ON' : 'OFF'}`;
        spatial3dBtn.classList.toggle('border-pink-400', cyberReverbActive);
        if (reverbWetNode) reverbWetNode.gain.value = cyberReverbActive ? 0.35 : 0;
    });

    visSpectrumBtn.addEventListener('click', () => {
        visualizerMode = 'spectrum';
        visSpectrumBtn.className = "px-2 py-1 rounded bg-cyan-500 text-black font-bold";
        visWaveBtn.className = "px-2 py-1 rounded bg-black/60 text-cyan-400 border border-cyan-500/30";
    });

    visWaveBtn.addEventListener('click', () => {
        visualizerMode = 'waveform';
        visWaveBtn.className = "px-2 py-1 rounded bg-cyan-500 text-black font-bold";
        visSpectrumBtn.className = "px-2 py-1 rounded bg-black/60 text-cyan-400 border border-cyan-500/30";
    });

    generateBtn.addEventListener('click', handleSynthesizeAudio);

    playPauseBtn.addEventListener('click', togglePlayPause);
    audioPlayer.addEventListener('timeupdate', updateAudioProgress);
    audioPlayer.addEventListener('loadedmetadata', () => {
        timeTotal.textContent = formatTime(audioPlayer.duration);
    });
    audioPlayer.addEventListener('ended', () => {
        playPauseBtn.innerHTML = '<i class="fa-solid fa-play ml-0.5 text-base"></i>';
        setStatus("PLAYBACK COMPLETED", "text-emerald-400");
    });

    progressTrack.addEventListener('click', seekAudio);
    downloadBtn.addEventListener('click', downloadWavAudio);

    window.addEventListener('resize', setupCanvasVisualizer);
}

function base64ToArrayBuffer(base64) {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
}

function createWavBlob(pcmBuffer, sampleRate = 24000) {
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);
    const dataSize = pcmBuffer.byteLength;

    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, 'WAVE');

    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);

    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    const pcmBytes = new Uint8Array(pcmBuffer);
    const targetBytes = new Uint8Array(buffer, 44);
    targetBytes.set(pcmBytes);

    return new Blob([buffer], { type: 'audio/wav' });
}

function writeString(view, offset, string) {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
}

// Smart Text Chunking Algorithm for Long Texts (up to 10000 chars)
function splitTextIntoChunks(text, maxChunkLen = 1200) {
    if (text.length <= maxChunkLen) return [text];

    const chunks = [];
    const sentences = (text.match(/[^။.?!\n]*[။.?!\n]+|[^။.?!\n]+$/g) || [text]).filter(s => s && s.trim().length > 0);

    let currentChunk = "";

    for (const sentence of sentences) {
        if ((currentChunk + sentence).length > maxChunkLen) {
            if (currentChunk.trim()) {
                chunks.push(currentChunk.trim());
            }
            if (sentence.length > maxChunkLen) {
                let subSentence = sentence;
                while (subSentence.length > maxChunkLen) {
                    let splitIdx = subSentence.lastIndexOf(' ', maxChunkLen);
                    if (splitIdx === -1) splitIdx = maxChunkLen;
                    chunks.push(subSentence.slice(0, splitIdx).trim());
                    subSentence = subSentence.slice(splitIdx).trim();
                }
                currentChunk = subSentence;
            } else {
                currentChunk = sentence;
            }
        } else {
            currentChunk += sentence;
        }
    }

    if (currentChunk.trim()) {
        chunks.push(currentChunk.trim());
    }

    return chunks;
}

// Single Chunk TTS Fetching Helper — rotates key/model on failure automatically.
// Previously had no AbortController/timeout at all (unlike every other tab in the app),
// so a single hung request could freeze generation with no way to cancel except a full
// page reload. Now every attempt is time-boxed (TTS_CHUNK_TIMEOUT_SEC) and every in-flight
// controller is tracked in activeTtsControllers so the STOP button can abort them instantly.
// ---- Edge TTS (Thiha / Nilar) through your own Cloudflare Worker (edge-tts-worker.js) ----
const LS_EDGE_URL = 'neoyangon_edge_worker';
let edgeDecodeCtx = null;
let EDGE_PROSODY = { rate: '+0%', pitch: '+0Hz' };
function setEdgeProsody(ratePct, pitchHz) {
    const f = (n, unit) => (n < 0 ? '-' : '+') + Math.min(Math.abs(Math.round(n)), 200) + unit;
    EDGE_PROSODY = { rate: f(+ratePct || 0, '%'), pitch: f(+pitchHz || 0, 'Hz') };
}
// Edge voices: speed goes into Microsoft's own prosody rate (keeps the voice natural, no chipmunk effect), same as Step 4.
// Gemini voices have no such setting, so they keep the playbackRate speed-up. ttsSpeedBaked tells the player which case it is.
let ttsSpeedBaked = false;
function edgeRateFromSpeed(s) { return Math.max(-50, Math.min(100, Math.round(((+s || 1) - 1) * 100))); }
function readTtsSettings() {
    const n = (id, d, min) => Math.max(parseInt((document.getElementById(id) || {}).value, 10) || d, min);
    TTS_CHUNK_CHARS = n('ttsChunkSize', 1200, 200); TTS_WORKERS = n('ttsWorkers', 3, 1);
    TTS_CHUNK_TIMEOUT_SEC = n('ttsTimeout', 60, 10); TTS_MAX_RETRIES = n('ttsRetries', 3, 1);
}
async function edgeSynthesize(text, voiceId) {
    // preset voices look like "my-MM-ThihaNeural@-20,-5" (pitch Hz shift, speed % shift): same Microsoft voice, shifted prosody.
    // Normal voices (no "@") go through exactly as before.
    let pitchAdd = 0, rateAdd = 0;
    const pm = String(voiceId).match(/^([^@]+)@(-?\d+)(?:,(-?\d+))?$/);
    if (pm) { voiceId = pm[1]; pitchAdd = parseInt(pm[2], 10); rateAdd = parseInt(pm[3] || '0', 10); }
    const shifted = (cur, add, lo, hi, unit) => { if (!add) return cur; const n = Math.max(lo, Math.min(hi, (parseInt(cur, 10) || 0) + add)); return (n < 0 ? '-' : '+') + Math.abs(n) + unit; };
    const url = (safeLsGet(LS_EDGE_URL) || '').trim();
    if (!/^https?:\/\//.test(url)) throw new Error('Edge Worker URL မထည့်ရသေးပါ (Text to Speech tab → Edge TTS Worker URL)');
    let last;
    for (let a = 0; a < TTS_MAX_RETRIES; a++) {
        if (ttsAborted) throw new Error('Stopped by user');
        const ctl = new AbortController(); activeTtsControllers.push(ctl);
        const timer = setTimeout(() => ctl.abort(), TTS_CHUNK_TIMEOUT_SEC * 1000);
        try {
            const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice: voiceId, rate: shifted(EDGE_PROSODY.rate, rateAdd, -50, 100, '%'), pitch: shifted(EDGE_PROSODY.pitch, pitchAdd, -200, 200, 'Hz') }), signal: ctl.signal });
            clearTimeout(timer);
            if (!r.ok) throw new Error('Edge HTTP ' + r.status + ' ' + (await r.text()).slice(0, 100));
            edgeDecodeCtx = edgeDecodeCtx || new (window.AudioContext || window.webkitAudioContext)();
            const ab = await edgeDecodeCtx.decodeAudioData(await r.arrayBuffer());
            const f = ab.getChannelData(0), i16 = new Int16Array(f.length);
            for (let k = 0; k < f.length; k++) i16[k] = Math.max(-1, Math.min(1, f[k])) * 32767;
            return { pcmBuffer: i16.buffer, sampleRate: ab.sampleRate };
        } catch (e) {
            clearTimeout(timer);
            if (ttsAborted) throw new Error('Stopped by user');
            last = e.name === 'AbortError' ? new Error('Timeout (' + TTS_CHUNK_TIMEOUT_SEC + 's)') : e;
            await sleep(retryBackoffMs(a));
        } finally { activeTtsControllers = activeTtsControllers.filter(c => c !== ctl); }
    }
    throw last || new Error('Edge TTS failed');
}

async function synthesizeChunk(textChunk, voice) {
    if (String(voice).startsWith('edge:')) return edgeSynthesize(textChunk, String(voice).slice(5));
    const totalCombos = Math.max(getKeys().length * getModels().length, 1);
    const maxAttempts = Math.min(Math.max(totalCombos, TTS_MAX_RETRIES), 12);

    let cred = nextCredential();
    let lastError;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (ttsAborted) throw new Error('Stopped by user');
        const { key, model } = cred;
        const payload = {
            contents: [{ parts: [{ text: textChunk }] }],
            generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: voice }
                    }
                }
            }
        };

        const apiUrl = `https://vpn2-pro.herher650.workers.dev/?https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;

        const controller = new AbortController();
        activeTtsControllers.push(controller);
        const timer = setTimeout(() => controller.abort(), TTS_CHUNK_TIMEOUT_SEC * 1000);

        try {
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);

            if (!response.ok) {
                // Rotate away from rate-limited / invalid keys or unavailable models
                if ([400, 401, 403, 404, 429].includes(response.status)) {
                    lastError = new Error(`HTTP ${response.status} (key/model rotated)`);
                    setStatus(`KEY/MODEL FAILED (${response.status}) — ROTATING...`, "text-yellow-400");
                    const next = advanceCredential();
                    if (!next) break;
                    cred = next;
                    if (!ttsAborted) await sleep(retryBackoffMs(attempt));
                    continue;
                }
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            const inlineData = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;

            if (inlineData && inlineData.data) {
                const mime = inlineData.mimeType || '';
                const match = mime.match(/rate=(\d+)/);
                const sampleRate = match ? parseInt(match[1], 10) : 24000;
                const pcmBuffer = base64ToArrayBuffer(inlineData.data);
                return { pcmBuffer, sampleRate };
            } else {
                throw new Error("Invalid voice audio chunk response.");
            }
        } catch (e) {
            clearTimeout(timer);
            if (e.name === 'AbortError') {
                if (ttsAborted) throw new Error('Stopped by user');
                lastError = new Error(`Timeout (${TTS_CHUNK_TIMEOUT_SEC}s)`);
                setStatus(`TIMEOUT (${TTS_CHUNK_TIMEOUT_SEC}s) — ROTATING...`, "text-yellow-400");
            } else {
                lastError = e;
            }
            const next = advanceCredential();
            if (!next) break;
            cred = next;
        } finally {
            activeTtsControllers = activeTtsControllers.filter(c => c !== controller);
        }
        if (!ttsAborted) await sleep(retryBackoffMs(attempt));
    }

    throw lastError || new Error("All API keys/models failed.");
}

// Main Multi-Chunk High-Capacity TTS Synthesis Handler
async function handleSynthesizeAudio() {
    const rawText = textInput.value.trim();
    if (!rawText) {
        setStatus("ERROR: NO TEXT ENTERED // အချက်အလက်မရှိပါ", "text-red-400");
        textInput.focus();
        return;
    }
    if (!String(voiceSelect.value).startsWith('edge:') && getKeys().length === 0) {
        setStatus("ERROR: NO API KEY // Key & Model panel တွင် key ထည့်ပါ", "text-red-400");
        return;
    }

    if (isGenerating) return;
    isGenerating = true;
    ttsAborted = false;

    const text = applyGlossary(rawText);
    const voice = voiceSelect.value;
    readTtsSettings();
    ttsSpeedBaked = String(voice).startsWith('edge:');
    if (ttsSpeedBaked) setEdgeProsody(edgeRateFromSpeed(speedSlider.value), parseInt(EDGE_PROSODY.pitch, 10) || 0);
    loadingOverlay.classList.remove('hidden');
    customControls.classList.add('opacity-50', 'pointer-events-none');
    generateBtn.disabled = true;
    generateBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i>ထုတ်လုပ်နေသည်...';
    if (stopGenerateBtn) stopGenerateBtn.disabled = false;

    setStatus("CONNECTING TO NEURAL TTS CORE...", "text-yellow-400");

    audioPlayer.pause();

    try {
        const chunks = splitTextIntoChunks(text, TTS_CHUNK_CHARS);
        const pcmBuffers = [];
        let sampleRate = 24000;

        if (chunks.length > 1) {
            chunkProgressBarContainer.classList.remove('hidden');
        } else {
            chunkProgressBarContainer.classList.add('hidden');
        }

        let nextIdx = 0, doneCount = 0, failed = false; const results = new Array(chunks.length);
        const ttsWorker = async () => {
            for (;;) {
                if (ttsAborted || failed) return;
                const i = nextIdx++; if (i >= chunks.length) return;
                try { results[i] = await synthesizeChunk(chunks[i], voice); } catch (e) { failed = true; throw e; }
                doneCount++;
                const progressPct = Math.round((doneCount / chunks.length) * 100);
                loadingMainText.textContent = `SYNTHESIZING CHUNK ${doneCount}/${chunks.length} (${progressPct}%)`;
                loadingSubText.textContent = `စာပိုဒ် (${doneCount}/${chunks.length}) အား ထုတ်လုပ်နေပါသည်...`;
                chunkProgressBar.style.width = `${progressPct}%`;
                setStatus(`PROCESSING CHUNK ${doneCount}/${chunks.length}...`, "text-cyan-300");
            }
        };
        await Promise.all(Array.from({ length: Math.min(TTS_WORKERS, chunks.length) }, ttsWorker));
        if (ttsAborted) throw new Error('Stopped by user');
        results.forEach(r => { pcmBuffers.push(r.pcmBuffer); if (r.sampleRate) sampleRate = r.sampleRate; });

        setStatus("STITCHING MULTI-CHUNK AUDIO STREAM...", "text-purple-300");

        let totalPcmBytes = 0;
        pcmBuffers.forEach(buf => totalPcmBytes += buf.byteLength);

        const mergedPcm = new Uint8Array(totalPcmBytes);
        let offset = 0;
        pcmBuffers.forEach(buf => {
            mergedPcm.set(new Uint8Array(buf), offset);
            offset += buf.byteLength;
        });

        currentAudioBlob = createWavBlob(mergedPcm.buffer, sampleRate);

        // Revoke the PREVIOUS blob: URL before handing out a new one — generating repeatedly
        // in one session used to leak a fresh object URL (and its backing memory) every time.
        if (currentAudioObjectUrl) {
            URL.revokeObjectURL(currentAudioObjectUrl);
        }
        const audioUrl = URL.createObjectURL(currentAudioBlob);
        currentAudioObjectUrl = audioUrl;
        audioPlayer.src = audioUrl;
        audioPlayer.playbackRate = ttsSpeedBaked ? 1 : parseFloat(speedSlider.value);

        customControls.classList.remove('opacity-50', 'pointer-events-none');
        playPauseBtn.innerHTML = '<i class="fa-solid fa-play ml-0.5 text-base"></i>';
        progressBar.style.width = '0%';

        initWebAudioGraph();
        if (window.History2) History2.fromTts(currentAudioBlob, text, voice);

        setStatus("SYNTHESIS COMPLETE // READY TO PLAY", "text-emerald-400");

        togglePlayPause();

    } catch (err) {
        console.error("TTS Synthesis Error:", err);
        setStatus(ttsAborted ? "SYNTHESIS STOPPED BY USER" : `SYNTHESIS FAILED: ${err.message}`, ttsAborted ? "text-yellow-400" : "text-red-400");
    } finally {
        isGenerating = false;
        loadingOverlay.classList.add('hidden');
        generateBtn.disabled = false;
        generateBtn.innerHTML = '<i class="fa-solid fa-bolt text-yellow-300 text-base"></i><span>အသံထုတ်လုပ်မည် (SYNTHESIZE)</span>';
        if (stopGenerateBtn) stopGenerateBtn.disabled = true;
    }
}

function handleStopGenerate() {
    ttsAborted = true;
    activeTtsControllers.forEach(c => { try { c.abort(); } catch (e) {} });
    activeTtsControllers = [];
    setStatus("ရပ်တန့်ရန် တောင်းဆိုလိုက်ပါသည်...", "text-yellow-400");
    if (stopGenerateBtn) stopGenerateBtn.disabled = true;
}
if (stopGenerateBtn) stopGenerateBtn.addEventListener('click', handleStopGenerate);

function initWebAudioGraph() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;

        audioSource = audioCtx.createMediaElementSource(audioPlayer);

        clarityFilterNode = audioCtx.createBiquadFilter();
        clarityFilterNode.type = "peaking";
        clarityFilterNode.frequency.value = 3200;
        clarityFilterNode.Q.value = 1.0;
        clarityFilterNode.gain.value = clarityBoostActive ? 3.5 : 0;

        audioSource.connect(clarityFilterNode);
        clarityFilterNode.connect(analyser);

        // Cyber Reverb: parallel wet send (convolver with a generated decaying-noise impulse).
        // Dry path above stays untouched; the toggle only changes the wet gain.
        const irLen = Math.floor(audioCtx.sampleRate * 1.6);
        const ir = audioCtx.createBuffer(2, irLen, audioCtx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const d = ir.getChannelData(ch);
            for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.5);
        }
        const convolver = audioCtx.createConvolver();
        convolver.buffer = ir;
        reverbWetNode = audioCtx.createGain();
        reverbWetNode.gain.value = cyberReverbActive ? 0.35 : 0;
        clarityFilterNode.connect(convolver);
        convolver.connect(reverbWetNode);
        reverbWetNode.connect(analyser);
        analyser.connect(audioCtx.destination);
    }
}

function togglePlayPause() {
    if (!audioPlayer.src) return;

    if (audioPlayer.paused) {
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        audioPlayer.play();
        playPauseBtn.innerHTML = '<i class="fa-solid fa-pause text-base"></i>';
        setStatus("PLAYING HI-FI AUDIO...", "text-cyan-400");
        renderVisualizer();
    } else {
        audioPlayer.pause();
        playPauseBtn.innerHTML = '<i class="fa-solid fa-play ml-0.5 text-base"></i>';
        setStatus("PLAYBACK PAUSED", "text-yellow-400");
    }
}

function updateAudioProgress() {
    if (!audioPlayer.duration) return;
    const pct = (audioPlayer.currentTime / audioPlayer.duration) * 100;
    progressBar.style.width = `${pct}%`;
    timeCurrent.textContent = formatTime(audioPlayer.currentTime);
}

function seekAudio(e) {
    if (!audioPlayer.duration) return;
    const rect = progressTrack.getBoundingClientRect();
    const clickPos = (e.clientX - rect.left) / rect.width;
    audioPlayer.currentTime = clickPos * audioPlayer.duration;
}

function formatTime(secs) {
    if (isNaN(secs)) return "00:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function downloadWavAudio() {
    if (!currentAudioBlob) return;
    const url = URL.createObjectURL(currentAudioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Cyberpunk_TTS_2026_${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatus("WAV AUDIO FILE EXPORTED", "text-emerald-400");
}

function setupCanvasVisualizer() {
    visualizer.width = visualizer.offsetWidth;
    visualizer.height = visualizer.offsetHeight;
    const ctx = visualizer.getContext('2d');
    ctx.clearRect(0, 0, visualizer.width, visualizer.height);

    ctx.beginPath();
    ctx.moveTo(0, visualizer.height / 2);
    ctx.lineTo(visualizer.width, visualizer.height / 2);
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
}

function renderVisualizer() {
    if (audioPlayer.paused) {
        cancelAnimationFrame(animationFrameId);
        return;
    }

    animationFrameId = requestAnimationFrame(renderVisualizer);

    const ctx = visualizer.getContext('2d');
    const width = visualizer.width;
    const height = visualizer.height;

    ctx.fillStyle = 'rgba(3, 5, 9, 0.35)';
    ctx.fillRect(0, 0, width, height);

    if (visualizerMode === 'spectrum') {
        const bufferLen = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLen);
        analyser.getByteFrequencyData(dataArray);

        const barWidth = (width / bufferLen) * 2.2;
        let x = 0;

        for (let i = 0; i < bufferLen; i++) {
            const barHeight = (dataArray[i] / 255) * height * 0.85;

            const grad = ctx.createLinearGradient(0, height, 0, 0);
            grad.addColorStop(0, '#00f3ff');
            grad.addColorStop(0.6, '#9d00ff');
            grad.addColorStop(1, '#ff0055');

            ctx.fillStyle = grad;
            ctx.fillRect(x, height - barHeight, barWidth - 1, barHeight);

            x += barWidth;
        }
    } else {
        const bufferLen = analyser.fftSize;
        const dataArray = new Uint8Array(bufferLen);
        analyser.getByteTimeDomainData(dataArray);

        ctx.lineWidth = 2;
        ctx.strokeStyle = '#00f3ff';
        ctx.beginPath();

        const sliceWidth = width * 1.0 / bufferLen;
        let x = 0;

        for (let i = 0; i < bufferLen; i++) {
            const v = dataArray[i] / 128.0;
            const y = v * height / 2;

            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);

            x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00f3ff';
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

// =============================================================================================
// ═══════════════════════════════════════════════════════════════════════════════════════════
//  SRT SUBTITLE TRANSLATOR MODULE — appended module, does not modify any code above this line.
//  Shares the same Gemini API key pool (getKeys/getIndex/setIndex/updateBadges/applyGlossary)
//  already defined above, but keeps its own model list + rotation pointer so it never
//  interferes with the TTS engine's model rotation state.
// =============================================================================================

// ---- DOM Element Cache (Translator view) ----
const tabTranslatorBtn = document.getElementById('tabTranslatorBtn');
const tabTtsBtn = document.getElementById('tabTtsBtn');
const tabTranscribeBtn = document.getElementById('tabTranscribeBtn');
const tabRecapBtn = document.getElementById('tabRecapBtn');
const ttsViewEl = document.getElementById('ttsView');
const translatorViewEl = document.getElementById('translatorView');
const transcribeViewEl = document.getElementById('transcribeView');
const recapViewEl = document.getElementById('recapView');
const tabEpisodeBtn = document.getElementById('tabEpisodeBtn');
const episodeViewEl = document.getElementById('episodeView');

const toggleTransKeyPanelBtn = document.getElementById('toggleTransKeyPanelBtn');
const transKeyPanelBody = document.getElementById('transKeyPanelBody');
const transModelsInput = document.getElementById('transModelsInput');
const saveTransModelsBtn = document.getElementById('saveTransModelsBtn');
const transSaveStatusMsg = document.getElementById('transSaveStatusMsg');

const srtFileInput = document.getElementById('srtFileInput');
const srtInput = document.getElementById('srtInput');
const srtInputMeta = document.getElementById('srtInputMeta');

const globalContextMemory = document.getElementById('globalContextMemory');
const contextMemoryEnabledChk = document.getElementById('contextMemoryEnabledChk');
const saveContextMemoryBtn = document.getElementById('saveContextMemoryBtn');
const contextMemorySavedMsg = document.getElementById('contextMemorySavedMsg');

const chunkSizeInput = document.getElementById('chunkSize');
const maxRetriesInput = document.getElementById('maxRetries');
const timeoutSecInput = document.getElementById('timeoutSec');
const workerCountInput = document.getElementById('workerCount');
const targetLangSelect = document.getElementById('targetLang');

const clearSrtBtn = document.getElementById('clearSrtBtn');
const translateBtn = document.getElementById('translateBtn');
const stopTranslateBtn = document.getElementById('stopTranslateBtn');

const transProgressPanel = document.getElementById('transProgressPanel');
const transPctBadge = document.getElementById('transPctBadge');
const transProgressFill = document.getElementById('transProgressFill');
const transWorkerGrid = document.getElementById('transWorkerGrid');
const transLogBox = document.getElementById('transLogBox');

const outputDoneBadge = document.getElementById('outputDoneBadge');
const copySrtBtn = document.getElementById('copySrtBtn');
const downloadSrtBtn = document.getElementById('downloadSrtBtn');
const srtOutputFilenameInput = document.getElementById('srtOutputFilename');
const srtOutput = document.getElementById('srtOutput');
const srtOutputMeta = document.getElementById('srtOutputMeta');
const checkTimestampsOutputBtn = document.getElementById('checkTimestampsOutputBtn');
const checkUntranslatedBtn = document.getElementById('checkUntranslatedBtn');
const retryUntranslatedBtn = document.getElementById('retryUntranslatedBtn');
const srtCheckResultsBox = document.getElementById('srtCheckResultsBox');
const downloadMmSubBtn = document.getElementById('downloadMmSubBtn');
const sendToTtsBtn = document.getElementById('sendToTtsBtn');

// ---- Translator-only state ----
const LS_TRANS_MODELS = 'neoyangon_trans_models';
const LS_TRANS_MODEL_IDX = 'neoyangon_trans_model_idx';
const LS_ACTIVE_TAB = 'neoyangon_active_tab';

// These are current, generally-available Gemini text model IDs — but Google ships new
// model generations regularly, so double-check availability for your key if one 404s, and
// edit the list in the "Translation Model List" box in the UI rather than relying on this
// default staying accurate forever.
const DEFAULT_TRANS_MODELS = [
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite"
];

let translationAborted = false;
let activeTransControllers = [];
let lastTranslatedSubs = null;
let lastSrtSourceFileName = null;

// =============================================================
// Tool Tab Switching
// =============================================================
function switchToolView(view) {
    const isTranslator = view === 'translator';
    const isTranscribe = view === 'transcribe';
    const isRecap = view === 'recap';
    const isEpisode = view === 'episode';
    const isTts = !isTranslator && !isTranscribe && !isRecap && !isEpisode;

    translatorViewEl.classList.toggle('hidden', !isTranslator);
    transcribeViewEl.classList.toggle('hidden', !isTranscribe);
    recapViewEl.classList.toggle('hidden', !isRecap);
    ttsViewEl.classList.toggle('hidden', !isTts);
    if (episodeViewEl) episodeViewEl.classList.toggle('hidden', !isEpisode);

    tabTranslatorBtn.classList.toggle('tab-active', isTranslator);
    tabTranscribeBtn.classList.toggle('tab-active', isTranscribe);
    tabRecapBtn.classList.toggle('tab-active', isRecap);
    tabTtsBtn.classList.toggle('tab-active', isTts);
    if (tabEpisodeBtn) tabEpisodeBtn.classList.toggle('tab-active', isEpisode);

    safeLsSet(LS_ACTIVE_TAB, view);
}

tabTranslatorBtn.addEventListener('click', () => switchToolView('translator'));
tabTtsBtn.addEventListener('click', () => switchToolView('tts'));
tabTranscribeBtn.addEventListener('click', () => switchToolView('transcribe'));
tabRecapBtn.addEventListener('click', () => switchToolView('recap'));
if (tabEpisodeBtn) tabEpisodeBtn.addEventListener('click', () => switchToolView('episode'));

toggleTransKeyPanelBtn.addEventListener('click', () => {
    transKeyPanelBody.classList.toggle('hidden');
    const icon = toggleTransKeyPanelBtn.querySelector('i');
    icon.classList.toggle('fa-chevron-down');
    icon.classList.toggle('fa-chevron-up');
});

// =============================================================
// Translation model list (separate rotation pointer, shared keys)
// =============================================================
function getTransModels() {
    const stored = safeLsGet(LS_TRANS_MODELS);
    if (stored === null) return DEFAULT_TRANS_MODELS.slice();
    const list = parseListInput(stored);
    return list.length ? list : DEFAULT_TRANS_MODELS.slice();
}

function loadTransModelsIntoInput() {
    const stored = safeLsGet(LS_TRANS_MODELS);
    transModelsInput.value = stored ? parseListInput(stored).join('\n') : DEFAULT_TRANS_MODELS.join('\n');
}

saveTransModelsBtn.addEventListener('click', () => {
    safeLsSet(LS_TRANS_MODELS, transModelsInput.value.trim());
    setIndex(LS_TRANS_MODEL_IDX, 0, getTransModels().length);
    transSaveStatusMsg.textContent = 'သိမ်းပြီးပါပြီ ✓';
    setTimeout(() => { transSaveStatusMsg.textContent = ''; }, 2500);
});

// Round-robin credential picker for text translation — shares the key pointer (LS_KEY_IDX)
// with the TTS engine (same underlying key pool) but rotates its OWN model list independently.
const transCredentialPicker = makeGeminiCredentialPicker(
    LS_TRANS_MODEL_IDX, getTransModels,
    'API key မထည့်ရသေးပါ — "Text to Speech" tab ထဲက Key & Model Rotation panel တွင် Gemini API key အနည်းဆုံးတစ်ခု ထည့်ပါ။'
);
function nextTransCredential() {
    if (getTransModels().length === 0) throw new Error('Translation model list ဗလာဖြစ်နေပါသည်။');
    return transCredentialPicker.next();
}
function advanceTransCredential() { return transCredentialPicker.advance(); }

// =============================================================
// SRT Parsing / Rebuilding
// =============================================================
// Returns an array of {timeLine, textLines} cues. Malformed cues are skipped rather than
// throwing, but the count of skipped cues is exposed via subs.droppedCount (a plain extra
// property on the array — doesn't affect .length/forEach/etc.) so callers can warn the user
// instead of silently losing subtitles.
function parseSrt(rawText) {
    const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!normalized) return [];
    const blocks = normalized.split(/\n\s*\n/);
    const subs = [];
    let droppedCount = 0;

    blocks.forEach(block => {
        if (!block.trim()) return; // pure whitespace between cues — not a dropped cue
        const lines = block.split('\n');
        if (lines.length < 2) { droppedCount++; return; }
        let li = 0;

        // Optional leading numeric index line — captured verbatim as originalIndex so
        // later stages (Translator output, MMSub export) can re-emit the SAME cue
        // number instead of silently renumbering from 1. Kept as a string (not parsed
        // to int) so we never reformat a source file's own numbering scheme.
        let originalIndex = null;
        if (/^\d+$/.test(lines[li].trim())) {
            originalIndex = lines[li].trim();
            li++;
        }
        if (!lines[li] || !lines[li].includes('-->')) { droppedCount++; return; } // malformed cue, skip
        const timeLine = lines[li].trim();
        li++;

        const textLines = lines.slice(li).filter((l, i, arr) => !(i === arr.length - 1 && l.trim() === ''));
        if (textLines.length === 0) { droppedCount++; return; }

        subs.push({ timeLine, textLines, originalIndex });
    });

    subs.droppedCount = droppedCount;

    return subs;
}

// preserveIndex=true re-emits each cue's ORIGINAL SRT number (captured by parseSrt
// above) instead of renumbering 1..N sequentially. Used by the Translator output and
// the MMSub export, which keep the exact same set/order of cues as the source SRT —
// so "cue 651" stays "651" instead of becoming "1", matching its original timestamp.
// Tools that merge or split cues (Transcribe merge, AI SRT Format) still renumber
// sequentially by omitting this flag, since the cue count itself changes there and an
// "original" number wouldn't line up with anything in the rebuilt output anyway.
function rebuildSrt(subs, { preserveIndex = false } = {}) {
    return subs.map((s, i) => {
        const text = (s.translatedText !== undefined && s.translatedText !== null)
            ? s.translatedText
            : s.textLines.join('\n');
        const num = (preserveIndex && s.originalIndex) ? s.originalIndex : (i + 1);
        return `${num}\n${s.timeLine}\n${text}`;
    }).join('\n\n') + '\n';
}

function chunkArray(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) {
        out.push(arr.slice(i, i + size));
    }
    return out;
}

// =============================================================
// Global Context Memory — free-text instructions box, injected into
// every translation prompt sent to Gemini (separate from the term/
// replacement Glossary above).
// =============================================================
function getContextMemory() {
    return safeLsGet(LS_CONTEXT_MEMORY) || '';
}
function saveContextMemory(text) {
    safeLsSet(LS_CONTEXT_MEMORY, text);
}
function isContextMemoryEnabled() {
    return safeLsGet(LS_CONTEXT_MEMORY_ENABLED) !== 'false';
}

if (saveContextMemoryBtn) {
    saveContextMemoryBtn.addEventListener('click', () => {
        saveContextMemory(globalContextMemory.value);
        contextMemorySavedMsg.textContent = 'SAVED ✓';
        setTimeout(() => { contextMemorySavedMsg.textContent = ''; }, 2000);
    });
}
// Auto-save as the user types, so hitting TRANSLATE without clicking SAVE first
// still uses the current text (SAVE stays as an explicit "yes, saved" confirmation).
if (globalContextMemory) {
    globalContextMemory.addEventListener('input', () => {
        saveContextMemory(globalContextMemory.value);
    });
}
if (contextMemoryEnabledChk) {
    contextMemoryEnabledChk.addEventListener('change', () => {
        safeLsSet(LS_CONTEXT_MEMORY_ENABLED, contextMemoryEnabledChk.checked ? 'true' : 'false');
    });
}

// =============================================================
// Gemini text-translation call (JSON-array structured output)
// =============================================================
// =============================================================
// Custom Prompt Box + Auto-extract (characters / gender / pronouns) + Proofread pass
// =============================================================
const LS_CUSTOM_PROMPT = 'neoyangon_custom_prompt';
const LS_CUSTOM_PROMPT_ENABLED = 'neoyangon_custom_prompt_enabled';
const LS_PROOFREAD_ENABLED = 'neoyangon_proofread_enabled';
const LS_PROOFREAD_NATURAL = 'neoyangon_proofread_natural';
const LS_PRONOUN_MODE = 'neoyangon_pronoun_mode';
const customPromptBox = document.getElementById('customPromptBox');
const customPromptEnabledChk = document.getElementById('customPromptEnabledChk');
const autoExtractBtn = document.getElementById('autoExtractBtn');
const proofreadPassChk = document.getElementById('proofreadPassChk');
const proofreadNaturalChk = document.getElementById('proofreadNaturalChk');
const pronounModeSelect = document.getElementById('pronounModeSelect');
const customPromptStatus = document.getElementById('customPromptStatus');

function getCustomPrompt() { return safeLsGet(LS_CUSTOM_PROMPT) || ''; }
function isCustomPromptEnabled() { return safeLsGet(LS_CUSTOM_PROMPT_ENABLED) !== 'false'; }
function isProofreadEnabled() { return safeLsGet(LS_PROOFREAD_ENABLED) === 'true'; }
function getPronounMode() { return safeLsGet(LS_PRONOUN_MODE) || 'auto'; }
// Rule text shared by the translate prompt and the proofread prompt. The SRT has no speaker labels,
// so the model must not guess a speaker's gender from one line (that is what swaps ကျွန်တော် / ကျွန်မ).
function pronounRuleText() {
    const mode = getPronounMode();
    if (mode === 'off') return '';
    const common = 'The subtitle file has NO speaker labels, so you cannot tell who is speaking from a single line. NEVER guess a speaker\'s gender from the line itself and never switch pronouns for the same speaker.';
    if (mode === 'neutral') {
        return `${common} Do NOT use the gendered first-person pronouns "ကျွန်တော်", "ကျွန်တော့်", "ကျွန်မ", "ကျွန်မရဲ့" anywhere. Burmese commonly drops the subject pronoun — leave it out when the sentence still reads naturally.`;
    }
    return `${common} Use "ကျွန်တော်" (male) or "ကျွန်မ" (female) ONLY when the user's character notes or the surrounding lines state the speaker's gender explicitly. Otherwise leave the first-person pronoun out (Burmese commonly drops it) instead of guessing.`;
}
function isNaturalPolishEnabled() { return safeLsGet(LS_PROOFREAD_NATURAL) !== 'false'; } // default ON
function setCustomPromptStatus(msg, ms = 4000) {
    if (!customPromptStatus) return;
    customPromptStatus.textContent = msg;
    if (ms) setTimeout(() => { customPromptStatus.textContent = ''; }, ms);
}

if (customPromptBox) customPromptBox.addEventListener('input', () => safeLsSet(LS_CUSTOM_PROMPT, customPromptBox.value));
if (customPromptEnabledChk) customPromptEnabledChk.addEventListener('change', () =>
    safeLsSet(LS_CUSTOM_PROMPT_ENABLED, customPromptEnabledChk.checked ? 'true' : 'false'));
if (pronounModeSelect) pronounModeSelect.addEventListener('change', () => safeLsSet(LS_PRONOUN_MODE, pronounModeSelect.value));
if (proofreadNaturalChk) proofreadNaturalChk.addEventListener('change', () =>
    safeLsSet(LS_PROOFREAD_NATURAL, proofreadNaturalChk.checked ? 'true' : 'false'));
if (proofreadPassChk) proofreadPassChk.addEventListener('change', () =>
    safeLsSet(LS_PROOFREAD_ENABLED, proofreadPassChk.checked ? 'true' : 'false'));
window.addEventListener('DOMContentLoaded', () => {
    if (customPromptBox) customPromptBox.value = getCustomPrompt();
    if (customPromptEnabledChk) customPromptEnabledChk.checked = isCustomPromptEnabled();
    if (proofreadPassChk) proofreadPassChk.checked = isProofreadEnabled();
    if (proofreadNaturalChk) proofreadNaturalChk.checked = isNaturalPolishEnabled();
    if (pronounModeSelect) pronounModeSelect.value = getPronounMode();
});

// One JSON-returning Gemini call on the translator's key/model rotation.
async function callTransGeminiJson(promptText, responseSchema, timeoutSec, maxTries = 3) {
    let cred = nextTransCredential();
    let lastErr;
    for (let attempt = 0; attempt < maxTries; attempt++) {
        if (translationAborted) throw new Error('Stopped by user');
        const controller = new AbortController();
        activeTransControllers.push(controller);
        const timer = setTimeout(() => controller.abort(), Math.max(timeoutSec, 10) * 1000);
        try {
            const payload = {
                contents: [{ parts: [{ text: promptText }] }],
                generationConfig: { responseMimeType: "application/json", responseSchema }
            };
            const apiUrl = `https://vpn2-pro.herher650.workers.dev/?https://generativelanguage.googleapis.com/v1beta/models/${cred.model}:generateContent?key=${cred.key}`;
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);
            if (!response.ok) {
                lastErr = new Error(`HTTP ${response.status}`);
                if ([400, 401, 403, 404, 429].includes(response.status)) { cred = advanceTransCredential() || cred; continue; }
                throw lastErr;
            }
            const data = await response.json();
            const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!raw) throw new Error('Empty response from model');
            return JSON.parse(raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/```\s*$/, ''));
        } catch (e) {
            clearTimeout(timer);
            lastErr = e.name === 'AbortError' ? new Error('Timeout') : e;
            cred = advanceTransCredential() || cred;
        } finally {
            activeTransControllers = activeTransControllers.filter(c => c !== controller);
        }
    }
    throw lastErr || new Error('Gemini call failed');
}

// AUTO-EXTRACT: names -> Glossary (term -> Burmese name); gender / pronoun notes -> Custom Prompt Box.
// Only the managed block between the markers is replaced, anything you typed yourself is untouched.
const AUTO_NOTES_START = '[AUTO CHARACTER NOTES]';
const AUTO_NOTES_END = '[/AUTO CHARACTER NOTES]';

async function autoExtractCharacters() {
    const subs = parseSrt(srtInput.value);
    if (!subs.length) { setCustomPromptStatus('SRT မရှိသေးပါ — မူရင်း SRT အရင်ထည့်ပါ'); return; }
    autoExtractBtn.disabled = true;
    setCustomPromptStatus('ဇာတ်ကောင်များ ထုတ်ယူနေသည်...', 0);
    translationAborted = false;
    try {
        const all = subs.map(x => x.textLines.join(' ')).join('\n');
        let sample = all;
        if (all.length > 12000) {
            const mid = Math.floor(all.length / 2);
            sample = all.slice(0, 4000) + '\n...\n' + all.slice(mid - 2000, mid + 2000) + '\n...\n' + all.slice(-4000);
        }
        const prompt = `Read these subtitle lines and list the recurring characters / named people.
For each: "name" (as written in the source), "burmese" (a natural Myanmar-script rendering of the name, standard Unicode, no punctuation marks), "gender" (male / female / unknown — only if the text clearly shows it), and "note" (very short: how others address or refer to them, e.g. relationship or honorific, in Myanmar if possible).
Only include real recurring characters, not generic words. Maximum 20 entries. Output JSON only.

Subtitles:
${sample}`;
        const schema = { type: "OBJECT", properties: { characters: { type: "ARRAY", items: { type: "OBJECT",
            properties: { name: { type: "STRING" }, burmese: { type: "STRING" }, gender: { type: "STRING" }, note: { type: "STRING" } },
            required: ["name", "burmese", "gender"] } } }, required: ["characters"] };
        const result = await callTransGeminiJson(prompt, schema, 90, 3);
        const chars = (result.characters || []).filter(c => c && c.name && c.name.trim());
        if (!chars.length) { setCustomPromptStatus('ဇာတ်ကောင် မတွေ့ပါ'); return; }

        const gloss = getGlossary();
        let added = 0;
        chars.forEach(c => {
            const term = c.name.trim(), repl = (c.burmese || '').trim();
            if (repl && repl !== term && !gloss.some(g => g.term === term)) { gloss.push({ term, replacement: repl }); added++; }
        });
        saveGlossary(gloss);
        renderGlossary();

        const lines = chars.map(c => `- ${c.name.trim()} (${(c.burmese || '').trim()}): ${c.gender || 'unknown'}${c.note ? ' — ' + c.note.trim() : ''}`);
        const block = `${AUTO_NOTES_START}\nKeep each character's gender and the way others address them consistent in every line:\n${lines.join('\n')}\n${AUTO_NOTES_END}`;
        let text = customPromptBox.value;
        const a = text.indexOf(AUTO_NOTES_START), b = text.indexOf(AUTO_NOTES_END);
        text = (a !== -1 && b > a)
            ? text.slice(0, a) + block + text.slice(b + AUTO_NOTES_END.length)
            : (text.trim() ? text.replace(/\s+$/, '') + '\n\n' : '') + block;
        customPromptBox.value = text;
        saveCustomPromptFromBox();
        setCustomPromptStatus(`ပြီးပါပြီ ✓ ဇာတ်ကောင် ${chars.length} ယောက် / Glossary အသစ် ${added} ခု`, 6000);
    } catch (e) {
        setCustomPromptStatus(`FAILED: ${e.message}`, 8000);
    } finally {
        autoExtractBtn.disabled = false;
    }
}
function saveCustomPromptFromBox() { safeLsSet(LS_CUSTOM_PROMPT, customPromptBox.value); }
if (autoExtractBtn) autoExtractBtn.addEventListener('click', autoExtractCharacters);

// PROOFREAD PASS: one more Gemini check over the finished translation, 40 cues at a time.
// Fixes mistranslation vs. source, inconsistent names/gender/pronouns and typos only.
// Cue count, numbers and timestamps are never touched — only translatedText is replaced,
// and a chunk whose reply has the wrong item count is skipped rather than applied.
async function proofreadTranslatedSubs(subs, targetLang, timeoutSec) {
    const isMyanmar = targetLang === 'Myanmar (Burmese)';
    const custom = (isCustomPromptEnabled() ? getCustomPrompt() : '').trim();
    const contextMemory = (isContextMemoryEnabled() ? getContextMemory() : '').trim();
    const glossNames = getGlossary().filter(g => g.term).map(g => `${g.term} = ${g.replacement}`).join('; ');
    const strongNatural = isMyanmar && isNaturalPolishEnabled();
    const pronounRule = isMyanmar ? pronounRuleText() : '';
    const fixRules = strongNatural
        ? `Your main job: make every line read like natural spoken Burmese from a drama / anime subtitle, while keeping the meaning EXACTLY the same as the source.
REWRITE a line whenever it (1) is a word-for-word / literal translation, (2) stacks two intensifiers for one "very" (e.g. "တကယ့်ကို အလွန်အမင်း" — keep ONE: အတော်လေး / တော်တော် / အရမ်း), (3) ends with formal written forms (သည်၊ ၏) instead of spoken ones (တယ်၊ ပြီ၊ ပါပဲ), (4) contains words that are not in the source, (5) uses a word whose feeling does not fit the scene, or (6) is awkward or hard to read at a glance.
Also fix wrong meaning, inconsistent character names / gender / pronouns and spelling mistakes.
Never change the meaning and never add or drop information. If a line already reads naturally, return it EXACTLY unchanged. Keep lines short and keep any line break as is.`
        : `Fix ONLY: wrong meaning, inconsistent character names / gender / pronouns, spelling mistakes, unnatural or broken phrasing.
If an item is already good, return it EXACTLY unchanged. Keep the same length style (short subtitle lines) and keep any line break as is.`;
    const schema = { type: "ARRAY", items: { type: "STRING" } };
    const targets = subs.filter(x => !x.translationFailed && x.translatedText && String(x.translatedText).trim());
    const chunks = chunkArray(targets, 40);
    let changed = 0;
    for (let ci = 0; ci < chunks.length; ci++) {
        if (translationAborted) { logTrans('Proofreading ကို ရပ်လိုက်ပါသည်။', 'warn'); return; }
        const chunk = chunks[ci];
        const items = chunk.map((x, i) => ({ n: i + 1, source: x.textLines.join(' / '), translation: x.translatedText }));
        const fi = subs.indexOf(chunk[0]), li = subs.indexOf(chunk[chunk.length - 1]);
        const pair = x => `${x.textLines.join(' / ')} => ${String(x.translatedText || '').replace(/\n/g, ' / ')}`;
        const ctxBefore = fi === -1 ? [] : subs.slice(Math.max(0, fi - TRANSLATE_CONTEXT_LINES), fi).map(pair);
        const ctxAfter = li === -1 ? [] : subs.slice(li + 1, li + 1 + TRANSLATE_CONTEXT_LINES).map(pair);
        const neighbourBlock = (ctxBefore.length || ctxAfter.length)
            ? `Neighbouring lines (source => translation) — FOR CONTEXT ONLY. Do NOT proofread or output these; the array must contain only the numbered Items.\n` +
              (ctxBefore.length ? `Before:\n${ctxBefore.join('\n')}\n` : '') + (ctxAfter.length ? `After:\n${ctxAfter.join('\n')}\n` : '')
            : '';
        const prompt = `You are a careful proofreader for ${targetLang} subtitles.
For each item, compare "translation" with "source" and return the corrected translation.
${fixRules}${pronounRule ? '\nPronouns: ' + pronounRule : ''}
Return a JSON array of strings with exactly ${items.length} items in the same order. No notes.
${glossNames ? `Glossary (keep these forms): ${glossNames}\n` : ''}${contextMemory ? `Global context from the user (story / tone / characters — keep the translation consistent with it):\n${contextMemory}\n` : ''}${custom ? `User instructions:\n${custom}\n` : ''}${neighbourBlock}
Items:
${JSON.stringify(items)}`;
        try {
            const out = await callTransGeminiJson(prompt, schema, timeoutSec, 2);
            if (!Array.isArray(out) || out.length !== chunk.length) { logTrans(`Proofread chunk ${ci + 1}: item အရေအတွက် မကိုက်ပါ — ကျော်ခဲ့သည်`, 'warn'); continue; }
            out.forEach((t, i) => {
                let fixed = String(t).trim();
                if (fixed && fixed !== chunk[i].translatedText) { chunk[i].translatedText = fixed; changed++; }
            });
            logTrans(`Proofread ${ci + 1}/${chunks.length} ✓`, 'ok');
        } catch (e) {
            logTrans(`Proofread chunk ${ci + 1} မအောင်မြင်ပါ (${e.message}) — မူလအတိုင်း ထားသည်`, 'warn');
        }
    }
    logTrans(`Proofreading ပြီးပါပြီ — cue ${changed} ခု ပြင်ခဲ့သည်`, 'ok');
}

// Number of source lines shown before / after each chunk as READ-ONLY context for the model.
// They are never part of the "to translate" list, so cue counts / numbers / timestamps are unaffected.
const TRANSLATE_CONTEXT_LINES = 5;
// Extra instruction for ONE retry run (set by the RETRY button, cleared afterwards): names the exact Latin words
// that were left behind so the model rewrites them in Burmese script.
let translateExtraRule = '';

function buildTranslationPrompt(lines, targetLang, context) {
    const startNum = Math.max(parseInt(context && context.startNumber, 10) || 1, 1); // Manual mode: Part 2 starts at the cue number after Part 1 (301, 601 ...) instead of 1
    const numbered = lines.map((l, i) => `${i + startNum}. ${l.replace(/\n/g, ' / ')}`).join('\n');
    const isMyanmar = targetLang === 'Myanmar (Burmese)';

    const contextMemory = (isContextMemoryEnabled() ? getContextMemory() : '').trim();
    const contextBlock = contextMemory
        ? `\nAdditional context / instructions from the user (follow these while translating):\n${contextMemory}\n`
        : '';
    const customPrompt = (isCustomPromptEnabled() ? getCustomPrompt() : '').trim();
    const customBlock = customPrompt
        ? `\nCustom prompt from the user (highest priority — follow strictly):\n${customPrompt}\n`
        : '';

    const fmtCtx = (arr, startLabel) => arr.map((l, i) => `${startLabel(i)} ${l.replace(/\n/g, ' / ')}`).join('\n');
    const before = (context && context.before) || [];
    const after = (context && context.after) || [];
    const surroundingBlock = (before.length || after.length)
        ? `\nSurrounding context — FOR UNDERSTANDING ONLY (who is speaking, gender, pronouns, sentences that continue across lines). Do NOT translate these lines and do NOT include them in the output; the output array must contain ONLY the numbered lines listed under "Subtitle lines to translate".\n` +
          (before.length ? `Previous lines (just before the first line to translate):\n${fmtCtx(before, i => `[-${before.length - i}]`)}\n` : '') +
          (after.length ? `Next lines (just after the last line to translate):\n${fmtCtx(after, i => `[+${i + 1}]`)}\n` : '')
        : '';

    // Reading-speed budget: per-line maximum length (Burmese characters) derived from how long each cue stays on screen.
    const budgets = (isMyanmar && context && Array.isArray(context.budgets) && context.budgets.length === lines.length) ? context.budgets : null;
    const budgetBlock = budgets
        ? `\nReading-speed budget — the MAXIMUM length of each translated line, counted in visible Burmese characters (a consonant with its vowel signs / tone marks counts as one; a space counts as one), in the same order as the numbered lines:\n${budgets.map((b, i) => `${i + startNum}: ${b}`).join(', ')}\nA subtitle must be readable in the time it is on screen, so condense each line to fit its budget: drop filler particles, repeated pronouns and softeners, shorten polite endings, keep only the key meaning and tone. Never exceed a budget by more than about 10%. Do not drop names or important facts.\n`
        : '';

    const myanmarRules = isMyanmar ? `
- Language precision: translate the meaning accurately for ${targetLang}, based on the actual context of the source line (not a literal word-for-word conversion).
- No romanised words: never leave Chinese / pinyin / English-letter words in the output. Write every person name, place, organisation and cultivation / fantasy term in Burmese script (transliterate by sound when there is no Burmese equivalent) and spell the same name the same way in every line. Only universal acronyms such as OK or TV may stay in Latin letters.${translateExtraRule ? '\n- ' + translateExtraRule : ''}
- Natural spoken Burmese: write the way a native Burmese subtitler would for a drama / anime, so it reads smoothly at a glance. Re-express the idea in the way Burmese speakers actually say it instead of converting each English word one by one (avoid literal calques).
- Use spoken endings (တယ်၊ ပြီ၊ နေပြီ၊ ပါပဲ) rather than formal written endings (သည်၊ ၏). Keep lines short.
- Use ONE intensifier per phrase at most (အတော်လေး / တော်တော် / အရမ်း). NEVER stack two intensifiers for a single "very" (for example do not write "တကယ့်ကို အလွန်အမင်း").
- Do not add new information or extra words that are not implied by the source line (for example do not invent "reach the stage of"). Natural phrasing is good, but the meaning must stay exactly the same.
- Pick words whose feeling matches the scene, and keep the story's own meaning for ambiguous words (use the surrounding lines and the user's context to decide).${pronounRuleText() ? '\n- ' + pronounRuleText() : ''}` : '';

    return `You are a professional subtitle translator localizing a video subtitle file into ${targetLang}.

Rules:
- Translate EACH numbered line into natural, concise, on-screen subtitle style ${targetLang}.
- Return exactly the same number of items, in the same order. Do not merge, split, skip, or renumber lines — each JSON string corresponds to exactly one existing subtitle cue, with its own unchanged number and timestamp; never create a new cue.
- Keep meaning and tone faithful to the source; keep proper nouns / names consistent across lines.
- Do not add explanations, notes, or the original text — only the translation.
- Line length: only break a translated line in two when it is genuinely too long to read comfortably at a glance (roughly beyond ~42 characters, adjusted naturally for the target script's visual width) — a short or already-readable line must stay on a single line, do not wrap it unnecessarily. When a break is needed, insert a single literal "\\n" at a natural phrase boundary inside that same JSON string — never more than 2 lines total, and never as a separate array item. This only reflows text within the cue's existing timestamp block; it must never change the timing or the cue number.
- Output ONLY a JSON array of strings (one translated string per input line) — plain subtitle text with no numbering, no timestamps, and no markdown, ready to be dropped straight into a professional .srt file.${myanmarRules}
${contextBlock}${customBlock}${surroundingBlock}${budgetBlock}
Subtitle lines to translate:
${numbered}`;
}

// Removes "။" "၊" "!" "?" and tidies the double-spacing left behind. It is NOT applied while translating —
// only the STRIP button (after the Burmese translation is finished) calls it.
function sanitizeMyanmarPunctuation(text) {
    return text.replace(/[။၊!?]/g, '').replace(/[ \t]{2,}/g, ' ').trim();
}

// ---- STRIP button: remove ။ ၊ ! ? AFTER the Burmese translation is done ----
const stripMyanmarPunctBtn = document.getElementById('stripMyanmarPunctBtn');

// Removes ။ ၊ ! ? from an ALREADY translated Burmese output (cue text only — numbers and timestamps are
// never touched). Translation itself is unchanged; the user presses this only when they want it.
if (stripMyanmarPunctBtn) stripMyanmarPunctBtn.addEventListener('click', () => {
    if (isTranslating) { showCheckNotice('ဘာသာပြန်နေဆဲ ဖြစ်သည် — ပြီးမှ နှိပ်ပါ'); return; }
    if (!lastTranslatedSubs || lastTranslatedSubs.length === 0) {
        showCheckNotice('ဘာသာပြန်ပြီး output မရှိသေးပါ — အရင် Translate လုပ်ပါ');
        return;
    }
    if (!lastTranslatedSubs.some(s => /[\u1000-\u109F]/.test(String(s.translatedText || '')))) {
        showCheckNotice('မြန်မာဘာသာပြန်ထားတဲ့ output မဟုတ်ပါ — ဒီခလုတ်က မြန်မာစာအတွက်သာ ဖြစ်သည်');
        return;
    }
    let changedCues = 0, removedMarks = 0;
    lastTranslatedSubs.forEach(s => {
        const before = String(s.translatedText || '');
        if (!before) return;
        const after = sanitizeMyanmarPunctuation(before);
        if (!after || after === before) return; // never blank a cue
        removedMarks += (before.match(/[။၊!?]/g) || []).length;
        s.translatedText = after;
        changedCues++;
    });
    const outputSrt = rebuildSrt(lastTranslatedSubs, { preserveIndex: true });
    srtOutput.value = outputSrt;
    srtOutputMeta.textContent = `Subtitles: ${lastTranslatedSubs.length} | Characters: ${outputSrt.length}`;
    renderCheckResults('PUNCTUATION — ။ ၊ ! ? ဖယ်ရှားခြင်း', [],
        changedCues ? `cue ${changedCues} ခုထဲက ပုဒ်ဖြတ် ${removedMarks} ခု ဖယ်ပြီးပါပြီ` : 'ဖယ်စရာ ပုဒ်ဖြတ် မတွေ့ပါ');
});

// ---- GLOSSARY ပြန်သုံး: apply the Glossary to an ALREADY translated output ----
// Deterministic fix for names the model left in Latin letters: add  Luo Wang → (your Burmese spelling)  to the
// Glossary, press this, and every occurrence in the output is replaced — no API call, same spelling everywhere.
const applyGlossaryOutputBtn = document.getElementById('applyGlossaryOutputBtn');
if (applyGlossaryOutputBtn) applyGlossaryOutputBtn.addEventListener('click', () => {
    if (isTranslating) { showCheckNotice('ဘာသာပြန်နေဆဲ ဖြစ်သည် — ပြီးမှ နှိပ်ပါ'); return; }
    if (!lastTranslatedSubs || lastTranslatedSubs.length === 0) {
        showCheckNotice('ဘာသာပြန်ပြီး output မရှိသေးပါ — အရင် Translate လုပ်ပါ');
        return;
    }
    if (!isGlossaryEnabled()) { showCheckNotice('Glossary ကို ပိတ်ထားသည် — အရင် ဖွင့်ပါ'); return; }
    if (getGlossary().filter(g => g.term).length === 0) { showCheckNotice('Glossary ဗလာဖြစ်နေသည် — term / replacement အရင်ထည့်ပါ'); return; }
    let changed = 0;
    lastTranslatedSubs.forEach(s => {
        const before = (s.translatedText !== undefined && s.translatedText !== null) ? String(s.translatedText) : '';
        if (!before) return;
        const after = applyGlossary(before);
        if (after !== before) { s.translatedText = after; changed++; }
    });
    const outputSrt = rebuildSrt(lastTranslatedSubs, { preserveIndex: true });
    srtOutput.value = outputSrt;
    srtOutputMeta.textContent = `Subtitles: ${lastTranslatedSubs.length} | Characters: ${outputSrt.length}`;
    renderCheckResults('GLOSSARY ပြန်သုံးခြင်း', [], changed ? `cue ${changed} ခုကို Glossary အတိုင်း ပြင်ပြီးပါပြီ` : 'ပြင်စရာ မတွေ့ပါ (Glossary term တွေ output ထဲ မပါပါ)');
});

// ---- Reading speed: budget in the translation prompt + READING SPEED FIX button ----
// Burmese needs about twice as many characters as the Chinese line it translates, but the cue keeps the
// Chinese timing — so a typical file ends up around 14 characters/second, too fast to read comfortably.
// Two tools: (1) a per-line character BUDGET sent with the translate prompt so the model condenses the wording,
// (2) READING SPEED FIX, which uses the free gap after each cue to give fast cues more reading time (timing only).
const LS_READING_BUDGET = 'neoyangon_reading_budget';
const translateReadingBudgetInput = document.getElementById('translateReadingBudget');
const fixReadingSpeedBtn = document.getElementById('fixReadingSpeedBtn');
if (translateReadingBudgetInput) {
    const saved = safeLsGet(LS_READING_BUDGET);
    if (saved !== null && saved !== '' && !isNaN(parseInt(saved, 10))) translateReadingBudgetInput.value = parseInt(saved, 10);
    translateReadingBudgetInput.addEventListener('change', () => safeLsSet(LS_READING_BUDGET, String(getReadingBudgetCps())));
}
// Target characters per second for Burmese output; 0 = budget switched off.
function getReadingBudgetCps() {
    if (!translateReadingBudgetInput) return 13;
    const v = parseInt(translateReadingBudgetInput.value, 10);
    if (isNaN(v)) return 13;
    return v <= 0 ? 0 : Math.min(25, Math.max(8, v));
}
// Max characters per cue = (time the cue can stay on screen) × cps. A cue may use the free gap after it (up to +1 s).
function computeReadingBudgets(chunk, cps) {
    const times = chunk.map(s => srtCueTimes(s));
    return chunk.map((s, i) => {
        const t = times[i];
        if (!t) return Math.max(10, Math.round(cps));
        const dur = t.end - t.start;
        const next = times[i + 1];
        const avail = next ? Math.max(dur, Math.min(next.start - 0.08 - t.start, dur + 1.0)) : dur;
        return Math.max(10, Math.round(avail * cps));
    });
}
function readingSpeedRows(subs) {
    const rows = [];
    subs.forEach((s, i) => {
        const t = srtCueTimes(s);
        const text = (s.translatedText !== undefined && s.translatedText !== null) ? String(s.translatedText) : '';
        if (!t || !text.trim()) return;
        const ch = countReadableChars(text);
        rows.push({ i, n: s.originalIndex || (i + 1), start: t.start, dur: t.end - t.start, ch, cps: ch / (t.end - t.start) });
    });
    return rows;
}
// Gives each fast cue more time by moving its END into the free gap before the next cue (never closer than 0.08 s,
// at most 6 s of extra). Starts are never moved, so sync with the speech is untouched. Returns how many cues changed.
function extendForReadingSpeed(subs, target) {
    const MIN_DUR = 1.0, GAP = 0.08, MAX_EXT = 6;
    const items = subs.map(s => {
        const t = srtCueTimes(s);
        const text = (s.translatedText !== undefined && s.translatedText !== null) ? String(s.translatedText) : '';
        return t ? { s, a: t.start, e: t.end, ch: countReadableChars(text) } : null;
    });
    let changed = 0;
    for (let i = 0; i < items.length; i++) {
        const x = items[i];
        if (!x || !x.ch) continue;
        let j = i + 1;
        while (j < items.length && !items[j]) j++;
        const nxt = items[j];
        const deficit = Math.max(MIN_DUR, x.ch / target) - (x.e - x.a);
        if (deficit <= 0.01) continue;
        const room = nxt ? Math.max(0, nxt.a - GAP - x.e) : MAX_EXT;
        const add = Math.min(deficit, room, MAX_EXT);
        if (add < 0.02) continue;
        x.e += add;
        x.s.timeLine = `${formatSrtTimestamp(x.a)} --> ${formatSrtTimestamp(x.e)}`;
        changed++;
    }
    return changed;
}
if (fixReadingSpeedBtn) fixReadingSpeedBtn.addEventListener('click', () => {
    if (isTranslating) { showCheckNotice('ဘာသာပြန်နေဆဲ ဖြစ်သည် — ပြီးမှ နှိပ်ပါ'); return; }
    if (!lastTranslatedSubs || lastTranslatedSubs.length === 0) {
        showCheckNotice('ဘာသာပြန်ပြီး output မရှိသေးပါ — အရင် Translate လုပ်ပါ');
        return;
    }
    const target = getReadingBudgetCps() || 14;
    const before = readingSpeedRows(lastTranslatedSubs);
    const over = (rows, t) => rows.filter(r => r.cps > t).length;
    const changed = extendForReadingSpeed(lastTranslatedSubs, target);
    const after = readingSpeedRows(lastTranslatedSubs);
    const outputSrt = rebuildSrt(lastTranslatedSubs, { preserveIndex: true });
    srtOutput.value = outputSrt;
    srtOutputMeta.textContent = `Subtitles: ${lastTranslatedSubs.length} | Characters: ${outputSrt.length}`;

    const avg = (rows) => rows.length ? rows.reduce((n, r) => n + r.cps, 0) / rows.length : 0;
    const issues = [];
    after.filter(r => r.cps > 18).sort((a, b) => b.cps - a.cps).slice(0, 10).forEach(r => {
        issues.push(`#${r.n} [${formatTime(r.start)}] ${r.cps.toFixed(0)}/s (${r.ch} အက္ခရာ / ${r.dur.toFixed(1)}s) — အချိန်မလောက်လို့ စာကို တိုတိုပြန်ရေးမှ ရမည်`);
    });
    const title = `READING SPEED FIX — ပျမ်းမျှ ${avg(before).toFixed(1)} → ${avg(after).toFixed(1)} အက္ခရာ/စက္ကန့် | ${target}/s ထက်မြန်တဲ့ cue ${over(before, target)} → ${over(after, target)} ခု | ၂၀/s ထက်မြန်တာ ${over(before, 20)} → ${over(after, 20)} ခု | time တိုးပေးတဲ့ cue ${changed} ခု`;
    renderCheckResults(title, issues, '၁၈/s ထက်မြန်တဲ့ cue မကျန်တော့ပါ — ဖတ်ရှုနှုန်း အဆင်ပြေပါပြီ');
});


function extractJsonArray(raw) {
    let cleaned = raw.trim();
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/```\s*$/, '').trim();
    try {
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed)) return parsed;
    } catch (e) { /* fall through to regex extraction */ }

    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
        try {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed)) return parsed;
        } catch (e) { /* give up below */ }
    }
    throw new Error('JSON array parse failed');
}

const GEMINI_QUOTA_MSG = 'Gemini quota ကုန်နေပါတယ်၊ နောက်မှ ပြန်လုပ်ပါ (ဒါမှမဟုတ် Manual mode သုံးပါ)';
function makeGeminiQuotaError() {
    const e = new Error(GEMINI_QUOTA_MSG);
    e.geminiQuotaGone = true;
    return e;
}
async function translateChunkWithRetry(chunk, targetLang, maxRetries, timeoutSec, context) {
    const lines = chunk.map(s => s.textLines.join('\n'));
    let cred = nextTransCredential();
    let lastErr;

    for (let attempt = 0; attempt < Math.max(maxRetries, 1); attempt++) {
        if (translationAborted) throw new Error('Stopped by user');

        // every key out of quota for today -> stop (do not keep firing requests); keys that are only resting -> wait for one to come back
        if (geminiQuotaGone()) throw makeGeminiQuotaError();
        await waitForHealthyKey(() => translationAborted, msg => logTrans(msg, 'warn'));
        if (translationAborted) throw new Error('Stopped by user');
        if (geminiQuotaGone()) throw makeGeminiQuotaError();
        if (!cred || !isKeyHealthy(cred.key)) cred = nextTransCredential();

        const controller = new AbortController();
        activeTransControllers.push(controller);
        const timer = setTimeout(() => controller.abort(), Math.max(timeoutSec, 1) * 1000);

        try {
            const budgetCps = (targetLang === 'Myanmar (Burmese)') ? getReadingBudgetCps() : 0;
            const promptContext = budgetCps ? Object.assign({}, context, { budgets: computeReadingBudgets(chunk, budgetCps) }) : context;
            const prompt = buildTranslationPrompt(lines, targetLang, promptContext);
            const payload = {
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: { type: "ARRAY", items: { type: "STRING" } }
                }
            };
            const apiUrl = `https://vpn2-pro.herher650.workers.dev/?https://generativelanguage.googleapis.com/v1beta/models/${cred.model}:generateContent?key=${cred.key}`;

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);

            if (!response.ok) {
                if ([400, 401, 403, 404, 429].includes(response.status)) {
                    logTrans(`HTTP ${response.status} — key/model rotating...`, 'warn');
                    cred = advanceTransCredential();
                    lastErr = new Error(`HTTP ${response.status}`);
                    if (!translationAborted) await sleep(retryBackoffMs(attempt));
                    continue;
                }
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!raw) throw new Error('Empty response from model');

            const arr = extractJsonArray(raw);
            if (!Array.isArray(arr) || arr.length !== lines.length) {
                throw new Error(`Line count mismatch (expected ${lines.length}, got ${arr ? arr.length : 0})`);
            }

            return arr.map(t => {
                let out = applyGlossary(String(t));
                return out;
            });

        } catch (e) {
            clearTimeout(timer);
            if (e.name === 'AbortError') {
                lastErr = new Error('Timeout');
                logTrans(`Timeout (${timeoutSec}s) — retrying...`, 'warn');
            } else {
                lastErr = e;
            }
            cred = advanceTransCredential();
        } finally {
            activeTransControllers = activeTransControllers.filter(c => c !== controller);
        }
        if (!translationAborted) await sleep(retryBackoffMs(attempt));
    }

    throw lastErr || new Error('All retries failed');
}

// =============================================================
// Worker-pool driven multi-chunk translation
// =============================================================
async function translateSrtWithWorkers(subs, chunkSize, targetLang, workerCount, maxRetries, timeoutSec, contextList) {
    const chunks = chunkArray(subs, chunkSize);
    const results = new Array(chunks.length);
    const failedIdx = new Set(); // chunk indices currently sitting on untranslated fallback text
    let quotaStop = false;       // every Gemini key is out of quota for today: stop sending, keep the rest as original text
    window.geminiQuotaStopped = false;

    renderWorkerGrid(workerCount);
    updateTransProgress(0, chunks.length);

    // Runs a worker pool over a specific list of chunk indices. Used for the initial
    // full sweep, and again afterwards for recovery rounds over chunks that came back
    // untranslated (so a timestamp isn't left in the source language just because it
    // hit a timeout once).
    async function runPass(indices, trackProgress) {
        let cursor = 0;
        let doneInPass = 0;

        async function workerLoop(workerId) {
            while (true) {
                if (translationAborted || quotaStop) return;
                const myPos = cursor++;
                if (myPos >= indices.length) return;
                const myChunkIdx = indices[myPos];

                setWorkerStatus(workerId, 'busy', myChunkIdx + 1, chunks.length);
                logTrans(`Worker ${workerId + 1} → chunk ${myChunkIdx + 1}/${chunks.length} စတင်နေသည်...`);

                try {
                    // Neighbours are looked up in the FULL cue list (by object identity), so a RETRY run over
                    // scattered failed cues still shows the real lines around them, not just the failed ones.
                    const fullList = contextList || subs;
                    const thisChunk = chunks[myChunkIdx];
                    const firstIdx = fullList.indexOf(thisChunk[0]);
                    const lastIdx = fullList.indexOf(thisChunk[thisChunk.length - 1]);
                    const context = (firstIdx === -1 || lastIdx === -1) ? { before: [], after: [] } : {
                        before: fullList.slice(Math.max(0, firstIdx - TRANSLATE_CONTEXT_LINES), firstIdx).map(x => x.textLines.join('\n')),
                        after: fullList.slice(lastIdx + 1, lastIdx + 1 + TRANSLATE_CONTEXT_LINES).map(x => x.textLines.join('\n'))
                    };
                    results[myChunkIdx] = await translateChunkWithRetry(chunks[myChunkIdx], targetLang, maxRetries, timeoutSec, context);
                    setWorkerStatus(workerId, 'done', myChunkIdx + 1, chunks.length);
                    logTrans(`Chunk ${myChunkIdx + 1}/${chunks.length} ပြီးပါပြီ ✓`, 'ok');
                    failedIdx.delete(myChunkIdx);
                } catch (e) {
                    if (results[myChunkIdx] === undefined) {
                        results[myChunkIdx] = chunks[myChunkIdx].map(s => s.textLines.join('\n')); // fallback: keep original text until a later pass can recover it
                    }
                    failedIdx.add(myChunkIdx);
                    setWorkerStatus(workerId, 'error', myChunkIdx + 1, chunks.length);
                    if (e && e.geminiQuotaGone) {
                        if (!quotaStop) { quotaStop = true; window.geminiQuotaStopped = true; logTrans(`${GEMINI_QUOTA_MSG}`, 'err'); }
                    } else {
                        logTrans(`Chunk ${myChunkIdx + 1} error: ${e.message} (မူရင်းစာသား ထားရစ်မည်)`, 'err');
                    }
                }

                doneInPass++;
                if (trackProgress) updateTransProgress(doneInPass, chunks.length);
            }
        }

        const effectiveWorkers = Math.max(1, Math.min(workerCount, indices.length || 1));
        const pool = [];
        for (let i = 0; i < effectiveWorkers; i++) pool.push(workerLoop(i));
        await Promise.all(pool);
    }

    await runPass(chunks.map((_, i) => i), true);

    // Recovery sweeps: a chunk that exhausted translateChunkWithRetry's own internal
    // retries is still sitting on its original untranslated text at this point. Check
    // for any such chunks and give them a few more full attempts so a timestamp that
    // only failed because of a one-off timeout still ends up translated, instead of
    // being left in the source language for good.
    const MAX_RECOVERY_PASSES = 2;
    for (let pass = 1; pass <= MAX_RECOVERY_PASSES && failedIdx.size > 0 && !translationAborted && !quotaStop; pass++) {
        const retryList = Array.from(failedIdx);
        logTrans(`ဘာသာမပြန်ဘဲ ကျန်နေသော chunk ${retryList.length} ခုကို ထပ်မံ ပြန်ကြိုးစားနေသည် (အကြိမ် ${pass})...`, 'warn');
        const beforeCount = failedIdx.size;
        await runPass(retryList, false);
        if (failedIdx.size === beforeCount) break; // this round recovered nothing — further rounds won't help, stop here
    }

    if (quotaStop) {
        // chunks nobody got to are kept as original text too and flagged, so RETRY can pick them up later
        chunks.forEach((chunk, ci) => {
            if (results[ci] === undefined) { results[ci] = chunk.map(s => s.textLines.join('\n')); failedIdx.add(ci); }
        });
        if (!translationAborted) logTrans(`ဘာသာမပြန်ရသေးတဲ့ chunk ${failedIdx.size} ခုကို မူရင်းစာအတိုင်း ထားခဲ့ပါတယ် — နောက်မှ RETRY နှိပ်ပါ`, 'warn');
    } else if (!translationAborted) {
        if (failedIdx.size > 0) {
            logTrans(`Chunk ${failedIdx.size} ခုသည် ထပ်ခါထပ်ခါ ကြိုးစားပြီးလည်း ဘာသာပြန်မရခဲ့ပါ — မူရင်းစာသားဖြင့်သာ ထားရစ်ပါမည်`, 'err');
        } else {
            logTrans('Chunk အားလုံး ဘာသာပြန်ပြီးပါပြီ ✓', 'ok');
        }
    }

    chunks.forEach((chunk, ci) => {
        const chunkStillFailed = failedIdx.has(ci);
        chunk.forEach((sub, si) => {
            sub.translatedText = (results[ci] && results[ci][si] !== undefined) ? results[ci][si] : sub.textLines.join('\n');
            sub.translationFailed = chunkStillFailed; // used by the output panel's "untranslated check" button
        });
    });

    return subs;
}

// =============================================================
// Progress / Log / Worker-grid UI helpers
// =============================================================
function updateTransProgress(done, total) {
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    transPctBadge.textContent = `${pct}%`;
    transProgressFill.style.width = `${pct}%`;
}

const logTrans = makeLogger(transLogBox);

function renderWorkerGrid(count) {
    transWorkerGrid.innerHTML = '';
    for (let i = 0; i < count; i++) {
        const chip = document.createElement('span');
        chip.className = 'worker-chip';
        chip.id = `workerChip${i}`;
        chip.textContent = `W${i + 1}: idle`;
        transWorkerGrid.appendChild(chip);
    }
}

function setWorkerStatus(workerId, status, chunkNum, totalChunks) {
    const chip = document.getElementById(`workerChip${workerId}`);
    if (!chip) return;
    chip.classList.remove('worker-busy', 'worker-done', 'worker-error');
    if (status === 'busy') {
        chip.classList.add('worker-busy');
        chip.textContent = `W${workerId + 1}: #${chunkNum}/${totalChunks}`;
    } else if (status === 'done') {
        chip.classList.add('worker-done');
        chip.textContent = `W${workerId + 1}: ✓ #${chunkNum}`;
    } else if (status === 'error') {
        chip.classList.add('worker-error');
        chip.textContent = `W${workerId + 1}: ✗ #${chunkNum}`;
    }
}

// =============================================================
// SRT input meta / file loading
// =============================================================
function updateSrtInputMeta() {
    const subs = parseSrt(srtInput.value);
    const chunkSize = Math.max(parseInt(chunkSizeInput.value, 10) || 30, 1);
    const chunkCount = subs.length ? Math.ceil(subs.length / chunkSize) : 0;
    const droppedNote = subs.droppedCount ? ` | ⚠ Format မမှန်ကန်၍ ကျော်ထားသော cue: ${subs.droppedCount}` : '';
    srtInputMeta.textContent = `Subtitles: ${subs.length} | Chunks: ${chunkCount}${droppedNote}`;
}

srtInput.addEventListener('input', updateSrtInputMeta);
chunkSizeInput.addEventListener('input', updateSrtInputMeta);

srtFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    lastSrtSourceFileName = file.name.replace(/\.[^./]+$/, '');
    const reader = new FileReader();
    reader.onload = (evt) => {
        srtInput.value = evt.target.result;
        updateSrtInputMeta();
    };
    reader.readAsText(file, 'UTF-8');
});

clearSrtBtn.addEventListener('click', () => {
    srtInput.value = '';
    srtOutput.value = '';
    srtOutputMeta.textContent = '';
    outputDoneBadge.classList.add('hidden');
    lastTranslatedSubs = null;
    lastSrtSourceFileName = null;
    srtOutputFilenameInput.value = '';
    srtCheckResultsBox.classList.add('hidden');
    srtCheckResultsBox.innerHTML = '';
    updateSrtInputMeta();
});

// =============================================================
// Output panel checks: timestamp errors + still-untranslated lines
// =============================================================
// Parses an SRT timestamp into milliseconds. Tries the strict standard format first
// (fast path, matches the overwhelming majority of cues). Falls back to a lenient parser
// for common non-standard variants that Gemini (and other providers) occasionally drift
// into — especially on short/odd-length tail chunks — such as a colon or period before the
// milliseconds instead of a comma, or a collapsed/missing hours field (MM:SS,mmm instead of
// HH:MM:SS,mmm). A stricter, exact-match-only version of this function used to return null
// on ANY such deviation, which caused offsetSrtTimestamps() to silently leave that cue's
// timestamp un-shifted (still relative to its own chunk, not the full media timeline) —
// producing SRTs where the last chunk's cues appear clustered near the START of the file
// instead of near the end, with no warning that anything had gone wrong.
function parseSrtTimestampToMs(ts) {
    const t = ts.trim();
    let m = t.match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/);
    if (m) {
        const [, hh, mm, ss, ms] = m;
        return ((parseInt(hh, 10) * 3600 + parseInt(mm, 10) * 60 + parseInt(ss, 10)) * 1000) + parseInt(ms, 10);
    }
    // Lenient fallback: optional 1-2 digit hour group, required minute:second, then any of
    // , . : as the ms separator, with a 1-3 digit ms field (padded out to milliseconds).
    m = t.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})[.,:](\d{1,3})$/);
    if (!m) return null;
    const [, hh, mm, ss, msRaw] = m;
    const ms = parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10);
    return ((parseInt(hh || '0', 10) * 3600 + parseInt(mm, 10) * 60 + parseInt(ss, 10)) * 1000) + ms;
}

// Scans cue timestamps for format errors, zero/negative duration, overlaps with the
// previous cue, and (when mediaDurationSec is supplied) cues that start/end past the
// actual media length — the common issues that break playback sync in a video player.
// mediaDurationSec is optional so existing callers (Translator tab, which has no media
// file, only the SRT text) keep working unchanged.
function checkSrtTimestamps(subs, mediaDurationSec = null) {
    const issues = [];
    let prevEndMs = -1;
    const durationMs = (typeof mediaDurationSec === 'number' && isFinite(mediaDurationSec))
        ? Math.round(mediaDurationSec * 1000)
        : null;
    subs.forEach((s, i) => {
        const parts = s.timeLine.split('-->').map(p => p.trim());
        if (parts.length !== 2) {
            issues.push(`#${s.originalIndex || (i + 1)}: timestamp line format မှားနေသည် — "${s.timeLine}"`);
            return;
        }
        const startMs = parseSrtTimestampToMs(parts[0]);
        const endMs = parseSrtTimestampToMs(parts[1]);
        const num = s.originalIndex || (i + 1);
        if (startMs === null || endMs === null) {
            issues.push(`#${num}: timestamp format မှန်ကန်မှုမရှိပါ (HH:MM:SS,mmm ဖြစ်ရပါမည်) — "${s.timeLine}"`);
            return;
        }
        if (endMs <= startMs) {
            issues.push(`#${num}: အဆုံးအချိန်သည် အစချိန်ထက် စောနေသည်/တူနေသည် — "${s.timeLine}"`);
        }
        if (prevEndMs !== -1 && startMs < prevEndMs) {
            issues.push(`#${num}: ရှေ့ subtitle နှင့် timestamp ထပ်နေသည် (overlap) — "${s.timeLine}"`);
        }
        if (durationMs !== null && startMs > durationMs) {
            issues.push(`#${num}: media အရှည် (${formatSrtTimestamp(durationMs / 1000)}) ထက်ကျော်ပြီးမှ subtitle စတင်နေသည် — "${s.timeLine}"`);
        } else if (durationMs !== null && endMs > durationMs) {
            issues.push(`#${num}: media အရှည် (${formatSrtTimestamp(durationMs / 1000)}) ကျော်၍ အဆုံးသတ်နေသည် — "${s.timeLine}"`);
        }
        prevEndMs = Math.max(prevEndMs, endMs);
    });
    return issues;
}

// Flags any line still sitting on its original (untranslated) text — either because
// translateSrtWithWorkers marked its chunk as still-failed after all recovery passes,
// or because the translated text happens to be identical to the source text.
// Latin words left inside a Burmese translation of a Chinese / Japanese / Korean cue = romanised (pinyin / romaji)
// names or terms that were never turned into Burmese script ("Luo Wang", "Xiantian"). Universal acronyms and
// anything the user's own Glossary deliberately writes in Latin letters are not counted.
const LATIN_OK_RE = /^(?:OK|TV|ID|VIP|DNA|CEO|PK|AI|UFO|CD|DJ|GPS|SMS|USB|WiFi|VS|NPC|BOSS|APP|SOS|VR)$/i;
function latinLeftoverTerms(sub) {
    const source = sub.textLines.join(' ');
    if (!/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(source)) return [];
    const translated = (sub.translatedText !== undefined && sub.translatedText !== null) ? String(sub.translatedText) : '';
    if (!/[\u1000-\u109F]/.test(translated)) return [];
    const glossaryLatin = new Set();
    getGlossary().forEach(g => (String(g.replacement || '').match(/[A-Za-z][A-Za-z'’-]*[A-Za-z]/g) || []).forEach(w => glossaryLatin.add(w.toLowerCase())));
    const phrases = translated.match(/[A-Za-z][A-Za-z'’-]*[A-Za-z](?: [A-Za-z][A-Za-z'’-]*[A-Za-z])*/g) || [];
    return phrases.filter(p => !p.split(' ').every(w => LATIN_OK_RE.test(w) || glossaryLatin.has(w.toLowerCase())));
}

function checkUntranslatedLines(subs) {
    const issues = [];
    subs.forEach((s, i) => {
        const original = s.textLines.join('\n').trim();
        const translated = (s.translatedText !== undefined && s.translatedText !== null) ? String(s.translatedText).trim() : '';
        if (s.translationFailed || (translated && translated === original)) {
            const preview = original.length > 60 ? original.slice(0, 60) + '…' : original;
            issues.push(`#${s.originalIndex || (i + 1)} [${s.timeLine.split('-->')[0].trim()}]: "${preview}"`);
        }
    });
    // Romanised names left in Latin letters (e.g. "Luo Wang") — listed per cue, then summed up per term.
    const termCount = new Map();
    subs.forEach((s, i) => {
        const terms = latinLeftoverTerms(s);
        if (!terms.length) return;
        terms.forEach(t => termCount.set(t, (termCount.get(t) || 0) + 1));
        const src = s.textLines.join(' ');
        issues.push(`#${s.originalIndex || (i + 1)} [${s.timeLine.split('-->')[0].trim()}]: Latin စာလုံးကျန် "${terms.join(', ')}" ← "${src.length > 40 ? src.slice(0, 40) + '…' : src}"`);
    });
    if (termCount.size) {
        issues.push(`မြန်မာစာ မပြောင်းရသေးတဲ့ Latin စာလုံး: ${[...termCount].map(([t, n]) => `${t} ×${n}`).join(' | ')} — Glossary ထဲ ထည့်ပြီး "GLOSSARY ပြန်သုံး" နှိပ်ပါ (ဒါမှမဟုတ် RETRY နှိပ်ပါ)`);
    }
    return issues;
}

// Same test checkUntranslatedLines uses, exposed separately so the RETRY button can
// pull out the actual sub objects (not just format a message about them).
function findUntranslatedSubs(subs) {
    return subs.filter(s => {
        const original = s.textLines.join('\n').trim();
        const translated = (s.translatedText !== undefined && s.translatedText !== null) ? String(s.translatedText).trim() : '';
        return s.translationFailed || (translated && translated === original) || latinLeftoverTerms(s).length > 0;
    });
}

// targetBox defaults to the Translator tab's results box so this stays a drop-in
// replacement for the two call sites below; the Transcribe tab's check button passes
// transcribeCheckResultsBox explicitly instead.
function renderCheckResults(title, issues, emptyMsg, targetBox = srtCheckResultsBox) {
    targetBox.classList.remove('hidden');
    targetBox.innerHTML = '';
    const header = document.createElement('div');
    header.className = 'font-mono text-[10px] text-purple-300 uppercase tracking-widest mb-1';
    header.textContent = title;
    targetBox.appendChild(header);

    if (issues.length === 0) {
        const line = document.createElement('div');
        line.className = 'log-entry-ok';
        line.textContent = `✓ ${emptyMsg}`;
        targetBox.appendChild(line);
        return;
    }
    issues.forEach(msg => {
        const line = document.createElement('div');
        line.className = 'log-entry-err';
        line.textContent = `✗ ${msg}`;
        targetBox.appendChild(line);
    });
}

function showCheckNotice(msg, targetBox = srtCheckResultsBox) {
    targetBox.classList.remove('hidden');
    targetBox.innerHTML = '';
    const line = document.createElement('div');
    line.className = 'log-entry-warn';
    line.textContent = msg;
    targetBox.appendChild(line);
}

checkTimestampsOutputBtn.addEventListener('click', () => {
    const subs = lastTranslatedSubs || parseSrt(srtOutput.value);
    if (!subs || subs.length === 0) {
        showCheckNotice('SRT output မရှိသေးပါ — အရင် Translate လုပ်ပါ');
        return;
    }
    const issues = checkSrtTimestamps(subs);
    renderCheckResults(`TIMESTAMP CHECK — ${subs.length} lines စစ်ဆေးပြီး`, issues, 'Timestamp error များ မတွေ့ပါ');
});

checkUntranslatedBtn.addEventListener('click', () => {
    if (!lastTranslatedSubs || lastTranslatedSubs.length === 0) {
        showCheckNotice('Translate လုပ်ပြီးမှသာ ဒီ check ကို လုပ်နိုင်ပါသည်');
        return;
    }
    const issues = checkUntranslatedLines(lastTranslatedSubs);
    renderCheckResults(`ဘာသာမပြန်ရသေးသော lines — ${lastTranslatedSubs.length} lines စစ်ဆေးပြီး`, issues, 'အားလုံး ဘာသာပြန်ပြီးပါပြီ');
});

// =============================================================
// RETRY: re-translate only the cues still sitting on untranslated text.
// Re-uses the SAME sub objects that live inside lastTranslatedSubs (not copies) —
// translateSrtWithWorkers mutates sub.translatedText/sub.translationFailed in place,
// so running it over just this filtered subset automatically updates them inside
// lastTranslatedSubs too, with everything else in the SRT left untouched.
// =============================================================
let isRetryingUntranslated = false;

retryUntranslatedBtn.addEventListener('click', async () => {
    if (isTranslating || isRetryingUntranslated) return;

    if (!lastTranslatedSubs || lastTranslatedSubs.length === 0) {
        showCheckNotice('Translate လုပ်ပြီးမှသာ ဒီ retry ကို လုပ်နိုင်ပါသည်');
        return;
    }
    const failedSubs = findUntranslatedSubs(lastTranslatedSubs);
    if (failedSubs.length === 0) {
        showCheckNotice('ပြန်ဘာသာပြန်ရန် ကျန်နေသော line မရှိပါ — အားလုံး ဘာသာပြန်ပြီးပါပြီ');
        return;
    }
    if (getKeys().length === 0) {
        logTrans('ERROR: API key မရှိပါ — "Text to Speech" tab ထဲက Key panel တွင် key ထည့်ပါ', 'err');
        return;
    }

    isRetryingUntranslated = true;
    translationAborted = false;
    retryUntranslatedBtn.disabled = true;
    retryUntranslatedBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> RETRYING...';
    stopTranslateBtn.disabled = false;
    transProgressPanel.classList.remove('hidden');

    const chunkSize = Math.max(parseInt(chunkSizeInput.value, 10) || 30, 1);
    const maxRetries = Math.max(parseInt(maxRetriesInput.value, 10) || 3, 1);
    const timeoutSec = Math.max(parseInt(timeoutSecInput.value, 10) || 60, 5);
    const workerCount = Math.max(parseInt(workerCountInput.value, 10) || 3, 1);
    const targetLang = targetLangSelect.value;

    logTrans(`ဘာသာမပြန်ရသေးသော cue ${failedSubs.length} ခုကို ပြန်ကြိုးစားနေသည်...`, 'warn');

    try {
        const leftoverTerms = [...new Set(failedSubs.flatMap(latinLeftoverTerms))];
        translateExtraRule = leftoverTerms.length
            ? `These words were left in Latin letters in the previous attempt: ${leftoverTerms.map(t => `"${t}"`).join(', ')}. Write each of them in Burmese script (by sound), never in Latin letters, and keep one spelling for each.`
            : '';
        if (leftoverTerms.length) logTrans(`Latin စာလုံး ${leftoverTerms.join(', ')} ကို မြန်မာစာနဲ့ ပြန်ရေးခိုင်းမည်`, 'warn');
        try {
            await translateSrtWithWorkers(failedSubs, chunkSize, targetLang, workerCount, maxRetries, timeoutSec, lastTranslatedSubs);
        } finally {
            translateExtraRule = '';
        }

        const outputSrt = rebuildSrt(lastTranslatedSubs, { preserveIndex: true });
        srtOutput.value = outputSrt;
        srtOutputMeta.textContent = `Subtitles: ${lastTranslatedSubs.length} | Characters: ${outputSrt.length}`;

        const remaining = checkUntranslatedLines(lastTranslatedSubs);
        renderCheckResults(`ဘာသာမပြန်ရသေးသော lines — ${lastTranslatedSubs.length} lines စစ်ဆေးပြီး`, remaining, 'အားလုံး ဘာသာပြန်ပြီးပါပြီ');

        if (remaining.length === 0) {
            logTrans('ကျန်နေသော line များ အားလုံး ဘာသာပြန်ပြီးပါပြီ ✓', 'ok');
        } else {
            logTrans(`ပြန်ကြိုးစားပြီးနောက် line ${remaining.length} ခု ဆက်ကျန်နေပါသည် — ထပ် RETRY နှိပ်နိုင်ပါသည်`, 'warn');
        }
    } catch (err) {
        console.error('Retry Untranslated Error:', err);
        logTrans(`FAILED: ${err.message}`, 'err');
    } finally {
        isRetryingUntranslated = false;
        retryUntranslatedBtn.disabled = false;
        retryUntranslatedBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> ကျန်တာပြန်ဘာသာပြန်ရန် (RETRY)';
        stopTranslateBtn.disabled = true;
    }
});


// =============================================================
// Main translate handler
// =============================================================
let isTranslating = false;

async function handleTranslateSrt() {
    const rawSrt = srtInput.value.trim();
    if (!rawSrt) {
        logTrans('ERROR: SRT စာသား မထည့်ရသေးပါ', 'err');
        srtInput.focus();
        return;
    }
    if (getKeys().length === 0) {
        logTrans('ERROR: API key မရှိပါ — "Text to Speech" tab ထဲက Key panel တွင် key ထည့်ပါ', 'err');
        return;
    }

    const subs = parseSrt(rawSrt);
    if (subs.length === 0) {
        logTrans('ERROR: SRT format မှန်ကန်စွာ parse လုပ်၍မရပါ', 'err');
        return;
    }
    if (subs.droppedCount > 0) {
        logTrans(`သတိပေးချက်: format မမှန်ကန်သော cue ${subs.droppedCount} ခုကို parse လုပ်စဉ် ကျော်ခဲ့ပါသည် — output SRT တွင် ဒီ cue များ ပါဝင်မည် မဟုတ်ပါ`, 'warn');
    }

    if (isTranslating) return;
    isTranslating = true;
    translationAborted = false;

    // Guarantee the textarea's current text is what gets used this run, even if the
    // user never clicked SAVE (the 'input' auto-save above covers normal typing, this
    // is just a hard guarantee against any race).
    if (globalContextMemory) saveContextMemory(globalContextMemory.value);
    if (isContextMemoryEnabled() && getContextMemory().trim()) {
        logTrans('Global Context Memory ပါဝင်စေပြီး ဘာသာပြန်ပါမည်', 'ok');
    }

    const chunkSize = Math.max(parseInt(chunkSizeInput.value, 10) || 30, 1);
    const maxRetries = Math.max(parseInt(maxRetriesInput.value, 10) || 3, 1);
    const timeoutSec = Math.max(parseInt(timeoutSecInput.value, 10) || 60, 5);
    const workerCount = Math.max(parseInt(workerCountInput.value, 10) || 3, 1);
    const targetLang = targetLangSelect.value;

    translateBtn.disabled = true;
    translateBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i><span>TRANSLATING...</span>';
    stopTranslateBtn.disabled = false;
    outputDoneBadge.classList.add('hidden');
    transProgressPanel.classList.remove('hidden');
    transLogBox.innerHTML = '';
    srtOutput.value = '';
    srtCheckResultsBox.classList.add('hidden');
    srtCheckResultsBox.innerHTML = '';

    logTrans(`SRT ${subs.length} subtitles / ${Math.ceil(subs.length / chunkSize)} chunks / ${workerCount} workers ဖြင့် ဘာသာပြန်စတင်ပါပြီ → ${targetLang}`);

    try {
        const translatedSubs = await translateSrtWithWorkers(subs, chunkSize, targetLang, workerCount, maxRetries, timeoutSec);

        if (translationAborted) {
            logTrans('User မှ ရပ်တန့်လိုက်ပါသည်။', 'warn');
        }

        lastTranslatedSubs = translatedSubs;
        const outputSrt = rebuildSrt(translatedSubs, { preserveIndex: true });
        srtOutput.value = outputSrt;
        srtOutputMeta.textContent = `Subtitles: ${translatedSubs.length} | Characters: ${outputSrt.length}`;
        if (!srtOutputFilenameInput.value.trim()) {
            srtOutputFilenameInput.value = lastSrtSourceFileName ? `${lastSrtSourceFileName}_${targetLang}` : `translated_${targetLang}_${Date.now()}`;
        }
        if (!translationAborted && !window.geminiQuotaStopped && isProofreadEnabled()) {
            logTrans('Proofreading pass စတင်ပါပြီ...');
            await proofreadTranslatedSubs(translatedSubs, targetLang, timeoutSec);
            const proofed = rebuildSrt(translatedSubs, { preserveIndex: true });
            srtOutput.value = proofed;
            srtOutputMeta.textContent = `Subtitles: ${translatedSubs.length} | Characters: ${proofed.length}`;
        }
        if (targetLang === 'Myanmar (Burmese)') {
            const countOf = re => translatedSubs.filter(x => re.test(String(x.translatedText || ''))).length;
            const male = countOf(/ကျွန်တော်|ကျွန်တော့်/), female = countOf(/ကျွန်မ/);
            if (male && female) logTrans(`သတိပေးချက်: "ကျွန်တော်" ${male} ကြောင်း၊ "ကျွန်မ" ${female} ကြောင်း နှစ်မျိုးလုံး ပါနေသည် — ကျား/မ ရောနေနိုင်ပါသည်၊ Character notes (AUTO-EXTRACT) စစ်ပါ`, 'warn');
        }
        if (translationAborted) {
            logTrans('တစ်စိတ်တစ်ပိုင်းသာ ပြီးပါသည် (ရပ်တန့်ထားသည်) — မပြန်ရသေးသော cue များကို RETRY နှိပ်ပါ။', 'warn');
        } else if (window.geminiQuotaStopped) {
            logTrans('တစ်စိတ်တစ်ပိုင်းသာ ပြီးပါသည် (Gemini quota ကုန်နေသည်) — မပြန်ရသေးသော cue များကို နောက်မှ RETRY နှိပ်ပါ။', 'warn');
        } else {
            outputDoneBadge.classList.remove('hidden');
            logTrans('ဘာသာပြန်ခြင်း အားလုံးပြီးဆုံးပါပြီ ✓', 'ok');
            if (window.History2) History2.fromTranslate();
        }

    } catch (err) {
        console.error('SRT Translation Error:', err);
        logTrans(`FAILED: ${err.message}`, 'err');
    } finally {
        isTranslating = false;
        translateBtn.disabled = false;
        translateBtn.innerHTML = '<i class="fa-solid fa-bolt text-yellow-300 text-base"></i><span>TRANSLATE</span>';
        stopTranslateBtn.disabled = true;
    }
}

function handleStopTranslate() {
    translationAborted = true;
    activeTransControllers.forEach(c => { try { c.abort(); } catch (e) {} });
    activeTransControllers = [];
    logTrans('ရပ်တန့်ရန် တောင်းဆိုလိုက်ပါသည်... လက်ရှိ chunk များ ပြီးဆုံးသည်နှင့် ရပ်ပါမည်။', 'warn');
    stopTranslateBtn.disabled = true;
}

// =============================================================
// Translator: Manual mode — copy the prompt, translate in ChatGPT / Gemini / Claude, paste the JSON back
// (same idea as AI Recap › Step 3 › Manual; results go into the same cue list the Auto mode fills,
//  so Download / Copy / TIMESTAMP CHECK / CHECK / RETRY / STRIP all keep working on them)
// =============================================================
const LS_TRANS_MODE = 'neoyangon_trans_mode';
const transModeAutoBtn = document.getElementById('transModeAutoBtn');
const transModeManualBtn = document.getElementById('transModeManualBtn');
const transManualBox = document.getElementById('transManualBox');
const transPartBox = document.getElementById('transPartBox');
const transPartSelect = document.getElementById('transPartSelect');
const transCopyTranslateBtn = document.getElementById('transCopyTranslateBtn');
const transCopyRetellBtn = document.getElementById('transCopyRetellBtn');
const transManualPrompt = document.getElementById('transManualPrompt');
const transManualPaste = document.getElementById('transManualPaste');
const transImportBtn = document.getElementById('transImportBtn');
const TRANS_MODE_BASE = 'flex-1 px-4 py-2.5 rounded-lg font-mono text-xs font-bold tracking-widest border transition-all ';
const TRANS_MODE_ON = 'bg-gradient-to-r from-pink-600 via-purple-600 to-cyan-600 text-white border-transparent shadow-[0_0_20px_rgba(255,0,85,0.4)]';
const TRANS_MODE_OFF = 'bg-black/40 text-cyan-300 border-cyan-500/30 hover:border-cyan-300';

function transManualLog(msg, type) {
    transProgressPanel.classList.remove('hidden');
    logTrans(msg, type);
}

function setTransMode(mode) {
    const manual = mode === 'manual';
    safeLsSet(LS_TRANS_MODE, manual ? 'manual' : 'auto');
    transModeAutoBtn.className = TRANS_MODE_BASE + (manual ? TRANS_MODE_OFF : TRANS_MODE_ON);
    transModeManualBtn.className = TRANS_MODE_BASE + (manual ? TRANS_MODE_ON : TRANS_MODE_OFF);
    transManualBox.style.display = manual ? '' : 'none';
    // Max Retries / Timeout / Workers / TRANSLATE / STOP only belong to Auto
    document.querySelectorAll('#translatorView [data-auto-only]').forEach(el => { el.style.display = manual ? 'none' : ''; });
    if (manual) refreshTransParts();
}

function transPartSize() { return Math.max(parseInt(chunkSizeInput.value, 10) || 30, 1); }

function transPartRange(n) {
    const sz = transPartSize(), k = parseInt(transPartSelect.value, 10) || 0;
    return [Math.min(k * sz, n), Math.min((k + 1) * sz, n)];
}

function refreshTransParts() {
    const n = parseSrt(srtInput.value.trim()).length, sz = transPartSize();
    const parts = Math.max(Math.ceil(n / sz), 1), keep = parseInt(transPartSelect.value, 10) || 0;
    transPartSelect.innerHTML = '';
    for (let k = 0; k < parts; k++) {
        const o = document.createElement('option');
        o.value = String(k);
        o.textContent = `Part ${k + 1}/${parts} · #${k * sz + 1}–${Math.min((k + 1) * sz, n)}`;
        transPartSelect.appendChild(o);
    }
    transPartSelect.value = String(Math.min(keep, parts - 1));
    transPartBox.style.display = parts < 2 ? 'none' : '';
    transImportBtn.disabled = !n || !transManualPaste.value.trim();
    return n;
}

function buildTransManualPrompt(retell) {
    const subs = parseSrt(srtInput.value.trim());
    if (subs.length === 0) throw new Error('SRT စာသား မထည့်ရသေးပါ (သို့) SRT format မှန်ကန်စွာ parse လုပ်၍မရပါ');
    const [a, b] = transPartRange(subs.length), part = subs.slice(a, b);
    const lang = targetLangSelect.value, lines = part.map(s => s.textLines.join('\n'));
    const ctx = {
        startNumber: a + 1,
        before: subs.slice(Math.max(0, a - TRANSLATE_CONTEXT_LINES), a).map(s => s.textLines.join('\n')),
        after: subs.slice(b, b + TRANSLATE_CONTEXT_LINES).map(s => s.textLines.join('\n'))
    };
    const cps = (lang === 'Myanmar (Burmese)') ? getReadingBudgetCps() : 0;
    if (cps) ctx.budgets = computeReadingBudgets(part, cps);
    let prompt = buildTranslationPrompt(lines, lang, ctx);
    if (retell) prompt = `MODE: RETELL — this is a movie-recap narration, not a literal subtitle translation. Retell each numbered line in ${lang} as an engaging third-person recap narrator would say it: say who does what, keep the story flowing naturally from one line to the next, and use storyteller wording instead of word-for-word subtitles. Keep exactly one output string per input line, in the same order and count (never merge, split or skip lines), keep each line about as long to speak as its source line so it fits the timing, and do not invent plot facts. Never lose the meaning of the source line. Write natural, smooth spoken ${lang} that is easy for a text-to-speech voice to read aloud (no brackets, symbols, emoji or hard-to-pronounce abbreviations). Everything else below (names, JSON-only output, formatting) still applies, and where it says "subtitle style" this retell style takes priority.\n\n` + prompt;
    // Manual mode only: ask for [{"id":N,"text":"..."}] so Import JSON can match every translation to its cue by number,
    // even when the other AI skips, merges or adds a line (a plain array can only be matched by counting lines).
    prompt += `\n\nMANUAL MODE OUTPUT FORMAT (this replaces the "Output ONLY a JSON array of strings" rule above): return ONLY a JSON array of objects, exactly one object per numbered line, like [{"id":${a + 1},"text":"..."},{"id":${a + 2},"text":"..."}]. "id" is the number printed in front of the line under "Subtitle lines to translate" (${a + 1} to ${b} — use exactly these numbers, never restart at 1) and "text" is the translation of that one line only. Never merge, split or skip lines, never add extra objects, never put the surrounding context lines in the output, and add no markdown or commentary.`;
    return prompt;
}

async function copyTransManualText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back below */ }
    try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;top:0;opacity:0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
    } catch (e) { return false; }
}

[[transCopyTranslateBtn, false, 'Translate prompt'], [transCopyRetellBtn, true, 'Retell prompt']].forEach(([btn, retell, label]) => {
    btn.addEventListener('click', async () => {
        try {
            refreshTransParts();
            const prompt = buildTransManualPrompt(retell);
            const ok = await copyTransManualText(prompt);
            if (ok) {
                transManualPrompt.style.display = 'none';
                btn.textContent = '✓ Copied';
                setTimeout(() => { btn.textContent = label; }, 1600);
                transManualLog(`✓ Prompt copy လုပ်ပြီး (${retell ? 'Retell' : 'Translate'}, ${prompt.length} စာလုံး) — ChatGPT / Gemini / Claude မှာ paste လုပ်ပါ`, 'ok');
            } else {
                transManualPrompt.value = prompt;
                transManualPrompt.style.display = '';
                transManualPrompt.focus();
                transManualPrompt.select();
                transManualLog('Auto copy မရပါ — အောက်က box ထဲက စာကို ရွေးပြီး ကိုယ်တိုင် copy လုပ်ပါ', 'warn');
            }
        } catch (err) {
            transManualLog(`ERROR: ${err.message}`, 'err');
        }
    });
});

// Last resort for "almost JSON" that JSON.parse rejects (very common with Burmese dialogue): a trailing comma, a plain " inside a
// subtitle that was not escaped, ' quotes instead of ", unquoted keys, or an answer that was cut off before the closing ].
// Instead of failing the whole paste it pulls every complete {id, text} pair out one by one (missing ids are reported by Import).
function transSalvageObjects(t) {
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
function transParseImported(raw) {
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
  if (!arr) arr = transSalvageObjects(t); // almost-JSON: trailing comma, un-escaped " inside a subtitle, ' quotes, or output cut off before the closing ]
  if (!arr) { const nl = t.split(/\r?\n/).map(x => x.match(/^\s*(\d+)\s*[.)\]:-]\s*(.+)$/)).filter(Boolean); if (nl.length) arr = nl.map(m => m[2].trim().replace(/^"|",?$/g, '')); }
  if (!arr) throw new Error('JSON ဖတ်မရပါ — [ ] ထဲက စာတန်းတွေပါတဲ့ JSON array ကို paste လုပ်ပါ');
  const pick = x => typeof x === 'string' ? x : x && typeof x === 'object' ? String(x.text ?? x.translation ?? x.translatedText ?? x.t ?? x.output ?? '') : String(x ?? '');
  let ids = null; // the cue numbers the objects carried (parallel to the returned list) — lets Import match by number
  if (arr.length && arr.every(x => x && typeof x === 'object')) { // objects carrying their own number -> order by it
    const idk = ['id', 'n', 'no', 'num', 'index'].find(k => arr.every(x => Number.isFinite(+x[k])));
    if (idk) { arr = arr.slice().sort((x, y) => x[idk] - y[idk]); ids = arr.map(x => +x[idk]); }
  }
  const out = arr.map(x => pick(x).replace(/\\+n/g, '\n')); // a "\n" that arrived double-escaped (\\n) is a line break, not text
  if (ids) out.ids = ids;
  return out;
}

function importTransManual() {
    const fresh = parseSrt(srtInput.value.trim());
    if (fresh.length === 0) throw new Error('SRT စာသား မထည့်ရသေးပါ (သို့) SRT format မှန်ကန်စွာ parse လုပ်၍မရပါ');
    refreshTransParts();
    const items = transParseImported(transManualPaste.value);
    const [a, b] = transPartRange(fresh.length), need = b - a;
    let from = a, count = need;
    // {id,text} answers: match every translation to its cue by the number it carries (id 1..need = position inside this Part)
    let byId = null;
    if (items.ids && !(items.length === fresh.length && fresh.length !== need)) {
        // ids are the real cue numbers printed in the prompt (a+1 .. b); an answer to an older prompt carries 1..need (position inside the Part)
        const inGlobal = items.ids.filter(id => Number.isInteger(id) && id >= a + 1 && id <= b).length;
        const inLocal = items.ids.filter(id => Number.isInteger(id) && id >= 1 && id <= need).length;
        const off = (a > 0 && inGlobal >= inLocal) ? a : 0;
        const m = new Map();
        items.forEach((txt, i) => { const id = items.ids[i] - off; if (Number.isInteger(id) && id >= 1 && id <= need && !m.has(id)) m.set(id, txt); });
        if (m.size) byId = m;
    }
    if (byId) { /* matched by id below — a missing / extra line no longer blocks the import */ }
    else if (items.length === fresh.length && fresh.length !== need) { from = 0; count = fresh.length; } // whole file pasted while a Part is selected
    else if (items.length !== need) throw new Error(`စာကြောင်းရေ မကိုက်ပါ — ပါလာတာ ${items.length} ကြောင်း၊ လိုတာ ${need} ကြောင်း (Part ရွေးထားတာ မှန်လား စစ်ပါ) — Translate / Retell prompt ကို ပြန် copy လုပ်ပြီး ထပ်တောင်းပါ၊ အဖြေက [{"id":1,"text":"..."}]ပုံစံနဲ့ ပါလာရင် စာကြောင်းရေ မကိုက်ရင်တောင် id အတိုင်း ထည့်ပေးမယ်`);

    // Work on the same cue list Auto mode uses. If it is not this SRT's list yet, start a fresh one in which
    // every cue still shows its original text and counts as "untranslated" until its Part is imported.
    const live = lastTranslatedSubs && lastTranslatedSubs.length === fresh.length &&
        fresh.every((s, i) => lastTranslatedSubs[i].timeLine === s.timeLine && lastTranslatedSubs[i].textLines.join('\n') === s.textLines.join('\n'));
    if (!live) {
        fresh.forEach(s => { s.translatedText = s.textLines.join('\n'); s.translationFailed = true; });
        lastTranslatedSubs = fresh;
    }

    const targetLang = targetLangSelect.value;
    let empty = 0;
    const missingIds = [], jobs = []; // jobs: [index in lastTranslatedSubs, translated text]
    if (byId) {
        for (let id = 1; id <= need; id++) { if (byId.has(id)) jobs.push([a + id - 1, byId.get(id)]); else missingIds.push(a + id); }
        count = jobs.length;
    } else {
        items.slice(0, count).forEach((txt, i) => jobs.push([from + i, txt]));
    }
    jobs.forEach(([idx, txt]) => {
        const clean = String(txt).trim();
        if (!clean) { empty++; return; } // an empty answer keeps the cue as it was (still untranslated)
        const sub = lastTranslatedSubs[idx];
        sub.translatedText = applyGlossary(clean);
        sub.translationFailed = false;
    });

    const outputSrt = rebuildSrt(lastTranslatedSubs, { preserveIndex: true });
    srtOutput.value = outputSrt;
    srtOutputMeta.textContent = `Subtitles: ${lastTranslatedSubs.length} | Characters: ${outputSrt.length}`;
    if (!srtOutputFilenameInput.value.trim()) {
        srtOutputFilenameInput.value = lastSrtSourceFileName ? `${lastSrtSourceFileName}_${targetLang}` : `translated_${targetLang}_${Date.now()}`;
    }
    srtCheckResultsBox.classList.add('hidden');
    srtCheckResultsBox.innerHTML = '';

    const left = lastTranslatedSubs.filter(s => s.translationFailed).length;
    updateTransProgress(lastTranslatedSubs.length - left, lastTranslatedSubs.length);
    transManualPaste.value = '';
    transImportBtn.disabled = true;
    transManualLog(`✓ Import ပြီး — ${count} ကြောင်း${empty ? ` (ဗလာ ${empty} ကြောင်း ပါတယ် — မူရင်းအတိုင်း ထားခဲ့သည်)` : ''}`, 'ok');
    if (byId) {
        const extra = items.length - byId.size; // duplicate / out-of-range ids
        if (missingIds.length) transManualLog(`⚠ id နဲ့ကိုက်တဲ့ အဖြေ မပါတဲ့ cue ${missingIds.length} ခု (#${missingIds.slice(0, 30).join(', #')}${missingIds.length > 30 ? ' …' : ''}) — မူရင်းအတိုင်း ထားခဲ့သည်၊ ဒီ cue တွေကိုပဲ ပြန်တောင်းပါ`, 'warn');
        if (extra > 0) transManualLog(`⚠ ပိုလာတဲ့ / id ထပ်နေတဲ့ အဖြေ ${extra} ခု ကို ကျော်ခဲ့သည်`, 'warn');
    }

    if (left === 0) {
        outputDoneBadge.classList.remove('hidden');
        transManualLog('ဘာသာပြန်ခြင်း အားလုံးပြီးဆုံးပါပြီ ✓', 'ok');
        try { if (window.History2) History2.fromTranslate(); } catch (e) { console.error('History save failed:', e); }
    } else {
        outputDoneBadge.classList.add('hidden');
        transManualLog(`မပြန်ရသေးတဲ့ cue ${left} ခု ကျန်သည် — ကျန်တဲ့ Part တွေကိုလည်း ဆက်လုပ်ပါ`, 'warn');
        const parts = Math.max(Math.ceil(fresh.length / transPartSize()), 1), k = parseInt(transPartSelect.value, 10) || 0;
        if (count === need && k + 1 < parts) transPartSelect.value = String(k + 1); // jump to the next Part
    }
}

transImportBtn.addEventListener('click', () => {
    try { importTransManual(); } catch (err) { transManualLog(`ERROR: ${err.message}`, 'err'); }
});
transManualPaste.addEventListener('input', () => { transImportBtn.disabled = !transManualPaste.value.trim() || !srtInput.value.trim(); });
['pointerdown', 'focus'].forEach(ev => transPartSelect.addEventListener(ev, refreshTransParts));
srtInput.addEventListener('input', () => { if (transManualBox.style.display !== 'none') refreshTransParts(); });
chunkSizeInput.addEventListener('input', () => { if (transManualBox.style.display !== 'none') refreshTransParts(); });
clearSrtBtn.addEventListener('click', () => {
    transManualPaste.value = '';
    transManualPrompt.style.display = 'none';
    if (transManualBox.style.display !== 'none') refreshTransParts();
});
transModeAutoBtn.addEventListener('click', () => setTransMode('auto'));
transModeManualBtn.addEventListener('click', () => setTransMode('manual'));
setTransMode(safeLsGet(LS_TRANS_MODE) === 'manual' ? 'manual' : 'auto');

// =============================================================
// Copy / Download / Send-to-TTS
// =============================================================
copySrtBtn.addEventListener('click', async () => {
    if (!srtOutput.value) return;
    try {
        await navigator.clipboard.writeText(srtOutput.value);
        const original = copySrtBtn.innerHTML;
        copySrtBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Copied';
        setTimeout(() => { copySrtBtn.innerHTML = original; }, 1800);
    } catch (e) {
        srtOutput.select();
        document.execCommand('copy');
    }
});

function sanitizeSrtFileName(name) {
    return (name || '').trim().replace(/[\\/:*?"<>|]/g, '_').replace(/\.srt$/i, '').slice(0, 150);
}

downloadSrtBtn.addEventListener('click', () => {
    if (!srtOutput.value) return;
    const typed = sanitizeSrtFileName(srtOutputFilenameInput.value);
    const filename = `${typed || `translated_${Date.now()}`}.srt`;
    const blob = new Blob([srtOutput.value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

// =============================================================
// SRT → MMSub SRT (Zawgyi) export
// -------------------------------------------------------------
// Older/lightweight Myanmar subtitle players — the "MMSub"-style apps common on
// Android (MMSubLite, MMSubPlay and similar) — were built before Myanmar Unicode
// was standard, and only display Myanmar glyphs correctly in the legacy Zawgyi-One
// encoding. Gemini always returns standard Unicode, so this pass re-encodes just the
// dialogue text to Zawgyi for those players. Cue numbers and timestamps are copied
// through byte-for-byte from the Unicode output (same preserveIndex numbering as the
// regular download) — only the Myanmar glyphs themselves change.
//
// Rule table adapted from the "Rabbit" Unicode<->Zawgyi converter (WTFPL license,
// rabbit-converter.github.io/Rabbit) — a long-standing, widely reused reference
// implementation. Zawgyi conversion is inherently a best-effort, rule-based process
// (its own author notes it "cannot promise 100%" on every edge case), so it's worth
// spot-checking unusual text in your target player.
// =============================================================
const UNICODE_TO_ZAWGYI_RULES = [
    { from: 'င်္', to: 'ၤ' }, { from: '္တွ', to: '႖' }, { from: 'ါ်', to: 'ၚ' },
    { from: 'ဋ္ဌ', to: '႒' }, { from: 'ိံ', to: 'ႎ' }, { from: '၎င်း', to: '၎' },
    { from: '[ဥဉ](?=[္ုူ])', to: 'ၪ' }, { from: '[ဥဉ](?=[့]?[်])', to: 'ဥ' },
    { from: 'ည(?=[္ွ])', to: 'ၫ' }, { from: '(္[က-အ])(ိ){0,1}ု', to: '$1$2ဳ' },
    { from: '(္[က-အ])ူ', to: '$1ဴ' }, { from: 'န(?=[ိီ]?[ူွှု္])', to: 'ႏ' },
    { from: 'နြ', to: 'ႏြ' }, { from: '္က', to: 'ၠ' }, { from: '္ခ', to: 'ၡ' },
    { from: '္ဂ', to: 'ၢ' }, { from: '္ဃ', to: 'ၣ' }, { from: '္စ', to: 'ၥ' },
    { from: '္ဆ', to: 'ၦ' }, { from: '္ဇ', to: 'ၨ' }, { from: '္ဈ', to: 'ၩ' },
    { from: '္ဋ', to: 'ၬ' }, { from: '္ဌ', to: 'ၭ' }, { from: 'ဍ္ဍ', to: 'ၮ' },
    { from: 'ဎ္ဍ', to: 'ၯ' }, { from: '္ဏ', to: 'ၰ' }, { from: '္တ', to: 'ၱ' },
    { from: '္ထ', to: 'ၳ' }, { from: '္ဒ', to: 'ၵ' }, { from: '္ဓ', to: 'ၶ' },
    { from: '္[နႏ]', to: 'ၷ' }, { from: '္ပ', to: 'ၸ' }, { from: '္ဖ', to: 'ၹ' },
    { from: '္ဗ', to: 'ၺ' }, { from: '္ဘ', to: 'ၻ' }, { from: '္မ', to: 'ၼ' },
    { from: '္လ', to: 'ႅ' }, { from: 'ဿ', to: 'ႆ' }, { from: 'ွှ', to: 'ႊ' },
    { from: '(ၤ)([က-အ])([ျြ]?)ိ', to: '$2$3ႋ' }, { from: '(ၤ)([က-အ])([ျြ]?)ီ', to: '$2$3ႌ' },
    { from: '(ၤ)([က-အ])([ျြ]?)ံ', to: '$2$3ႍ' }, { from: '(ၤ)([က-အ])([ျြ]?)([ေ]?)', to: '$2$3$4$1' },
    { from: 'ရ(?=([ိီ]?)[ုူွႊ])', to: '႐' }, { from: 'ဏ္ဍ', to: '႑' }, { from: 'ဋ္ဋ', to: '႗' },
    { from: '([က-အႏဩ႐])([ၠ-ၩၬၭၰ-ၼႅႊ])?([ျ-ှ]*)?ေ', to: 'ေ$1$2$3' }, { from: 'ြှ', to: 'ြႇ' },
    { from: '([က-အႏဩ])([ၠ-ၩၬၭၰ-ၼႅ])?(ြ)', to: '$3$1$2' }, { from: '်', to: '္' },
    { from: 'ျ', to: '်' }, { from: 'ြ', to: 'ျ' }, { from: 'ွ', to: 'ြ' }, { from: 'ှ', to: 'ွ' },
    { from: '([^်ည])ွ([ိီ]?)ု', to: '$1ႈ$2' },
    { from: '([ရ်ြႊႈ႐])([ူွ])?([ဲံ္ိီႋႌႍႎ]?)(ု)?့', to: '$1$2$3$4႕' },
    { from: '([ုနူွ])([ဲံ္ိီႋႌႍႎ]?)့', to: '$1$2႔' },
    { from: '([ျ])([က-အ])([ႇ]?)([ံိီႋႌႍႎ]?)ု', to: '$1$2$3$4ဳ' },
    { from: '([ျ])([က-အ])([ႇ]?)([ံိီႋႌႍႎ]?)ူ', to: '$1$2$3$4ဴ' },
    { from: '([်ြညဠဥ])([ွ]?)([ံိီႋႌႍႎ]?)ု', to: '$1$2$3ဳ' },
    { from: '([်ြညရ])(ွ?)([ံိီႋႌႍႎ]?)ူ', to: '$1$2$3ဴ' },
    { from: 'ညွ', to: 'ညႇ' }, { from: 'ွူ', to: 'ႉ' },
    { from: 'ျ([ကဃဆဏတထဘယလယသဟ])', to: 'ၾ$1' },
    { from: 'ၾ([ကဃဆဏတထဘယလယသဟ])([ြႊ])([ဲံိီႋႌႍႎ])', to: 'ႄ$1$2$3' },
    { from: 'ၾ([ကဃဆဏတထဘယလယသဟ])([ြႊ])', to: 'ႂ$1$2' },
    { from: 'ၾ([ကဃဆဏတထဘယလယသဟ])([ဳဴ]?)([ဲံိီႋႌႍႎ])', to: 'ႀ$1$2$3' },
    { from: 'ျ([က-အ])([ြႊ])([ဲံိီႋႌႍႎ])', to: 'ႃ$1$2$3' }, { from: 'ျ([က-အ])([ြႊ])', to: 'ႁ$1$2' },
    { from: 'ျ([က-အ])([ဳဴ]?)([ဲံိီႋႌႍႎ])', to: 'ၿ$1$2$3' }, { from: '်ွ', to: 'ွ်' },
    { from: '်([ြႊ])', to: '$1ၽ' }, { from: '([ဳဴ])႔', to: '$1႕' }, { from: 'ႏၱ', to: 'ႏၲ' },
    { from: '([က-အ])([ၻၦ])ာ', to: '$1ာ$2' }, { from: 'ာ([ၻၦ])့', to: 'ာ$1႔' },
];

function unicodeToZawgyi(text) {
    let out = text;
    for (const { from, to } of UNICODE_TO_ZAWGYI_RULES) {
        out = out.replace(new RegExp(from, 'g'), to);
    }
    return out;
}

// Rebuilds an already-Unicode SRT into an MMSub/Zawgyi one. Only the dialogue text
// (s.textLines) is re-encoded — the cue number and timeLine are copied through
// unchanged, exactly like rebuildSrt's own preserveIndex path.
function convertSrtToMmSub(unicodeSrtText) {
    const subs = parseSrt(unicodeSrtText);
    return subs.map((s, i) => {
        const num = s.originalIndex || (i + 1);
        const sourceText = (s.translatedText !== undefined && s.translatedText !== null)
            ? s.translatedText
            : s.textLines.join('\n');
        return `${num}\n${s.timeLine}\n${unicodeToZawgyi(sourceText)}`;
    }).join('\n\n') + '\n';
}

downloadMmSubBtn.addEventListener('click', () => {
    if (!srtOutput.value) return;
    const mmSubSrt = convertSrtToMmSub(srtOutput.value);
    const typed = sanitizeSrtFileName(srtOutputFilenameInput.value);
    const filename = `${typed || `translated_${Date.now()}`}.mmsub.srt`;
    const blob = new Blob([mmSubSrt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    const original = downloadMmSubBtn.innerHTML;
    downloadMmSubBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Downloaded';
    setTimeout(() => { downloadMmSubBtn.innerHTML = original; }, 1800);
});

sendToTtsBtn.addEventListener('click', () => {
    if (!lastTranslatedSubs || lastTranslatedSubs.length === 0) {
        logTrans('ပထမဆုံး ဘာသာပြန်ပြီးမှ TTS ကို ပို့နိုင်ပါမည်', 'warn');
        return;
    }
    const fullDialogue = lastTranslatedSubs
        .map(s => (s.translatedText || '').replace(/\n/g, ' ').trim())
        .filter(Boolean)
        .map(t => (targetLangSelect.value === 'Myanmar (Burmese)' && !/[။.!?]$/.test(t)) ? t + '။' : t)
        .join('\n');
    const dialogueOnly = fullDialogue.slice(0, 10000);
    const wasTruncated = fullDialogue.length > dialogueOnly.length;

    textInput.value = dialogueOnly;
    charCount.textContent = dialogueOnly.length;
    switchToolView('tts');
    if (wasTruncated) {
        // Previously this silently cut the text with no indication anything was lost.
        setStatus(`⚠ TRANSLATOR မှ စာသား လက်ခံရရှိပါပြီ (10,000 လုံး ကျော်သဖြင့် ${fullDialogue.length - dialogueOnly.length} လုံး ဖြတ်ထားပါသည်)`, 'text-yellow-400');
        logTrans(`သတိပေးချက်: TTS သို့ ပို့သော စာသားသည် 10,000 လုံး ကျော်နေသဖြင့် ကျန်ရှိသော ${fullDialogue.length - dialogueOnly.length} လုံးကို ဖြတ်တောက်ထားပါသည်`, 'warn');
    } else {
        setStatus('TRANSLATOR မှ စာသား လက်ခံရရှိပါပြီ', 'text-emerald-400');
    }
});

translateBtn.addEventListener('click', handleTranslateSrt);
stopTranslateBtn.addEventListener('click', handleStopTranslate);

// =============================================================
// Translator module init (separate DOMContentLoaded listener —
// runs alongside the TTS engine's own init without altering it)
// =============================================================
window.addEventListener('DOMContentLoaded', () => {
    loadTransModelsIntoInput();
    updateSrtInputMeta();
    if (globalContextMemory) globalContextMemory.value = getContextMemory();
    if (contextMemoryEnabledChk) contextMemoryEnabledChk.checked = isContextMemoryEnabled();
    const savedTab = safeLsGet(LS_ACTIVE_TAB) || 'transcribe';
    switchToolView(savedTab);
});

// ═══════════════════════════════════════════════════════════════════════════════════════════
//  MEDIA TRANSCRIPTION MODULE — appended module, does not modify any code above this line
//  (aside from the shared switchToolView()/tab wiring near the top of the file).
//  Upload MP4/MP3 → Gladia + Groq + AssemblyAI key pool with auto rotation → SRT / TXT / JSON output.
//  Fully client-side: files go straight from the browser to api.gladia.io / api.groq.com / api.assemblyai.com.
// =============================================================================================

// ---- DOM Element Cache (Transcribe view) ----
const toggleTranscribeKeyPanelBtn = document.getElementById('toggleTranscribeKeyPanelBtn');
const transcribeKeyPanelBody = document.getElementById('transcribeKeyPanelBody');
const gladiaKeysInput = document.getElementById('gladiaKeysInput');
const groqKeysInput = document.getElementById('groqKeysInput');
const groqModelSelect = document.getElementById('groqModelSelect');
const assemblyaiKeysInput = document.getElementById('assemblyaiKeysInput');
const saveTranscribeKeysBtn = document.getElementById('saveTranscribeKeysBtn');
const transcribeSaveStatusMsg = document.getElementById('transcribeSaveStatusMsg');
const gladiaKeyCountBadge = document.getElementById('gladiaKeyCountBadge');
const groqKeyCountBadge = document.getElementById('groqKeyCountBadge');
const assemblyaiKeyCountBadge = document.getElementById('assemblyaiKeyCountBadge');
const timefixModelsInput = document.getElementById('timefixModelsInput');
const saveTimefixModelsBtn = document.getElementById('saveTimefixModelsBtn');
const timefixSaveStatusMsg = document.getElementById('timefixSaveStatusMsg');

const mediaFileInput = document.getElementById('mediaFileInput');
const mediaFileDropzone = document.getElementById('mediaFileDropzone');
const mediaFileMeta = document.getElementById('mediaFileMeta');

const transcribeLangSelect = document.getElementById('transcribeLangSelect');
const transcribeMaxRetriesInput = document.getElementById('transcribeMaxRetries');
const transcribeTimeoutSecInput = document.getElementById('transcribeTimeoutSec');
const transcribeChunkSizeInput = document.getElementById('transcribeChunkSize');
const transcribeWorkerCountInput = document.getElementById('transcribeWorkerCount');
const transcribeMaxCharsInput = document.getElementById('transcribeMaxChars');
const LS_CUE_MAX_CHARS = 'neoyangon_cue_max_chars';
// "Max chars / cue" (Chinese / Japanese / Korean cues). Smaller = shorter subtitle lines, more cues.
function applyCueMaxChars() {
    if (!transcribeMaxCharsInput) return;
    const v = Math.min(30, Math.max(8, parseInt(transcribeMaxCharsInput.value, 10) || 14));
    PHRASE_OPTS.cjk.maxChars = v;
    PHRASE_OPTS.cjk.minChars = Math.min(4, Math.floor(v / 3));
}
if (transcribeMaxCharsInput) {
    const saved = parseInt(safeLsGet(LS_CUE_MAX_CHARS), 10);
    if (saved >= 8 && saved <= 30) transcribeMaxCharsInput.value = saved;
    transcribeMaxCharsInput.addEventListener('change', () => { applyCueMaxChars(); safeLsSet(LS_CUE_MAX_CHARS, String(PHRASE_OPTS.cjk.maxChars)); });
}
// ---- Subtitle start delay ----
// Provider timestamps (Whisper / Gemini / Gladia / AssemblyAI) usually put a cue a little BEFORE the voice really starts,
// so a subtitle shows up early. Every cue made by assemblePhraseSubs() and by the Gemini transcribe path is moved later
// by this many milliseconds (the same value is used by Media -> SRT, AI Recap Step 2 and Subtitles mode; saved on this phone).
// 0 = no shift, a negative number = earlier. It is applied once, when the cues are first made, so pressing WAVEFORM FIX
// or RETRY MISSING never shifts the old cues again.
const LS_CUE_DELAY_MS = 'neoyangon_cue_delay_ms';
const CUE_DELAY_DEFAULT_MS = 250;
function getCueDelaySec() {
    let v = parseInt(safeLsGet(LS_CUE_DELAY_MS), 10);
    if (!isFinite(v)) v = CUE_DELAY_DEFAULT_MS;
    return Math.min(3000, Math.max(-3000, v)) / 1000;
}
// {timeLine,textLines} subs -> every cue moved by the delay (end never goes past maxEndSec when it is given)
function shiftSubsByDelay(subs, maxEndSec) {
    const d = getCueDelaySec();
    if (!d || !subs) return subs;
    subs.forEach(s => {
        const p = String(s.timeLine || '').split('-->').map(x => x.trim());
        const a = p.length === 2 ? parseSrtTimestampToMs(p[0]) : null;
        const b = p.length === 2 ? parseSrtTimestampToMs(p[1]) : null;
        if (a === null || b === null) return;
        const st = Math.max(0, a / 1000 + d);
        let en = b / 1000 + d;
        if (maxEndSec && isFinite(maxEndSec) && maxEndSec > 0) en = Math.min(en, maxEndSec);
        if (en <= st) return;
        s.timeLine = `${formatSrtTimestamp(st)} --> ${formatSrtTimestamp(en)}`;
    });
    return subs;
}
// Media -> SRT tab: a small box next to "Max chars / cue" to change the delay (created here, so index.html stays as it is)
if (transcribeMaxCharsInput) {
    const host = transcribeMaxCharsInput.closest('label') || transcribeMaxCharsInput.parentElement;
    if (host && host.parentNode && !document.getElementById('transcribeCueDelay')) {
        const wrap = document.createElement(host.tagName === 'LABEL' ? 'label' : 'div');
        wrap.className = host.className;
        // same look as the "Max chars / cue" caption above it (a <label> sitting just before the input)
        const capSrc = transcribeMaxCharsInput.previousElementSibling;
        const cap = document.createElement(host.tagName === 'LABEL' ? 'span' : 'label');
        cap.className = capSrc && capSrc.tagName === 'LABEL' ? capSrc.className : '';
        cap.textContent = 'စာတန်း နောက်ရွှေ့ချိန် (ms — စောနေရင် တိုးပါ၊ နောက်ကျနေရင် လျှော့ပါ) ';
        cap.htmlFor = 'transcribeCueDelay';
        wrap.appendChild(cap);
        const inp = document.createElement('input');
        inp.id = 'transcribeCueDelay';
        inp.type = 'text';
        inp.inputMode = 'numeric';
        inp.maxLength = 5;
        inp.autocomplete = 'off';
        inp.placeholder = String(CUE_DELAY_DEFAULT_MS);
        inp.className = transcribeMaxCharsInput.className;
        inp.value = String(Math.round(getCueDelaySec() * 1000));
        inp.addEventListener('input', () => {
            const d = inp.value.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '').slice(0, 5);
            if (d !== inp.value) inp.value = d;
        });
        inp.addEventListener('change', () => {
            const raw = parseInt(inp.value, 10);
            const n = isFinite(raw) ? Math.min(3000, Math.max(-3000, raw)) : CUE_DELAY_DEFAULT_MS;
            inp.value = String(n);
            safeLsSet(LS_CUE_DELAY_MS, String(n));
        });
        wrap.appendChild(inp);
        host.parentNode.insertBefore(wrap, host.nextSibling);
    }
}
const transcribeWaveformSyncToggle = document.getElementById('transcribeWaveformSyncToggle');
const clearTranscribeBtn = document.getElementById('clearTranscribeBtn');
const transcribeBtn = document.getElementById('transcribeBtn');
const geminiTranscribeBtn = document.getElementById('geminiTranscribeBtn');
const stopTranscribeBtn = document.getElementById('stopTranscribeBtn');

const transcribeProgressPanel = document.getElementById('transcribeProgressPanel');
const transcribeStatusBadge = document.getElementById('transcribeStatusBadge');
const transcribeChunkProgressWrap = document.getElementById('transcribeChunkProgressWrap');
const transcribeChunkProgressFill = document.getElementById('transcribeChunkProgressFill');
const transcribeWorkerGrid = document.getElementById('transcribeWorkerGrid');
const transcribeLogBox = document.getElementById('transcribeLogBox');

const transcribeDoneBadge = document.getElementById('transcribeDoneBadge');
const outFormatSrtBtn = document.getElementById('outFormatSrtBtn');
const outFormatTxtBtn = document.getElementById('outFormatTxtBtn');
const outFormatJsonBtn = document.getElementById('outFormatJsonBtn');
const fixTimestampsBtn = document.getElementById('fixTimestampsBtn');
const formatSrtBtn = document.getElementById('formatSrtBtn');
const checkTranscribeTimestampsBtn = document.getElementById('checkTranscribeTimestampsBtn');
const transcribeCheckResultsBox = document.getElementById('transcribeCheckResultsBox');
const copyTranscribeBtn = document.getElementById('copyTranscribeBtn');
const downloadTranscribeBtn = document.getElementById('downloadTranscribeBtn');
const transcribeOutput = document.getElementById('transcribeOutput');
const transcribeOutputMeta = document.getElementById('transcribeOutputMeta');
const sendTranscribeToTranslatorBtn = document.getElementById('sendTranscribeToTranslatorBtn');

// ---- Transcribe-only state ----
const LS_GLADIA_KEYS = 'neoyangon_gladia_keys';
const LS_GROQ_KEYS = 'neoyangon_groq_keys';
const LS_GROQ_MODEL = 'neoyangon_groq_model';
const LS_ASSEMBLYAI_KEYS = 'neoyangon_assemblyai_keys';
const LS_TRANSCRIBE_IDX = 'neoyangon_transcribe_idx';

let selectedMediaFile = null;
let selectedMediaDurationSec = null; // set once probe.onloadedmetadata fires in setSelectedMediaFile()
let isTranscribing = false;
let transcribeAborted = false;
let activeTranscribeAbortControllers = [];
let currentTranscribeResult = null; // { srt, fullText, jsonStr, provider, sourceFileName }
let activeOutputFormat = 'srt';

// =============================================================
// Gladia / Groq key pool (own rotation pointer, own storage keys)
// =============================================================
function getGladiaKeys() { return parseListInput(safeLsGet(LS_GLADIA_KEYS) || ''); }
function getGroqKeys() { return parseListInput(safeLsGet(LS_GROQ_KEYS) || ''); }
function getGroqModel() { return safeLsGet(LS_GROQ_MODEL) || 'whisper-large-v3-turbo'; }
function getAssemblyAiKeys() { return parseListInput(safeLsGet(LS_ASSEMBLYAI_KEYS) || ''); }

function getTranscribeCredentialPool() {
    const pool = [];
    getGladiaKeys().forEach(key => pool.push({ provider: 'gladia', key }));
    getGroqKeys().forEach(key => pool.push({ provider: 'groq', key }));
    getAssemblyAiKeys().forEach(key => pool.push({ provider: 'assemblyai', key }));
    return pool;
}

function updateTranscribeBadges() {
    gladiaKeyCountBadge.textContent = getGladiaKeys().length;
    groqKeyCountBadge.textContent = getGroqKeys().length;
    assemblyaiKeyCountBadge.textContent = getAssemblyAiKeys().length;
}

function loadTranscribeKeysIntoInputs() {
    gladiaKeysInput.value = (safeLsGet(LS_GLADIA_KEYS) || '').split(',').join('\n').trim();
    groqKeysInput.value = (safeLsGet(LS_GROQ_KEYS) || '').split(',').join('\n').trim();
    groqModelSelect.value = getGroqModel();
    assemblyaiKeysInput.value = (safeLsGet(LS_ASSEMBLYAI_KEYS) || '').split(',').join('\n').trim();
    updateTranscribeBadges();
    loadTimefixModelsIntoInput();
}

saveTranscribeKeysBtn.addEventListener('click', () => {
    safeLsSet(LS_GLADIA_KEYS, gladiaKeysInput.value.trim());
    safeLsSet(LS_GROQ_KEYS, groqKeysInput.value.trim());
    safeLsSet(LS_GROQ_MODEL, groqModelSelect.value);
    safeLsSet(LS_ASSEMBLYAI_KEYS, assemblyaiKeysInput.value.trim());
    setIndex(LS_TRANSCRIBE_IDX, 0, getTranscribeCredentialPool().length);
    updateTranscribeBadges();
    transcribeSaveStatusMsg.textContent = 'သိမ်းပြီးပါပြီ ✓';
    setTimeout(() => { transcribeSaveStatusMsg.textContent = ''; }, 2500);
});

toggleTranscribeKeyPanelBtn.addEventListener('click', () => {
    transcribeKeyPanelBody.classList.toggle('hidden');
    const icon = toggleTranscribeKeyPanelBtn.querySelector('i');
    icon.classList.toggle('fa-chevron-down');
    icon.classList.toggle('fa-chevron-up');
});

// Round-robin picker across the COMBINED Gladia+Groq pool
function nextTranscribeCredential() {
    const pool = getTranscribeCredentialPool();
    if (pool.length === 0) throw new Error('Gladia/Groq/AssemblyAI API key မရှိပါ — Key Pool panel တွင် အနည်းဆုံး key တစ်ခု ထည့်ပါ။');
    const idx = getIndex(LS_TRANSCRIBE_IDX, pool.length);
    setIndex(LS_TRANSCRIBE_IDX, idx + 1, pool.length);
    return pool[idx];
}
function advanceTranscribeCredential() {
    const pool = getTranscribeCredentialPool();
    if (pool.length === 0) return null;
    const idx = getIndex(LS_TRANSCRIBE_IDX, pool.length);
    setIndex(LS_TRANSCRIBE_IDX, idx + 1, pool.length);
    return pool[getIndex(LS_TRANSCRIBE_IDX, pool.length)];
}

// =============================================================
// File selection (click, browse, and drag & drop)
// =============================================================
function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

// Best-effort, client-side size heads-up for the Gladia/Groq/AssemblyAI transcription pool.
// Providers change their limits over time and this app has no way to know which plan/tier
// the user's key is on, so this is informational only — the app still attempts the upload,
// and transcribeMediaWithRotation() already rotates to the next provider on failure. Its
// purpose is just to surface a plausible reason up front instead of a confusing silent
// failure partway through (see review item on file-size guidance).
function getMediaSizeWarning(bytes) {
    // Both Transcribe and Recap now decode in the browser and send small 16kHz WAV chunks, so
    // provider upload limits no longer apply — only the browser's decode memory does.
    const mb = bytes / (1024 * 1024);
    if (mb > 1500) return ' ⚠ ဖိုင်ကြီးလွန်းသဖြင့် browser decode လုပ်ရာတွင် memory ပြည့်နိုင်သည်';
    if (mb > 500) return ' ⚠ ဖိုင်ကြီးသဖြင့် decode ကြာနိုင်သည် (phone/tab memory သတိ)';
    return '';
}

function setSelectedMediaFile(file) {
    if (!file) return;
    selectedMediaFile = file;
    selectedMediaDurationSec = null; // unknown again until this file's metadata probe resolves below
    const sizeWarning = getMediaSizeWarning(file.size);
    mediaFileMeta.textContent = `${file.name} • ${formatBytes(file.size)}${sizeWarning}`;
    mediaFileDropzone.classList.add('border-emerald-500/50');

    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement(file.type.startsWith('video') ? 'video' : 'audio');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
        selectedMediaDurationSec = probe.duration;
        mediaFileMeta.textContent = `${file.name} • ${formatBytes(file.size)} • ${formatTime(probe.duration)}${sizeWarning}`;
        URL.revokeObjectURL(objectUrl);
    };
    probe.onerror = () => URL.revokeObjectURL(objectUrl);
    probe.src = objectUrl;
}

mediaFileInput.addEventListener('change', () => setSelectedMediaFile(mediaFileInput.files[0]));
mediaFileDropzone.addEventListener('click', () => mediaFileInput.click());
['dragenter', 'dragover'].forEach(evt => {
    mediaFileDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        mediaFileDropzone.classList.add('border-cyan-300');
    });
});
['dragleave', 'drop'].forEach(evt => {
    mediaFileDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        mediaFileDropzone.classList.remove('border-cyan-300');
    });
});
mediaFileDropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) setSelectedMediaFile(file);
});

// =============================================================
// SRT timestamp helpers (for providers that don't return SRT directly)
// =============================================================
function formatSrtTimestamp(totalSeconds) {
    const ms = Math.max(0, Math.round(totalSeconds * 1000));
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const msRem = ms % 1000;
    const pad = (n, len = 2) => String(n).padStart(len, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)},${pad(msRem, 3)}`;
}

function segmentsToSrt(segments) {
    if (!segments || segments.length === 0) return '';
    return segments.map((seg, i) =>
        `${i + 1}\n${formatSrtTimestamp(seg.start)} --> ${formatSrtTimestamp(seg.end)}\n${seg.text}`
    ).join('\n\n') + '\n';
}

// ---- B16 START ----
// Traditional → Simplified single-character table (generated from ICU Hant-Hans; 著 left out on purpose,
// 乾 is special-cased in toSimplifiedChinese so 乾坤 stays 乾坤).
const T2S_SRC =
    '丟並乾亂亙亞佇佈佔併來侖侶侷俁係俔俠俬俱倀倆倈倉個們倖倣倫偉側偵偽傑傖傘備傢傭傯傳傴債傷傾僂僅僇僉僑僕僞僥僨僱價儀儂億儈儉儐儔儕儘償優儲儷儸儺儻儼兇兌兒兗內兩冊冪凈凍凜凱別刪剄則剋剎剗剛剝剮剴創剷劃劇' +
    '劉劊劌劍劏劑劚勁動勗務勛勝勞勢勩勱勳勵勸勻匭匯匱區協卹卻厙厠厭厲厴參叄叢吒吢吳吶呂咷咼員唄唚唸問啓啞啟啢喎喚喨喪喫喬單喲嗆嗇嗊嗎嗚嗩嗶嘆嘍嘔嘖嘗嘜嘩嘮嘯嘰嘵嘸嘽噓噚噝噠噥噦噯噲噴噸噹嚀嚇嚌嚐嚕嚙嚥嚦嚨' +
    '嚮嚲嚳嚴嚶囀囁囂囅囈囉囍囑囓囪圇國圍園圓圖團垵埡埰執堅堊堖堝堯報場塊塋塏塒塗塚塢塤塵塹墊墜墮墳墻墾壇壋壎壓壘壙壚壜壞壟壠壢壩壯壺壼壽夠夢夥夾奐奧奩奪奬奮奼妝姊姍姦姪娛婁婦婭媧媯媼媽嫋嫗嫵嫻嫿嬀嬈嬋嬌嬙' +
    '嬝嬡嬤嬪嬰嬸孃孌孫學孿宮寢實寧審寫寬寵寶尅將專尋對導尷屆屍屓屜屢層屨屬岡峴島峽崍崑崗崙崢崬嵐嶁嶄嶇嶔嶗嶠嶢嶧嶮嶴嶸嶺嶼巋巒巔巖巰帥師帳帶幀幃幗幘幟幣幫幬幹幾庫廁廂廄廈廚廝廟廠廡廢廣廩廬廳廻弒弔弳張強彆' +
    '彈彌彎彙彞彥彿後徑從徠復徬徵徹恆恥悅悞悳悵悶悽惡惱惲惻愛愜愨愴愷愾慄慇態慍慘慚慟慣慤慪慫慮慳慶慼慾憂憊憐憑憒憚憤憫憮憲憶懃懇應懌懍懞懟懣懨懮懲懶懷懸懺懼懾戀戇戔戧戩戰戱戲戶拋挩挾捨捫捲掃掄掗掙掛採揀揚' +
    '換揮搆損搖搗搥搧搨搵搶搾摀摑摜摟摯摳摶摺摻撈撏撐撓撚撝撟撢撣撥撫撲撳撻撾撿擁擄擇擊擋擓擔據擠擣擬擯擰擱擲擴擷擺擻擼擾攄攆攏攔攖攙攛攜攝攢攣攤攪攬敗敘敵數斂斃斕斬斷於昇時晉晝暈暉暘暢暫暱曄曆曇曉曏曖曠曨' +
    '曬書會朧東枒柵桿梔梘條梟梲棄棖棗棟棧棲棶椏楊楓楨業極榖榪榮榲榿構槍槓槖槤槧槨槳樁樂樅樑樓標樞樣樸樹樺橈橋機橢橫檁檉檔檜檝檟檢檣檮檯檳檸檻櫃櫓櫚櫛櫝櫞櫟櫥櫧櫨櫪櫫櫬櫱櫳櫸櫺櫻欄權欏欒欖欞欵欽歎歐歛歟歡歲' +
    '歷歸歿殘殞殤殨殫殮殯殰殲殺殼毀毆毬毿氂氈氌氣氫氬氳氹氾汎汙決沍沒沖況洩洶浹涇涼淒淚淥淨淪淵淶淺渙減渦測渾湊湞湧湯溈準溝溫溼滄滅滌滎滬滯滲滷滸滻滾滿漁漚漢漣漬漲漵漸漿潁潑潔潙潛潤潯潰潷潿澀澆澇澗澠澤澦澩' +
    '澮澱濁濃濕濘濟濤濫濬濰濱濺濼濾瀅瀆瀇瀉瀋瀏瀕瀘瀝瀟瀠瀦瀧瀨瀰瀲瀾灃灄灑灕灘灝灠灣灤灧災為烏烴無煉煒煙煢煥煩煬煱熅熒熗熱熲熾燁燄燈燉燐燒燙燜營燦燬燭燴燶燻燼燾燿爍爐爛爭爲爺爾牀牆牋牘牽犖犢犧狀狹狽猙猶猻' +
    '獁獃獄獅獎獨獪獫獮獰獱獲獵獷獸獺獻獼玀現琺琿瑋瑒瑣瑤瑩瑪瑯瑲璉璣璦璫環璽瓊瓏瓔瓚甌甕產産畝畢畫異當疇疊痀痙痠痾瘂瘋瘍瘓瘞瘡瘧瘮瘲瘺瘻療癆癇癉癒癘癟癡癢癤癥癧癩癬癭癮癰癱癲發皁皚皰皸皺盃盜盞盡監盤盧盪眞' +
    '眥眾睏睜睞睪瞇瞘瞜瞞瞭瞶瞼矓矚矯砲硏硜硤硨硯碩碭碸確碼磑磚磣磧磯磽礆礎礙礡礦礪礫礬礮礱祕祿禍禎禕禡禦禪禮禰禱禿秈稅稈稏稜稟種稱穀穌積穎穠穡穢穩穫穭窩窪窮窯窵窶窺竄竅竇竈竊竪競筆筍筧筴箇箋箎箏箝節範築篋' +
    '篔篤篩篳簀簆簍簞簡簣簫簷簹簽簾籃籌籐籙籜籟籠籤籩籪籬籮籲粧粵糝糞糧糰糲糴糶糹糾紀紂約紅紆紇紈紉紋納紐紓純紕紖紗紘紙級紛紜紝紡紬紮細紱紲紳紵紹紺紼紿絀終絃組絅絆絎結絕絛絝絞絡絢給絨絰統絲絳絶絹綁綃綆綈綉' +
    '綌綏綐綑經綜綞綠綢綣綫綬維綯綰綱網綳綴綵綸綹綺綻綽綾綿緄緇緊緋緑緒緓緔緗緘緙線緝緞締緡緣緦編緩緬緯緱緲練緶緹緻縈縉縊縋縐縑縕縗縛縝縞縟縣縧縫縭縮縱縲縳縴縵縶縷縹總績繃繅繆繒織繕繚繞繡繢繩繪繫繭繮繯繰繳' +
    '繸繹繼繽繾繿纈纊續纍纏纓纔纖纘纜缽罈罌罎罣罰罵罷羅羆羈羋羣羥羨義羶習翫翹翺耬耮聖聞聯聰聲聳聵聶職聹聽聾肅脅脈脛脣脫脹腎腖腡腦腫腳腸膃膚膠膩膽膾膿臉臍臏臘臚臟臠臢臥臨臺與興舉舊舖艙艤艦艫艱艷芻苎苧茲荊荳' +
    '莊莖莢莧菓華菸萇萊萬萵葉葒葤葦葯葷蒐蒓蒔蒞蒼蓀蓆蓋蓮蓯蓽蔔蔞蔣蔥蔦蔭蔴蕁蕆蕎蕒蕓蕕蕘蕢蕩蕪蕭蕷薀薈薊薌薑薔薘薟薦薩薳薴薺藉藍藎藝藥藪藴藶藷藹藺蘄蘆蘇蘊蘋蘚蘞蘢蘭蘺蘿虆處虛虜號虧虯蛺蛻蜆蝕蝟蝦蝨蝸螄螞螢' +
    '螮螻螿蟄蟈蟎蟣蟬蟯蟲蟶蟻蠅蠆蠍蠐蠑蠔蠟蠣蠧蠨蠱蠶蠻衆衊術衚衛衝袞袴裊裏補裝裡製複褌褘褲褳褸褻襇襏襖襝襠襤襪襬襯襲覈見覎規覓視覘覡覥覦親覬覯覲覷覺覽覿觀觴觶觸訁訂訃計訊訌討訐訒訓訕訖託記訛訝訟訢訣訥訩訪' +
    '設許訴訶診註証詁詆詎詐詒詔評詖詗詘詛詞詠詡詢詣試詩詫詬詭詮詰話該詳詵詼詿誄誅誆誇誌認誑誒誕誘誚語誠誡誣誤誥誦誨說説誰課誶誹誼誾調諂諄談諉請諍諏諑諒論諗諛諜諝諞諡諢諤諦諧諫諭諮諱諳諶諷諸諺諼諾謀謁謂謄謅' +
    '謊謎謐謔謖謗謙謚講謝謠謡謨謫謬謭謳謹謾譁譅證譎譏譖識譙譚譜譟譫譯議譴護譸譽譾讀變讌讎讒讓讕讖讚讜讞豈豎豐豔豬豶貍貓貙貝貞貟負財貢貧貨販貪貫責貯貰貲貳貴貶買貸貺費貼貽貿賀賁賂賃賄賅資賈賊賑賒賓賕賙賚賜賞' +
    '賠賡賢賣賤賦賧質賫賬賭賰賴賵賸賺賻購賽賾贄贅贇贈贊贋贍贏贐贓贔贖贗贛贜赬趕趙趨趲跡跤跼踐踡踰踴蹌蹕蹟蹣蹤蹧蹺躂躉躊躋躍躑躒躓躕躚躡躥躦躪軀車軋軌軍軑軒軔軛軟軤軫軲軸軹軺軻軼軾較輅輇輈載輊輒輓輔輕輛輜輝' +
    '輞輟輥輦輩輪輬輯輳輸輻輾輿轀轂轄轅轆轉轍轎轔轝轟轡轢轤辦辭辮辯農迴逕這連週進遊運過達違遙遜遞遠適遯遲遷選遺遼邁還邇邊邏邐郟郵鄆鄉鄒鄔鄖鄧鄭鄰鄲鄴鄶鄺酇酈醃醖醜醞醫醬醱醼釀釁釃釅釋釐釒釓釔釕釗釘釙針釣釤' +
    '釦釧釩釵釷釹釺鈀鈁鈃鈄鈈鈉鈍鈎鈐鈑鈒鈔鈕鈞鈣鈥鈦鈧鈮鈰鈳鈴鈷鈸鈹鈺鈽鈾鈿鉀鉅鉈鉉鉋鉍鉑鉕鉗鉚鉛鉞鉢鉤鉦鉬鉭鉶鉸鉺鉻鉿銀銃銅銍銑銓銖銘銚銛銜銠銣銥銦銨銩銪銫銬銱銲銳銷銹銻銼鋁鋃鋅鋇鋌鋏鋒鋙鋝鋟鋣鋤鋥鋦鋨' +
    '鋩鋪鋭鋮鋯鋰鋱鋶鋸鋼錁錄錆錇錈錏錐錒錕錘錙錚錛錟錠錡錢錦錨錩錫錮錯録錳錶錸鍀鍁鍃鍆鍇鍈鍊鍋鍍鍔鍘鍚鍛鍠鍤鍥鍩鍬鍰鍵鍶鍺鍾鎂鎄鎇鎊鎔鎖鎗鎘鎚鎛鎡鎢鎣鎦鎧鎩鎪鎬鎮鎰鎲鎳鎵鎸鎿鏃鏇鏈鏌鏍鏐鏑鏗鏘鏜鏝鏞鏟鏡鏢' +
    '鏤鏨鏰鏵鏷鏹鏽鐃鐋鐐鐒鐓鐔鐘鐙鐝鐠鐦鐧鐨鐫鐮鐲鐳鐵鐶鐸鐺鐿鑄鑊鑌鑑鑒鑔鑕鑞鑠鑣鑥鑭鑰鑱鑲鑷鑹鑼鑽鑾鑿钁長門閂閃閆閈閉開閌閎閏閑閒間閔閘閡関閣閥閧閨閩閫閬閭閱閲閶閹閻閼閽閾閿闃闆闇闈闊闋闌闍闐闒闓闔闕闖' +
    '闘關闞闠闡闢闤闥阨阪陘陝陞陣陰陳陸陽隄隉隊階隕際隨險隱隴隸隻雋雖雙雛雜雞離難雲電霑霢霧霽靂靄靈靚靜靦靨靷鞀鞏鞝鞽韁韃韉韋韌韍韓韙韜韞韮韻響頁頂頃項順頇須頊頌頎頏預頑頒頓頗領頜頡頤頦頭頮頰頲頴頷頸頹頻頽' +
    '顆題額顎顏顒顓顔願顙顛類顢顥顧顫顬顯顰顱顳顴風颭颮颯颱颳颶颸颺颻颼飀飄飆飈飛飠飢飣飥飩飪飫飭飯飲飴飼飽飾飿餃餄餅餉養餌餎餏餑餒餓餕餖餘餚餛餜餞餡館餬餱餳餵餶餷餺餼餽餾餿饁饃饅饈饉饊饋饌饑饒饗饜饞饢馬馭' +
    '馮馱馳馴馹駁駐駑駒駔駕駘駙駛駝駟駡駢駭駰駱駸駿騁騂騅騌騍騎騏騖騙騤騧騫騭騮騰騶騷騸騾驀驁驂驃驄驅驊驌驍驏驕驗驚驛驟驢驤驥驦驪驫骯髏髒體髕髖髮鬀鬆鬍鬚鬢鬥鬧鬨鬩鬭鬮鬱魎魘魚魛魢魨魯魴魷魺鮁鮃鮊鮋鮍鮎鮐鮑' +
    '鮒鮓鮚鮜鮝鮞鮦鮪鮫鮭鮮鮳鮶鮺鯀鯁鯇鯉鯊鯒鯔鯕鯖鯛鯝鯡鯢鯤鯧鯨鯪鯫鯰鯴鯷鯽鯿鰁鰂鰃鰈鰉鰍鰏鰐鰒鰓鰜鰟鰠鰣鰥鰨鰩鰭鰮鰱鰲鰳鰵鰷鰹鰺鰻鰼鰾鱂鱅鱈鱉鱒鱔鱖鱗鱘鱝鱟鱠鱣鱤鱧鱨鱭鱯鱷鱸鱺鳥鳧鳩鳬鳲鳳鳴鳶鳾鴆鴇鴉鴒' +
    '鴕鴛鴝鴞鴟鴣鴦鴨鴯鴰鴴鴷鴻鴿鵁鵂鵃鵐鵑鵒鵓鵜鵝鵠鵡鵪鵬鵮鵯鵲鵷鵾鶄鶇鶉鶊鶓鶖鶘鶚鶡鶥鶩鶪鶬鶯鶲鶴鶹鶺鶻鶼鷀鷁鷂鷄鷈鷊鷓鷖鷗鷙鷚鷥鷦鷫鷯鷲鷳鷸鷹鷺鷽鷿鸂鸇鸌鸏鸕鸘鸚鸛鸝鸞鹵鹹鹺鹼鹽麗麤麥麩麯麵麼麽黃黌點' +
    '黨黲黴黶黷黽黿鼇鼈鼉鼕鼴齊齋齎齏齒齔齕齗齙齜齟齠齡齣齦齧齩齪齬齲齶齷龍龎龐龔龕龜㠏㩜䊷䋙䋻䝼䬗䯀䰾䱽䲁䶧';
const T2S_DST =
    '丢并干乱亘亚伫布占并来仑侣局俣系伣侠私具伥俩俫仓个们幸仿伦伟侧侦伪杰伧伞备家佣偬传伛债伤倾偻仅戮佥侨仆伪侥偾雇价仪侬亿侩俭傧俦侪尽偿优储俪㑩傩傥俨凶兑儿兖内两册幂净冻凛凯别删刭则克刹刬刚剥剐剀创铲划剧' +
    '刘刽刿剑㓥剂㔉劲动勖务勋胜劳势勚劢勋励劝匀匦汇匮区协恤却厍厕厌厉厣参叁丛咤吣吴呐吕啕呙员呗吣念问启哑启唡㖞唤亮丧吃乔单哟呛啬唝吗呜唢哔叹喽呕啧尝唛哗唠啸叽哓呒啴嘘㖊咝哒哝哕嗳哙喷吨当咛吓哜尝噜啮咽呖咙' +
    '向亸喾严嘤啭嗫嚣冁呓啰禧嘱啮囱囵国围园圆图团埯垭采执坚垩垴埚尧报场块茔垲埘涂冢坞埙尘堑垫坠堕坟墙垦坛垱埙压垒圹垆坛坏垄垅坜坝壮壶壸寿够梦伙夹奂奥奁夺奖奋姹妆姐姗奸侄娱娄妇娅娲妫媪妈袅妪妩娴婳妫娆婵娇嫱' +
    '袅嫒嬷嫔婴婶娘娈孙学孪宫寝实宁审写宽宠宝克将专寻对导尴届尸屃屉屡层屦属冈岘岛峡崃昆岗仑峥岽岚嵝崭岖嵚崂峤峣峄崄岙嵘岭屿岿峦巅岩巯帅师帐带帧帏帼帻帜币帮帱干几库厕厢厩厦厨厮庙厂庑废广廪庐厅回弑吊弪张强别' +
    '弹弥弯汇彝彦佛后径从徕复彷征彻恒耻悦悮德怅闷凄恶恼恽恻爱惬悫怆恺忾栗殷态愠惨惭恸惯悫怄怂虑悭庆戚欲忧惫怜凭愦惮愤悯怃宪忆勤恳应怿懔蒙怼懑恹忧惩懒怀悬忏惧慑恋戆戋戗戬战戯戏户抛捝挟舍扪卷扫抡挜挣挂采拣扬' +
    '换挥构损摇捣捶扇拓揾抢榨捂掴掼搂挚抠抟折掺捞挦撑挠捻㧑挢掸掸拨抚扑揿挞挝捡拥掳择击挡㧟担据挤捣拟摈拧搁掷扩撷摆擞撸扰摅撵拢拦撄搀撺携摄攒挛摊搅揽败叙敌数敛毙斓斩断于升时晋昼晕晖旸畅暂昵晔历昙晓向暧旷昽' +
    '晒书会胧东丫栅杆栀枧条枭棁弃枨枣栋栈栖梾桠杨枫桢业极谷杩荣榅桤构枪杠橐梿椠椁桨桩乐枞梁楼标枢样朴树桦桡桥机椭横檩柽档桧楫槚检樯梼台槟柠槛柜橹榈栉椟橼栎橱槠栌枥橥榇蘖栊榉棂樱栏权椤栾榄棂款钦叹欧敛欤欢岁' +
    '历归殁残殒殇㱮殚殓殡㱩歼杀壳毁殴球毵牦毡氇气氢氩氲凼泛泛污决冱没冲况泄汹浃泾凉凄泪渌净沦渊涞浅涣减涡测浑凑浈涌汤沩准沟温湿沧灭涤荥沪滞渗卤浒浐滚满渔沤汉涟渍涨溆渐浆颍泼洁沩潜润浔溃滗涠涩浇涝涧渑泽滪泶' +
    '浍淀浊浓湿泞济涛滥浚潍滨溅泺滤滢渎㲿泻沈浏濒泸沥潇潆潴泷濑弥潋澜沣滠洒漓滩灏漤湾滦滟灾为乌烃无炼炜烟茕焕烦炀㶽煴荧炝热颎炽烨焰灯炖磷烧烫焖营灿毁烛烩㶶熏烬焘耀烁炉烂争为爷尔床墙笺牍牵荦犊牺状狭狈狰犹狲' +
    '犸呆狱狮奖独狯猃狝狞㺍获猎犷兽獭献猕猡现珐珲玮玚琐瑶莹玛琅玱琏玑瑷珰环玺琼珑璎瓒瓯瓮产产亩毕画异当畴叠佝痉酸疴痖疯疡痪瘗疮疟瘆疭瘘瘘疗痨痫瘅愈疠瘪痴痒疖症疬癞癣瘿瘾痈瘫癫发皂皑疱皲皱杯盗盏尽监盘卢荡真' +
    '眦众困睁睐睾眯眍䁖瞒了瞆睑眬瞩矫炮研硁硖砗砚硕砀砜确码硙砖碜碛矶硗硷础碍礴矿砺砾矾炮砻秘禄祸祯祎祃御禅礼祢祷秃籼税秆䅉棱禀种称谷稣积颖秾穑秽稳获稆窝洼穷窑窎窭窥窜窍窦灶窃竖竞笔笋笕䇲个笺篪筝钳节范筑箧' +
    '筼笃筛筚箦筘篓箪简篑箫檐筜签帘篮筹藤箓箨籁笼签笾簖篱箩吁妆粤糁粪粮团粝籴粜纟纠纪纣约红纡纥纨纫纹纳纽纾纯纰纼纱纮纸级纷纭纴纺䌷扎细绂绁绅纻绍绀绋绐绌终弦组䌹绊绗结绝绦绔绞络绚给绒绖统丝绛绝绢绑绡绠绨绣' +
    '绤绥䌼捆经综缍绿绸绻线绶维绹绾纲网绷缀彩纶绺绮绽绰绫绵绲缁紧绯绿绪绬绱缃缄缂线缉缎缔缗缘缌编缓缅纬缑缈练缏缇致萦缙缢缒绉缣缊缞缚缜缟缛县绦缝缡缩纵缧䌸纤缦絷缕缥总绩绷缫缪缯织缮缭绕绣缋绳绘系茧缰缳缲缴' +
    '䍁绎继缤缱䍀缬纩续累缠缨才纤缵缆钵坛罂坛挂罚骂罢罗罴羁芈群羟羡义膻习玩翘翱耧耢圣闻联聪声耸聩聂职聍听聋肃胁脉胫唇脱胀肾胨脶脑肿脚肠腽肤胶腻胆脍脓脸脐膑腊胪脏脔臜卧临台与兴举旧铺舱舣舰舻艰艳刍苧苎兹荆豆' +
    '庄茎荚苋果华烟苌莱万莴叶荭荮苇药荤搜莼莳莅苍荪席盖莲苁荜卜蒌蒋葱茑荫麻荨蒇荞荬芸莸荛蒉荡芜萧蓣蕰荟蓟芗姜蔷荙莶荐萨䓕苧荠借蓝荩艺药薮蕴苈薯蔼蔺蕲芦苏蕴苹藓蔹茏兰蓠萝蔂处虚虏号亏虬蛱蜕蚬蚀猬虾虱蜗蛳蚂萤' +
    '䗖蝼螀蛰蝈螨虮蝉蛲虫蛏蚁蝇虿蝎蛴蝾蚝蜡蛎蠹蟏蛊蚕蛮众蔑术胡卫冲衮绔袅里补装里制复裈袆裤裢褛亵裥袯袄裣裆褴袜䙓衬袭核见觃规觅视觇觋觍觎亲觊觏觐觑觉览觌观觞觯触讠订讣计讯讧讨讦讱训讪讫托记讹讶讼䜣诀讷讻访' +
    '设许诉诃诊注证诂诋讵诈诒诏评诐诇诎诅词咏诩询诣试诗诧诟诡诠诘话该详诜诙诖诔诛诓夸志认诳诶诞诱诮语诚诫诬误诰诵诲说说谁课谇诽谊訚调谄谆谈诿请诤诹诼谅论谂谀谍谞谝谥诨谔谛谐谏谕谘讳谙谌讽诸谚谖诺谋谒谓誊诌' +
    '谎谜谧谑谡谤谦谥讲谢谣谣谟谪谬谫讴谨谩哗䜧证谲讥谮识谯谭谱噪谵译议谴护诪誉谫读变䜩雠谗让谰谶赞谠谳岂竖丰艳猪豮狸猫䝙贝贞贠负财贡贫货贩贪贯责贮贳赀贰贵贬买贷贶费贴贻贸贺贲赂赁贿赅资贾贼赈赊宾赇赒赉赐赏' +
    '赔赓贤卖贱赋赕质赍账赌䞐赖赗剩赚赙购赛赜贽赘赟赠赞赝赡赢赆赃赑赎赝赣赃赪赶赵趋趱迹交局践蜷逾踊跄跸迹蹒踪糟跷跶趸踌跻跃踯跞踬蹰跹蹑蹿躜躏躯车轧轨军轪轩轫轭软轷轸轱轴轵轺轲轶轼较辂辁辀载轾辄挽辅轻辆辎辉' +
    '辋辍辊辇辈轮辌辑辏输辐辗舆辒毂辖辕辘转辙轿辚舆轰辔轹轳办辞辫辩农回迳这连周进游运过达违遥逊递远适遁迟迁选遗辽迈还迩边逻逦郏邮郓乡邹邬郧邓郑邻郸邺郐邝酂郦腌酝丑酝医酱酦宴酿衅酾酽释厘钅钆钇钌钊钉钋针钓钐' +
    '扣钏钒钗钍钕钎钯钫钘钭钚钠钝钩钤钣钑钞钮钧钙钬钛钪铌铈钶铃钴钹铍钰钸铀钿钾钜铊铉铇铋铂钷钳铆铅钺钵钩钲钼钽铏铰铒铬铪银铳铜铚铣铨铢铭铫铦衔铑铷铱铟铵铥铕铯铐铞焊锐销锈锑锉铝锒锌钡铤铗锋铻锊锓铘锄锃锔锇' +
    '铓铺锐铖锆锂铽锍锯钢锞录锖锫锩铔锥锕锟锤锱铮锛锬锭锜钱锦锚锠锡锢错录锰表铼锝锨锪钔锴锳炼锅镀锷铡钖锻锽锸锲锘锹锾键锶锗钟镁锿镅镑镕锁枪镉锤镈镃钨蓥镏铠铩锼镐镇镒镋镍镓镌镎镞镟链镆镙镠镝铿锵镗镘镛铲镜镖' +
    '镂錾镚铧镤镪锈铙铴镣铹镦镡钟镫镢镨锎锏镄镌镰镯镭铁镮铎铛镱铸镬镔鉴鉴镲锧镴铄镳镥镧钥镵镶镊镩锣钻銮凿䦆长门闩闪闫闬闭开闶闳闰闲闲间闵闸阂关阁阀哄闺闽阃阆闾阅阅阊阉阎阏阍阈阌阒板暗闱阔阕阑阇阗阘闿阖阙闯' +
    '斗关阚阓阐辟阛闼厄坂陉陕升阵阴陈陆阳堤陧队阶陨际随险隐陇隶只隽虽双雏杂鸡离难云电沾霡雾霁雳霭灵靓静腼靥纼鼗巩绱鞒缰鞑鞯韦韧韨韩韪韬韫韭韵响页顶顷项顺顸须顼颂颀颃预顽颁顿颇领颌颉颐颏头颒颊颋颕颔颈颓频颓' +
    '颗题额颚颜颙颛颜愿颡颠类颟颢顾颤颥显颦颅颞颧风飐飑飒台刮飓飔飏飖飕飗飘飙飚飞饣饥饤饦饨饪饫饬饭饮饴饲饱饰饳饺饸饼饷养饵饹饻饽馁饿馂饾余肴馄馃饯馅馆糊糇饧喂馉馇馎饩馈馏馊馌馍馒馐馑馓馈馔饥饶飨餍馋馕马驭' +
    '冯驮驰驯驲驳驻驽驹驵驾骀驸驶驼驷骂骈骇骃骆骎骏骋骍骓骔骒骑骐骛骗骙䯄骞骘骝腾驺骚骟骡蓦骜骖骠骢驱骅骕骁骣骄验惊驿骤驴骧骥骦骊骉肮髅脏体髌髋发剃松胡须鬓斗闹哄阋斗阄郁魉魇鱼鱽鱾鲀鲁鲂鱿鲄鲅鲆鲌鲉鲏鲇鲐鲍' +
    '鲋鲊鲒鲘鲞鲕鲖鲔鲛鲑鲜鲓鲪鲝鲧鲠鲩鲤鲨鲬鲻鲯鲭鲷鲴鲱鲵鲲鲳鲸鲮鲰鲶鲺鳀鲫鳊鳈鲗鳂鲽鳇鳅鲾鳄鳆鳃鳒鳑鳋鲥鳏鳎鳐鳍鳁鲢鳌鳓鳘鲦鲣鲹鳗鳛鳔鳉鳙鳕鳖鳟鳝鳜鳞鲟鲼鲎鲙鳣鳡鳢鲿鲚鳠鳄鲈鲡鸟凫鸠凫鸤凤鸣鸢䴓鸩鸨鸦鸰' +
    '鸵鸳鸲鸮鸱鸪鸯鸭鸸鸹鸻䴕鸿鸽䴔鸺鸼鹀鹃鹆鹁鹈鹅鹄鹉鹌鹏鹐鹎鹊鹓鹍䴖鸫鹑鹒鹋鹙鹕鹗鹖鹛鹜䴗鸧莺鹟鹤鹠鹡鹘鹣鹚鹢鹞鸡䴘鹝鹧鹥鸥鸷鹨鸶鹪鹔鹩鹫鹇鹬鹰鹭鸴䴙㶉鹯鹱鹲鸬鹴鹦鹳鹂鸾卤咸鹾碱盐丽粗麦麸曲面么么黄黉点' +
    '党黪霉黡黩黾鼋鳌鳖鼍冬鼹齐斋赍齑齿龀龁龂龅龇龃龆龄出龈啮咬龊龉龋腭龌龙厐庞龚龛龟㟆㨫䌶䌺䌾䞍扬䯅鲃䲝鳚咬';

// =============================================================
// B16 — PHRASE CUES from WORD-level timestamps (MP4/MP3 → original SRT)
// =============================================================
// Why: Groq (segment), AssemblyAI (/sentences) and Gladia (utterances / ready-made SRT) only gave
// sentence-level timing, so Chinese came out as 30-80 character cues, words were cut in half at
// chunk borders, and Traditional / Simplified characters were mixed. Now every provider is asked
// for WORD timestamps, all chunks are merged into ONE timeline, and short phrase-sized cues are
// rebuilt from it (split at real pauses, punctuation and word boundaries).
const LS_ZH_SCRIPT = 'neoyangon_zh_script'; // 'simplified' (default) | 'off' — localStorage.setItem('neoyangon_zh_script','off') keeps the provider's own script
const CHUNK_PAD_SEC = 1.5;                  // each chunk is sent with this much extra audio on both sides; only words whose centre lies inside the chunk's own range are kept
const PHRASE_OPTS = {
    cjk:   { maxChars: 14, minChars: 4,  pauseSec: 0.30, maxDurSec: 4.5 }, // maxChars is overridden by the "Max chars / cue" input
    latin: { maxChars: 42, minChars: 12, pauseSec: 0.60, maxDurSec: 6.0 }
};
const CJK_ANY_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
const END_SENT_RE = /(?:[。！？!?…]|\.)["”’」』）)]*$/;
const END_CLAUSE_RE = /[，、；：,;:]["”’」』）)]*$/;
const VISIBLE_STRIP_RE = /[\s，。！？、；：…·“”‘’「」『』（）《》〈〉【】—～,.!?;:"'()\[\]-]/g;

// Provider words → [{text,start,end}] in seconds, sorted. A runaway token (Whisper sometimes
// stretches the last word over the following silence) is capped at 1.5 s.
function normalizeWordList(list, toSec) {
    const out = [];
    (list || []).forEach(w => {
        const text = String((w && (w.text !== undefined ? w.text : w.word)) ?? '').trim();
        let s = Number(w && w.start), e = Number(w && w.end);
        if (!text || !isFinite(s)) return;
        s = toSec(s);
        e = isFinite(e) ? toSec(e) : s + 0.3;
        if (e < s) e = s + 0.05;
        if (e - s > 1.5) e = s + 1.5;
        out.push({ text, start: s, end: e });
    });
    out.sort((a, b) => a.start - b.start);
    return out;
}

function joinWithOffsets(tokens) {
    let out = '';
    const ends = [];
    tokens.forEach(t => {
        if (out) {
            const a = out.charAt(out.length - 1), b = t.text.charAt(0);
            const glue = (CJK_ANY_RE.test(a) && CJK_ANY_RE.test(b)) || /[，。！？、；：…（「“]/.test(a);
            if (!glue) out += ' ';
        }
        out += t.text;
        ends.push(out.length);
    });
    return { text: out, ends };
}
function glueText(a, b) {
    const x = a.charAt(a.length - 1), y = b.charAt(0);
    return (CJK_ANY_RE.test(x) && CJK_ANY_RE.test(y)) ? a + b : a + ' ' + b;
}
function lenOfText(text, mode) {
    return mode === 'cjk' ? text.replace(VISIBLE_STRIP_RE, '').length : text.trim().length;
}
function lenOfTokens(tokens, mode) {
    return lenOfText(joinWithOffsets(tokens).text, mode);
}

// Word boundaries inside an unspaced Chinese string (so a cue never breaks "储物|戒指" when a
// better break exists). Intl.Segmenter is built into current browsers; if it is missing we
// simply skip this preference.
let _wordSegmenter;
function wordBoundarySet(text) {
    try {
        if (_wordSegmenter === undefined) {
            _wordSegmenter = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
        }
        if (!_wordSegmenter) return null;
        const set = new Set();
        for (const s of _wordSegmenter.segment(text)) { set.add(s.index); set.add(s.index + s.segment.length); }
        return set;
    } catch (e) { return null; }
}

function detectCueMode(sample) {
    const cjk = (sample.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g) || []).length;
    const other = (sample.match(/[A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u1000-\u109F]/g) || []).length;
    return cjk >= Math.max(1, other) ? 'cjk' : 'latin';
}

// words: [{text,start,end}] on ONE timeline. Returns [{start,end,text}] (raw text, still with punctuation).
function buildPhraseCues(words, mode) {
    const o = PHRASE_OPTS[mode];
    const cues = [];
    let cur = [];

    const emit = (toks) => {
        if (!toks.length) return;
        cues.push({ start: toks[0].start, end: toks[toks.length - 1].end, text: joinWithOffsets(toks).text });
    };

    // Best index i (1..n-1) to break BEFORE toks[i]: biggest pause wins, sentence/clause punctuation
    // adds a bonus, breaking in the middle of a lexical word is penalised.
    const bestBreak = (toks) => {
        const joined = joinWithOffsets(toks);
        const bounds = mode === 'cjk' ? wordBoundarySet(joined.text) : null;
        let bi = -1, bs = -Infinity;
        for (let i = 1; i < toks.length; i++) {
            if (lenOfTokens(toks.slice(0, i), mode) < o.minChars) continue;
            let score = toks[i].start - toks[i - 1].end;
            const prevText = toks[i - 1].text;
            if (END_SENT_RE.test(prevText)) score += 1.0;
            else if (END_CLAUSE_RE.test(prevText)) score += 0.4;
            if (bounds && !bounds.has(joined.ends[i - 1])) score -= 0.9;
            if (score >= bs) { bs = score; bi = i; }
        }
        return bi;
    };

    for (const w of words) {
        if (cur.length) {
            const prev = cur[cur.length - 1];
            const gap = w.start - prev.end;
            const curLen = lenOfTokens(cur, mode);
            let brk = false;
            if (gap >= o.pauseSec) brk = true;
            else if (END_SENT_RE.test(prev.text) && curLen >= o.minChars) brk = true;
            else if (END_CLAUSE_RE.test(prev.text) && curLen >= o.minChars + 2) brk = true;
            if (brk) { emit(cur); cur = []; }
        }
        cur.push(w);
        while (cur.length > 1 && (lenOfTokens(cur, mode) > o.maxChars || (cur[cur.length - 1].end - cur[0].start) > o.maxDurSec)) {
            const bi = bestBreak(cur);
            if (bi > 0) { emit(cur.slice(0, bi)); cur = cur.slice(bi); }
            else { emit(cur.slice(0, -1)); cur = cur.slice(-1); }
        }
    }
    emit(cur);
    return cues;
}

// Tiny leftovers (1-2 CJK characters) that were split off WITHOUT a real pause are glued back onto
// the neighbour they are closest to — a real pause (a one-word reply like 好) is left alone.
function mergeTinyCues(cues, mode) {
    const o = PHRASE_OPTS[mode];
    const tiny = mode === 'cjk' ? 2 : 3;
    const MAX_GAP = 0.45;
    const out = [];
    for (let i = 0; i < cues.length; i++) {
        const c = cues[i];
        if (lenOfText(c.text, mode) > tiny) { out.push(c); continue; }
        const prev = out[out.length - 1], next = cues[i + 1];
        const gp = prev ? c.start - prev.end : Infinity;
        const gn = next ? next.start - c.end : Infinity;
        const fitsPrev = !!prev && gp < MAX_GAP && lenOfText(prev.text + c.text, mode) <= o.maxChars + 2;
        const fitsNext = !!next && gn < MAX_GAP && lenOfText(c.text + next.text, mode) <= o.maxChars + 2;
        if (fitsNext && (!fitsPrev || gn <= gp)) { next.start = c.start; next.text = glueText(c.text, next.text); }
        else if (fitsPrev) { prev.end = c.end; prev.text = glueText(prev.text, c.text); }
        else out.push(c);
    }
    return out;
}

// Fallback for a chunk where the provider returned NO word timestamps: cut each sentence-level
// segment at punctuation / max length and share its time by character count.
function segmentToCues(seg, mode) {
    const o = PHRASE_OPTS[mode];
    const text = String(seg.text || '').trim();
    if (!text) return [];
    const pieces = text.match(/[^。！？!?，、；,;…]+[。！？!?，、；,;…]*|[。！？!?，、；,;…]+/g) || [text];
    const groups = [];
    let cur = '';
    pieces.forEach(p => {
        if (!cur || lenOfText(cur + p, mode) <= o.maxChars) cur += p;
        else { groups.push(cur); cur = p; }
    });
    if (cur) groups.push(cur);
    const finalParts = [];
    groups.forEach(g => {
        if (lenOfText(g, mode) <= o.maxChars * 1.3) { finalParts.push(g); return; }
        if (mode === 'cjk') {
            const chars = Array.from(g);
            for (let i = 0; i < chars.length; i += o.maxChars) finalParts.push(chars.slice(i, i + o.maxChars).join(''));
        } else {
            let line = '';
            g.split(/\s+/).forEach(wd => {
                if (line && (line + ' ' + wd).length > o.maxChars) { finalParts.push(line); line = wd; }
                else line = line ? line + ' ' + wd : wd;
            });
            if (line) finalParts.push(line);
        }
    });
    const total = finalParts.reduce((n, p) => n + Math.max(1, lenOfText(p, mode)), 0);
    const dur = Math.max(seg.end - seg.start, 0.1);
    let t = seg.start;
    return finalParts.map(p => {
        const share = Math.max(1, lenOfText(p, mode)) / total;
        const s = t, e = t + dur * share;
        t = e;
        return { start: s, end: e, text: p };
    });
}

let _t2sMap = null;
function toSimplifiedChinese(text) {
    if (!_t2sMap) {
        _t2sMap = new Map();
        const src = Array.from(T2S_SRC), dst = Array.from(T2S_DST);
        for (let i = 0; i < src.length; i++) _t2sMap.set(src[i], dst[i]);
    }
    const chars = Array.from(text);
    let out = '';
    for (let i = 0; i < chars.length; i++) {
        const c = chars[i];
        if (c === '乾' && (chars[i + 1] === '坤' || chars[i - 1] === '坤')) { out += c; continue; } // 乾坤 is spelled the same in Simplified
        out += _t2sMap.get(c) || c;
    }
    return out;
}

function shouldSimplifyChinese(language, mode, sample) {
    if (mode !== 'cjk') return false;
    if (safeLsGet(LS_ZH_SCRIPT) === 'off') return false;
    const lang = String(language || 'auto').toLowerCase();
    const zhLike = lang === 'auto' || lang === 'zh' || lang === 'chinese' || lang.startsWith('zh-') || lang.startsWith('zh_');
    if (!zhLike || /(?:^|[-_])(tw|hk|mo|hant)$/.test(lang)) return false;
    if (/[\u3040-\u30ff\uac00-\ud7af]/.test(sample)) return false; // kana / hangul present → Japanese or Korean, leave kanji alone
    return true;
}

// Final cue text: CJK cues carry no punctuation and no spaces between Han characters (same look as
// hand-made Chinese subtitles); stray Arabic/Hebrew glyphs Whisper hallucinates are removed.
function finalizeCueText(text, mode, simplify) {
    let t = String(text || '');
    if (mode === 'cjk') {
        t = t.replace(/[\u0590-\u08FF]/g, '')
             .replace(/[，。！？、；：…·“”‘’「」『』（）《》〈〉【】—～,!?;:"()\[\]]|\.(?!\d)/g, ' ')
             .replace(/\s+/g, ' ').trim()
             .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1');
        if (simplify) t = toSimplifiedChinese(t);
    } else {
        t = t.replace(/\s+/g, ' ').trim();
    }
    return t;
}

function emptyUnits() { return { words: [], segs: [] }; }

// One chunk's provider result → units on the FULL media timeline. `offsetSec` is where the sent
// audio started (chunk start minus padding); `core` is the chunk's own [start,end) range — words /
// segments whose centre lies outside it belong to the neighbouring chunk and are dropped.
// Whisper-style providers invent "credit / outro" lines over music, effects and silence (they come from the subtitle
// files the model was trained on). These are never dialogue: 字幕志愿者 杨栋梁, "Thanks for watching", Amara.org ...
// Text is compared with spaces and punctuation removed. Phrases that could also be real speech ("thanks for
// watching" and the like) only count when they are the WHOLE cue.
const KNOWN_HALLU_RES = [
    /字幕志愿者|字幕志願者/,
    /中文字幕由|字幕由.{0,20}(提供|制作|製作)/,
    /amaraorg/i,
    /请不吝点赞|請不吝點贊|請不吝點讚|点赞订阅|點贊訂閱|點讚訂閱|订阅转发|訂閱轉發/,
    /明镜与点点栏目|明鏡與點點欄目|明镜需要您的支持|明鏡需要您的支持/,
    /优优独播剧场|優優獨播劇場|yoyotelevisionseries/i,
    /^(谢谢|感谢|感謝|謝謝)(大家)?(观看|收看|觀看)$/,
    /^(thanksforwatching|thankyouforwatching|pleasesubscribe|likeandsubscribe|subtitlesbytheamaraorgcommunity)$/i,
    /^(ご視聴ありがとうございました|チャンネル登録(お願いします)?)$/,
    /^(시청해주셔서감사합니다|구독과좋아요)$/
];
function isKnownHallucinationText(text) {
    let t = '';
    try { t = String(text || '').replace(/[\s\p{P}\p{S}]+/gu, ''); } catch (e) { t = String(text || '').replace(/\s+/g, ''); }
    return !!t && KNOWN_HALLU_RES.some(re => re.test(t));
}

function providerResultToUnits(result, offsetSec, core) {
    const keep = (s, e) => { const m = (s + e) / 2; return m >= core.start && m < core.end; };

    // Sentence-level segments (Groq / AssemblyAI / Gladia utterances, or Gladia's ready-made SRT).
    let rawSegs = result.segments || [];
    if (!rawSegs.length && result.srtDirect) {
        rawSegs = parseSrt(result.srtDirect).map(s => {
            const p = s.timeLine.split('-->').map(x => x.trim());
            const a = p.length === 2 ? parseSrtTimestampToMs(p[0]) : null;
            const b = p.length === 2 ? parseSrtTimestampToMs(p[1]) : null;
            return (a === null || b === null) ? null : { start: a / 1000, end: b / 1000, text: s.textLines.join(' ') };
        }).filter(Boolean);
    }
    rawSegs = rawSegs.filter(s => (s.text || '').trim());
    const halluRanges = rawSegs.filter(s => isKnownHallucinationText(s.text)).map(s => [s.start, s.end]);
    if (halluRanges.length) rawSegs = rawSegs.filter(s => !isKnownHallucinationText(s.text));

    const rawWords = (result.words || []).filter(w => !halluRanges.some(([a, b]) => ((w.start + w.end) / 2) >= a && ((w.start + w.end) / 2) < b));
    // Providers sometimes return a word list that skips whole stretches (Whisper alignment drop-outs).
    // Any segment whose words cover under half of its text is rebuilt from the segment instead, and
    // the few stray words inside it are discarded so nothing is duplicated.
    const lowSegs = rawWords.length ? rawSegs.filter(s => segmentUnderCovered(s, rawWords)) : rawSegs;
    const inLow = (w) => rawWords.length && lowSegs.some(s => ((w.start + w.end) / 2) >= s.start && ((w.start + w.end) / 2) < s.end);

    const words = [];
    if (rawWords.length) {
        rawWords.forEach(w => {
            if (inLow(w)) return;
            const s = w.start + offsetSec, e = w.end + offsetSec;
            if (keep(s, e)) words.push({ text: w.text, start: s, end: e });
        });
    }
    const segs = [];
    lowSegs.forEach(s => {
        const a = s.start + offsetSec, b = s.end + offsetSec;
        if (keep(a, b)) segs.push({ start: a, end: b, text: s.text });
    });
    return { words, segs };
}

// True when the provider's word list explains less than half of a segment's text.
function segmentUnderCovered(seg, words) {
    const text = String(seg.text || '');
    const cjk = CJK_ANY_RE.test(text);
    const expected = cjk ? lenOfText(text, 'cjk') : text.trim().split(/\s+/).filter(Boolean).length;
    if (expected < 3) return false;
    let got = 0;
    words.forEach(w => {
        const m = (w.start + w.end) / 2;
        if (m >= seg.start && m < seg.end) got += cjk ? lenOfText(w.text, 'cjk') : 1;
    });
    return got < expected * 0.5;
}

// Dominant script of what the chunks returned: 'zh' | 'ja' | 'ko' | null (not clearly CJK).
function detectDominantLanguageCode(results) {
    let han = 0, kana = 0, hangul = 0, latin = 0;
    results.forEach(r => {
        if (!r) return;
        const text = (r.words || []).map(w => w.text).join('') + (r.segs || []).map(s => s.text).join('');
        han += (text.match(/[\u3400-\u4dbf\u4e00-\u9fff]/g) || []).length;
        kana += (text.match(/[\u3040-\u30ff]/g) || []).length;
        hangul += (text.match(/[\uac00-\ud7af]/g) || []).length;
        latin += (text.match(/[A-Za-z]/g) || []).length;
    });
    const cjk = han + kana + hangul;
    if (cjk < 50 || cjk < latin * 2) return null;
    if (hangul > han) return 'ko';
    if (kana > (han + kana) * 0.3) return 'ja';
    return 'zh';
}

// A chunk whose result is clearly in the wrong language for this media (Whisper auto-detect picked
// English for a quiet stretch: "I love it", "Go ahead") — or came back empty although it has speech.
function chunkLooksOffLanguage(units, hasRealSpeech) {
    const text = (units ? (units.words || []).map(w => w.text).join('') + (units.segs || []).map(s => s.text).join('') : '');
    const cjkN = (text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g) || []).length;
    const latinN = (text.match(/[A-Za-z]/g) || []).length;
    if (!text.trim()) return !!hasRealSpeech;
    return latinN >= 3 && cjkN < latinN;
}

// All chunks' units → final subs [{timeLine,textLines}] (sorted, punctuation-free, one script).
function assemblePhraseSubs(results, language, envelope, onLog) {
    if (typeof applyCueMaxChars === 'function') applyCueMaxChars();
    const words = [], segs = [];
    results.forEach(r => {
        if (!r) return;
        (r.words || []).forEach(w => words.push(w));
        (r.segs || []).forEach(s => segs.push(s));
    });
    if (!words.length && !segs.length) return [];
    words.sort((a, b) => a.start - b.start);

    const sample = words.map(w => w.text).join('') + segs.map(s => s.text).join('');
    const mode = detectCueMode(sample);
    const simplify = shouldSimplifyChinese(language, mode, sample);

    let cues = buildPhraseCues(words, mode);
    segs.forEach(s => segmentToCues(s, mode).forEach(c => cues.push(c)));
    cues.sort((a, b) => a.start - b.start);
    cues = mergeTinyCues(cues, mode);
    let halluDropped = 0;
    cues = cues.filter(c => { if (isKnownHallucinationText(c.text)) { halluDropped++; return false; } return true; });

    // Cues over (almost) pure silence are Whisper hallucinations (music / noise → "imp", "col", …).
    // Real but quiet lines must survive, so only cues that ALSO look like garbage are dropped: no
    // Han character at all, a repeat loop ("不不不不不不"), or a 1-2 character cue over true silence.
    let noSpeech = 0;
    const isLoop = (t) => /^(.{1,3})\1{3,}$/.test(t.replace(/\s+/g, ''));
    if (envelope && envelope.speechRatio(0, envelope.duration) >= 0.05) {
        cues = cues.filter(c => {
            const ratio = envelope.speechRatio(c.start, c.end);
            const flat = String(c.text || '');
            const noHan = mode === 'cjk' && !/[\u3400-\u9fff]/.test(flat);
            const tiny = lenOfText(flat, mode) <= 2;
            if ((ratio < 0.10 && (noHan || isLoop(flat))) || (ratio < 0.02 && tiny)) { noSpeech++; return false; }
            return true;
        });
    }
    cues = cues.filter(c => { if (mode === 'cjk' && isLoop(String(c.text || ''))) { noSpeech++; return false; } return true; });
    if (envelope && typeof envelope.silenceRatio === 'function') {
        const droppedTexts = [];
        const kept = cues.filter((c, i) => {
            if (envelope.silenceRatio(c.start, c.end) < 0.9) return true;
            // provider timestamps can sit a little off the voice: if speech is within 0.7 s of the cue, keep it
            if (envelope.speechRatio(Math.max(0, c.start - 0.7), c.end + 0.7) >= 0.15) return true;
            const prevGap = i > 0 ? c.start - cues[i - 1].end : Infinity;
            const nextGap = i + 1 < cues.length ? cues[i + 1].start - c.end : Infinity;
            if ((prevGap >= 4 && nextGap >= 4) || lenOfText(String(c.text || ''), mode) <= 6) { noSpeech++; droppedTexts.push(`${formatTime(c.start)} ${String(c.text || '').slice(0, 12)}`); return false; }
            return true;
        });
        cues = kept;
        if (onLog && droppedTexts.length) onLog(`ဖယ်လိုက်တဲ့ cue: ${droppedTexts.slice(0, 10).join(' | ')}${droppedTexts.length > 10 ? ' …' : ''}`, 'warn');
    }

    const subs = [];
    const cueDelay = getCueDelaySec(); // cues made from provider timestamps are moved later by this (see getCueDelaySec)
    const cueCap = envelope && envelope.duration > 0 ? envelope.duration : Infinity;
    cues.forEach(c => {
        const text = finalizeCueText(c.text, mode, simplify);
        if (!text || c.end <= c.start) return;
        const cs = Math.max(0, c.start + cueDelay), ce = Math.min(cueCap, c.end + cueDelay);
        if (ce <= cs) return;
        subs.push({ timeLine: `${formatSrtTimestamp(cs)} --> ${formatSrtTimestamp(ce)}`, textLines: [text] });
    });
    if (onLog) {
        onLog(`Phrase cue: word ${words.length} လုံး + segment ${segs.length} ခု → cue ${subs.length} ခု (${mode === 'cjk' ? 'CJK' : 'Latin'} mode${simplify ? ', Simplified ပြောင်းပြီး' : ''})`, 'ok');
        if (noSpeech > 0) onLog(`အသံမရှိတဲ့ နေရာက cue ${noSpeech} ခု (hallucination) ကို ဖယ်လိုက်သည်`, 'warn');
        if (halluDropped > 0) onLog(`AI က ဖန်တီးတတ်တဲ့ အမှားစာ (字幕志愿者 စသည်) cue ${halluDropped} ခု ဖယ်လိုက်သည်`, 'warn');
    }
    return subs;
}
// ---- B16 END ----

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

// Small exponential backoff before a retry after a failed attempt (HTTP error or timeout).
// Previously every retry loop in the app re-fired immediately after rotating key/model,
// which risked bursting straight into another rate limit on the next key too. Capped low
// (≤2s) so it doesn't meaningfully slow down normal multi-key rotation.
function retryBackoffMs(attempt) {
    return Math.min(300 * Math.pow(1.7, attempt), 2000);
}

// =============================================================
// Groq (Whisper) transcription call
// =============================================================
async function callGroqTranscribe(key, file, language, timeoutSec) {
    // B16: word-level timestamps (needed for phrase cues). If a model rejects the 'word'
    // granularity, the request is repeated once with segments only.
    const buildForm = (withWords) => {
        const f = new FormData();
        f.append('file', file, file.name);
        f.append('model', getGroqModel());
        f.append('response_format', 'verbose_json');
        f.append('timestamp_granularities[]', 'segment');
        if (withWords) f.append('timestamp_granularities[]', 'word');
        if (language && language !== 'auto') f.append('language', language);
        return f;
    };

    const controller = new AbortController();
    activeTranscribeAbortControllers.push(controller);
    const timer = setTimeout(() => controller.abort(), Math.max(timeoutSec, 10) * 1000);

    try {
        const groqUrl = 'https://api.groq.com/openai/v1/audio/transcriptions';
        let response = await fetch(groqUrl, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${key}` },
            body: buildForm(true),
            signal: controller.signal
        });
        if (response.status === 400) {
            const firstErr = await response.text().catch(() => '');
            if (!/timestamp|granularit|word/i.test(firstErr)) throw new Error(`Groq HTTP 400${firstErr ? ' — ' + firstErr.slice(0, 140) : ''}`);
            response = await fetch(groqUrl, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${key}` },
                body: buildForm(false),
                signal: controller.signal
            });
        }

        if (!response.ok) {
            const errBody = await response.text().catch(() => '');
            throw new Error(`Groq HTTP ${response.status}${errBody ? ' — ' + errBody.slice(0, 140) : ''}`);
        }

        const data = await response.json();
        const segments = (data.segments || []).map(s => ({
            start: s.start, end: s.end, text: (s.text || '').trim()
        }));
        return {
            fullText: (data.text || segments.map(s => s.text).join(' ')).trim(),
            segments,
            words: normalizeWordList(data.words, x => x),
            srtDirect: null,
            raw: data
        };
    } catch (e) {
        if (e.name === 'AbortError') throw new Error(transcribeAborted ? 'Stopped by user' : `Timeout (${timeoutSec}s)`);
        throw e;
    } finally {
        clearTimeout(timer);
        activeTranscribeAbortControllers = activeTranscribeAbortControllers.filter(c => c !== controller);
    }
}

// =============================================================
// Gladia transcription call — upload → create job → poll for result
// =============================================================
async function callGladiaTranscribe(key, file, language, timeoutSec, onLog) {
    const controller = new AbortController();
    activeTranscribeAbortControllers.push(controller);
    const hardTimer = setTimeout(() => controller.abort(), Math.max(timeoutSec, 30) * 1000);

    try {
        // Step 1 — upload the raw file, get back an audio_url
        const uploadForm = new FormData();
        uploadForm.append('audio', file, file.name);
        const uploadRes = await fetch('https://api.gladia.io/v2/upload', {
            method: 'POST',
            headers: { 'x-gladia-key': key },
            body: uploadForm,
            signal: controller.signal
        });
        if (!uploadRes.ok) throw new Error(`Gladia upload HTTP ${uploadRes.status}`);
        const uploadData = await uploadRes.json();

        // Step 2 — create the transcription job (ask for ready-made SRT subtitles)
        const jobBody = {
            audio_url: uploadData.audio_url,
            subtitles: true,
            subtitles_config: { formats: ['srt'] }
        };
        if (language && language !== 'auto') jobBody.language = language;
        else jobBody.detect_language = true;

        const jobRes = await fetch('https://api.gladia.io/v2/transcription', {
            method: 'POST',
            headers: { 'x-gladia-key': key, 'Content-Type': 'application/json' },
            body: JSON.stringify(jobBody),
            signal: controller.signal
        });
        if (!jobRes.ok) throw new Error(`Gladia job HTTP ${jobRes.status}`);
        const jobData = await jobRes.json();
        const resultUrl = jobData.result_url || `https://api.gladia.io/v2/transcription/${jobData.id}`;

        // Step 3 — poll until done
        const maxPolls = Math.max(Math.floor(timeoutSec / 3), 8);
        for (let i = 0; i < maxPolls; i++) {
            await sleep(3000);
            const pollRes = await fetch(resultUrl, { headers: { 'x-gladia-key': key }, signal: controller.signal });
            if (!pollRes.ok) throw new Error(`Gladia poll HTTP ${pollRes.status}`);
            const pollData = await pollRes.json();

            if (pollData.status === 'done') {
                const t = pollData.result?.transcription || {};
                const utterances = (t.utterances || []).map(u => ({
                    start: u.start, end: u.end, text: (u.text || '').trim()
                }));
                const srtEntry = (t.subtitles || []).find(s => s.format === 'srt');
                const gladiaWords = [];
                (t.utterances || []).forEach(u => (u.words || []).forEach(w => gladiaWords.push(w)));
                return {
                    fullText: (t.full_transcript || utterances.map(u => u.text).join(' ')).trim(),
                    segments: utterances,
                    words: normalizeWordList(gladiaWords, x => x),
                    srtDirect: srtEntry ? srtEntry.subtitles : null,
                    raw: pollData
                };
            }
            if (pollData.status === 'error') {
                throw new Error(`Gladia error (${pollData.error_code || 'unknown'})`);
            }
            if (onLog) onLog(`[GLADIA] status: ${pollData.status}...`);
        }
        throw new Error('Gladia timeout — ရလဒ်စောင့်ချိန် ကျော်လွန်သွားပါသည်');
    } catch (e) {
        if (e.name === 'AbortError') throw new Error(transcribeAborted ? 'Stopped by user' : `Timeout (${timeoutSec}s)`);
        throw e;
    } finally {
        clearTimeout(hardTimer);
        activeTranscribeAbortControllers = activeTranscribeAbortControllers.filter(c => c !== controller);
    }
}

// =============================================================
// AssemblyAI transcription call — upload → create transcript → poll → sentences
// =============================================================
async function callAssemblyAiTranscribe(key, file, language, timeoutSec, onLog) {
    const controller = new AbortController();
    activeTranscribeAbortControllers.push(controller);
    const hardTimer = setTimeout(() => controller.abort(), Math.max(timeoutSec, 30) * 1000);

    try {
        // Step 1 — upload the raw audio/video bytes, get back a temporary upload_url
        const uploadRes = await fetch('https://api.assemblyai.com/v2/upload', {
            method: 'POST',
            headers: { 'Authorization': key },
            body: file,
            signal: controller.signal
        });
        if (!uploadRes.ok) throw new Error(`AssemblyAI upload HTTP ${uploadRes.status}`);
        const uploadData = await uploadRes.json();

        // Step 2 — create the transcript job
        const jobBody = { audio_url: uploadData.upload_url, punctuate: true, format_text: true };
        if (language && language !== 'auto') jobBody.language_code = language;
        else jobBody.language_detection = true;

        const jobRes = await fetch('https://api.assemblyai.com/v2/transcript', {
            method: 'POST',
            headers: { 'Authorization': key, 'Content-Type': 'application/json' },
            body: JSON.stringify(jobBody),
            signal: controller.signal
        });
        if (!jobRes.ok) throw new Error(`AssemblyAI job HTTP ${jobRes.status}`);
        const jobData = await jobRes.json();
        const transcriptId = jobData.id;

        // Step 3 — poll until done
        const maxPolls = Math.max(Math.floor(timeoutSec / 3), 8);
        for (let i = 0; i < maxPolls; i++) {
            await sleep(3000);
            const pollRes = await fetch(`https://api.assemblyai.com/v2/transcript/${transcriptId}`, {
                headers: { 'Authorization': key },
                signal: controller.signal
            });
            if (!pollRes.ok) throw new Error(`AssemblyAI poll HTTP ${pollRes.status}`);
            const pollData = await pollRes.json();

            if (pollData.status === 'completed') {
                // Best-effort sentence-level timestamps for SRT — falls back to plain text if unavailable
                let segments = [];
                try {
                    const sentRes = await fetch(`https://api.assemblyai.com/v2/transcript/${transcriptId}/sentences`, {
                        headers: { 'Authorization': key },
                        signal: controller.signal
                    });
                    if (sentRes.ok) {
                        const sentData = await sentRes.json();
                        segments = (sentData.sentences || []).map(s => ({
                            start: s.start / 1000, end: s.end / 1000, text: (s.text || '').trim()
                        }));
                    }
                } catch (e) { /* sentence breakdown is optional */ }
                return {
                    fullText: (pollData.text || '').trim(),
                    segments,
                    words: normalizeWordList(pollData.words, ms => ms / 1000),
                    srtDirect: null,
                    raw: pollData
                };
            }
            if (pollData.status === 'error') {
                throw new Error(`AssemblyAI error: ${pollData.error || 'unknown'}`);
            }
            if (onLog) onLog(`[ASSEMBLYAI] status: ${pollData.status}...`);
        }
        throw new Error('AssemblyAI timeout — ရလဒ်စောင့်ချိန် ကျော်လွန်သွားပါသည်');
    } catch (e) {
        if (e.name === 'AbortError') throw new Error(transcribeAborted ? 'Stopped by user' : `Timeout (${timeoutSec}s)`);
        throw e;
    } finally {
        clearTimeout(hardTimer);
        activeTranscribeAbortControllers = activeTranscribeAbortControllers.filter(c => c !== controller);
    }
}

// =============================================================
// Combined retry/rotate driver across the Gladia+Groq+AssemblyAI pool
// =============================================================
// Single dispatch point for "call whichever provider this credential belongs to" — shared
// by both the whole-file path (transcribeMediaWithRotation, still used by AI Recap Studio)
// and the chunked/parallel path below (transcribeChunkWithRotation), so both stay in sync.
async function callProviderTranscribe(cred, file, language, timeoutSec, onLog) {
    return cred.provider === 'groq'
        ? await callGroqTranscribe(cred.key, file, language, timeoutSec)
        : cred.provider === 'assemblyai'
        ? await callAssemblyAiTranscribe(cred.key, file, language, timeoutSec, onLog)
        : await callGladiaTranscribe(cred.key, file, language, timeoutSec, onLog);
}

async function transcribeMediaWithRotation(file, language, maxRetries, timeoutSec, onLog) {
    const pool = getTranscribeCredentialPool();
    if (pool.length === 0) throw new Error('Gladia/Groq/AssemblyAI API key မရှိပါ။');

    const totalAttempts = Math.min(pool.length * Math.max(maxRetries, 1), 15);
    let cred = nextTranscribeCredential();
    let lastErr;

    for (let attempt = 0; attempt < totalAttempts; attempt++) {
        if (transcribeAborted) throw new Error('Stopped by user');
        onLog(`[${cred.provider.toUpperCase()}] attempt ${attempt + 1}/${totalAttempts} စတင်နေသည်...`);
        try {
            const result = await callProviderTranscribe(cred, file, language, timeoutSec, onLog);
            return { ...result, provider: cred.provider };
        } catch (e) {
            lastErr = e;
            onLog(`[${cred.provider.toUpperCase()}] error: ${e.message} — rotating...`, 'err');
            if (transcribeAborted) throw new Error('Stopped by user');
            cred = advanceTranscribeCredential();
            if (!cred) break;
            await sleep(retryBackoffMs(attempt));
        }
    }
    throw lastErr || new Error('Gladia/Groq/AssemblyAI providers အားလုံး failed ဖြစ်သွားပါသည်');
}

// Same rotation logic as above, but scoped to ONE time-chunk — used by the chunked/parallel
// TRANSCRIBE flow (transcribeMediaWithWorkers) so Chunk Size / Workers now drive Gladia/Groq/
// AssemblyAI too, not just AI TRANSCRIBE (GEMINI). Shares the same round-robin pointer as the
// whole-file path, so a key/provider that fails on one chunk is rotated past on the next too.
async function transcribeChunkWithRotation(chunkFile, language, maxRetries, timeoutSec, onLog) {
    const pool = getTranscribeCredentialPool();
    if (pool.length === 0) throw new Error('Gladia/Groq/AssemblyAI API key မရှိပါ။');
    const order = getProviderOrder();
    if (order !== 'auto' && pool.some(c => c.provider === order)) {
        return transcribeChunkOrdered(chunkFile, language, maxRetries, timeoutSec, onLog, pool, order);
    }

    const totalAttempts = Math.min(pool.length * Math.max(maxRetries, 1), 15);
    let cred = nextTranscribeCredential();
    let lastErr;

    for (let attempt = 0; attempt < totalAttempts; attempt++) {
        if (transcribeAborted) throw new Error('Stopped by user');
        onLog(`[${cred.provider.toUpperCase()}] chunk attempt ${attempt + 1}/${totalAttempts}...`);
        try {
            const result = await callProviderTranscribe(cred, chunkFile, language, timeoutSec, onLog);
            return { ...result, provider: cred.provider };
        } catch (e) {
            lastErr = e;
            onLog(`[${cred.provider.toUpperCase()}] chunk error: ${e.message} — rotating...`, 'err');
            if (transcribeAborted) throw new Error('Stopped by user');
            cred = advanceTranscribeCredential();
            if (!cred) break;
            await sleep(retryBackoffMs(attempt));
        }
    }
    throw lastErr || new Error('Gladia/Groq/AssemblyAI providers အားလုံး failed ဖြစ်သွားပါသည် (chunk)');
}

// Converts one chunk's transcription result (Gladia's ready-made srtDirect, or the
// segments[] array Groq/AssemblyAI return) into a subs array with timestamps shifted onto
// the FULL media timeline by that chunk's start offset — mirrors offsetSrtTimestamps() in
// the Gemini chunked path further down, so both merge the same way.
function offsetProviderChunkResult(result, offsetSec, onLog) {
    if (result.srtDirect) return offsetSrtTimestamps(result.srtDirect, offsetSec, onLog);
    return (result.segments || [])
        .filter(seg => (seg.text || '').trim())
        .map(seg => ({
            timeLine: `${formatSrtTimestamp((seg.start || 0) + offsetSec)} --> ${formatSrtTimestamp((seg.end || 0) + offsetSec)}`,
            textLines: [seg.text.trim()]
        }));
}

// ---- Worker-pool driven multi-chunk transcription across Gladia/Groq/AssemblyAI ----
// Same Web Audio decode/slice/resample pipeline and same worker-pool pattern as
// geminiTranscribeWithWorkers below — the only difference is each chunk is sent through
// transcribeChunkWithRotation (Gladia/Groq/AssemblyAI pool) instead of straight to Gemini.
async function transcribeMediaWithWorkers(audioBuffer, chunkSizeSec, workerCount, language, maxRetries, timeoutSec, onLog, useWaveformSync = true) {
    let env = null;
    try { env = computeSpeechEnvelope(audioBuffer, null); } catch (e) { env = null; }
    const timeChunks = buildSmartTimeChunks(audioBuffer, chunkSizeSec, onLog, env);
    const results = new Array(timeChunks.length);
    const providerCounts = {};
    const failedChunks = [];   // 1-based numbers of chunks that never succeeded (shown by CHECK COMPLETE)

    renderTranscribeWorkerGrid(Math.max(1, Math.min(workerCount, timeChunks.length || 1)));
    updateTranscribeChunkProgress(0, timeChunks.length);
    onLog(`Media ကို ${timeChunks.length} chunk (${chunkSizeSec}s စီ) အဖြစ် ခွဲပြီးပါပြီ — ${Math.min(workerCount, timeChunks.length)} worker ဖြင့် Gladia/Groq/AssemblyAI pool ကို တစ်ပြိုင်နက် စတင်နေသည်...`);

    let cursor = 0;
    let done = 0;
    let queue = timeChunks.map((_, i) => i);   // chunk indices still to do in this pass
    let chunkLanguage = language;              // pass 2 may lock this to the detected language
    let roundLimit = MAX_CHUNK_ROUNDS;

    async function workerLoop(workerId) {
        while (true) {
            if (transcribeAborted) return;
            const qi = cursor++;
            if (qi >= queue.length) return;
            const myIdx = queue[qi];
            const { start, end } = timeChunks[myIdx];
            if (timeChunks[myIdx].silent) {
                results[myIdx] = emptyUnits();
                onLog(`Chunk ${myIdx + 1}/${timeChunks.length} (${formatTime(start)}–${formatTime(end)}) စကားမပါ — ကျော်လိုက်သည် (quota သက်သာ)`, 'ok');
                done++;
                updateTranscribeChunkProgress(done, timeChunks.length);
                continue;
            }

            setTranscribeWorkerStatus(workerId, 'busy', myIdx + 1, timeChunks.length);
            onLog(`Worker ${workerId + 1} → chunk ${myIdx + 1}/${timeChunks.length} (${formatTime(start)}–${formatTime(end)}) စတင်နေသည်...`);

            // Never give up on a chunk — a transient error (HTTP 503, timeout, etc.) just
            // means this round failed; loop back and try the whole chunk again (re-slice,
            // re-encode, re-send, rotating across the whole Gladia/Groq/AssemblyAI pool again)
            // until it succeeds or the user hits Stop, instead of skipping it after maxRetries.
            let chunkRound = 0;
            let chunkFile;
            // B16: send a little extra audio on both sides so a word on the chunk border is heard whole;
            // only words whose centre lies inside [start,end) are kept (see providerResultToUnits).
            const padStart = Math.max(0, start - CHUNK_PAD_SEC);
            const padEnd = Math.min(audioBuffer.duration, end + CHUNK_PAD_SEC);
            const core = { start: myIdx === 0 ? -Infinity : start, end: myIdx === timeChunks.length - 1 ? Infinity : end };
            try {
                const sliceBuf = sliceAudioBuffer(audioBuffer, padStart, padEnd);
                const resampled = await resampleTo16kMono(sliceBuf);
                try { boostSpeechForTranscribe(resampled.getChannelData(0), 6); } catch (e) { /* send the chunk untouched */ }
                chunkFile = new File([audioBufferToWavBlob(resampled)], `chunk_${myIdx + 1}.wav`, { type: 'audio/wav' });
            } catch (e) {
                onLog(`Chunk ${myIdx + 1} audio encode မအောင်မြင်ပါ: ${e.message}`, 'err');
                chunkRound = roundLimit;
            }
            while (chunkRound < roundLimit) {
                if (transcribeAborted) return;
                try {
                    if (transcribeAborted) return;
                    const result = await transcribeChunkWithRotation(chunkFile, chunkLanguage, maxRetries, timeoutSec, onLog);
                    results[myIdx] = providerResultToUnits(result, padStart, core);
                    providerCounts[result.provider] = (providerCounts[result.provider] || 0) + 1;
                    setTranscribeWorkerStatus(workerId, 'done', myIdx + 1, timeChunks.length);
                    onLog(`Chunk ${myIdx + 1}/${timeChunks.length} ပြီးပါပြီ ✓ (${result.provider.toUpperCase()}, ${results[myIdx].words.length ? 'word ' + results[myIdx].words.length : 'segment ' + results[myIdx].segs.length} ခု)`, 'ok');
                    break;
                } catch (e) {
                    if (transcribeAborted) return;
                    chunkRound++;
                    setTranscribeWorkerStatus(workerId, 'error', myIdx + 1, timeChunks.length);
                    onLog(`Chunk ${myIdx + 1} error: ${e.message} — ပြန်ကြိုးစားနေသည် (round ${chunkRound}/${roundLimit})...`, 'err');
                    await sleep(retryBackoffMs(chunkRound));
                }
            }
            if (!results[myIdx]) {
                failedChunks.push(myIdx + 1);
                results[myIdx] = emptyUnits();
                setTranscribeWorkerStatus(workerId, 'error', myIdx + 1, timeChunks.length);
                onLog(`Chunk ${myIdx + 1} (${formatTime(start)}–${formatTime(end)}) FAILED — ${MAX_CHUNK_ROUNDS} round ပြီးသည်အထိ မရပါ၊ SRT တွင် ဤအပိုင်း ကွက်လပ်ဖြစ်မည် (key/network စစ်ပြီး ထပ်လုပ်ပါ)`, 'err');
            }

            done++;
            updateTranscribeChunkProgress(done, timeChunks.length);
        }
    }

    const effectiveWorkers = Math.max(1, Math.min(workerCount, timeChunks.length || 1));
    const workerPool = [];
    for (let i = 0; i < effectiveWorkers; i++) workerPool.push(workerLoop(i));
    await Promise.all(workerPool);

    // Pass 2 (language lock). With Language = auto, Whisper decides the language PER CHUNK and a
    // quiet / music-heavy chunk can come out as English hallucination ("I love it") while the real
    // Chinese dialogue is lost. Once most chunks agree on a CJK language, chunks that came back in
    // another language (or empty despite speech) are re-run once with that language forced.
    if (language === 'auto' && !transcribeAborted) {
        const lockLang = detectDominantLanguageCode(results);
        if (lockLang) {
            const redo = [];
            timeChunks.forEach((c, i) => {
                if (c.silent) return;
                const hasSpeech = env ? env.speechRatio(c.start, c.end) >= 0.2 : true;
                if (chunkLooksOffLanguage(results[i], hasSpeech)) redo.push(i);
            });
            if (redo.length) {
                onLog(`Language lock: media အများစုက '${lockLang}' ဖြစ်နေပြီး chunk ${redo.length} ခုက ဘာသာစကားလွဲ/အလွတ် ထွက်နေသည် — '${lockLang}' ကို အတင်းသတ်မှတ်ပြီး ပြန် transcribe လုပ်မည် (chunk ${redo.map(i => i + 1).join(', ')})`, 'warn');
                queue = redo; cursor = 0; done = timeChunks.length - redo.length;
                chunkLanguage = lockLang; roundLimit = 2;
                updateTranscribeChunkProgress(done, timeChunks.length);
                const pool2 = [];
                for (let i = 0; i < Math.max(1, Math.min(workerCount, redo.length)); i++) pool2.push(workerLoop(i));
                await Promise.all(pool2);
                // still foreign-language output in a CJK media = hallucination; drop it rather than keep "I love it"
                redo.forEach(i => { if (chunkLooksOffLanguage(results[i], false)) results[i] = emptyUnits(); });
            }
        }
    }

    const mergedSubs = assemblePhraseSubs(results, language === 'auto' ? chunkLanguage : language, env, onLog);
    validateMergedSubs(mergedSubs, audioBuffer.duration, onLog);

    let finalSubs = mergedSubs;
    if (useWaveformSync && mergedSubs.length > 0) {
        onLog('Waveform sync: audio envelope ကို တွက်ချက်နေသည်...');
        const envelope = env || computeSpeechEnvelope(audioBuffer, onLog);
        finalSubs = refineCueTimingsWithEnvelope(mergedSubs, envelope, onLog);
    }

    return {
        srt: finalSubs.length ? rebuildSrt(finalSubs) : '',
        providerCounts,
        ctx: { env, timeChunks, failedChunks, chunkLanguage }
    };
}

// =============================================================
// Main transcribe handler
// =============================================================
const logTranscribe = makeLogger(transcribeLogBox);

async function handleTranscribeMedia() {
    if (!selectedMediaFile) {
        logTranscribe('ERROR: မီဒီယာဖိုင် ရွေးရန်လိုအပ်ပါသည်', 'err');
        return;
    }
    if (getTranscribeCredentialPool().length === 0) {
        logTranscribe('ERROR: Gladia/Groq/AssemblyAI API key မရှိပါ — Key Pool panel တွင် key ထည့်ပါ', 'err');
        return;
    }
    if (isTranscribing) return;
    isTranscribing = true;
    transcribeAborted = false;

    const language = transcribeLangSelect.value;
    const maxRetries = Math.max(parseInt(transcribeMaxRetriesInput.value, 10) || 2, 1);
    const timeoutSec = Math.max(parseInt(transcribeTimeoutSecInput.value, 10) || 120, 10);
    const chunkSizeSec = Math.max(parseInt(transcribeChunkSizeInput.value, 10) || 60, 15);
    const workerCount = Math.max(parseInt(transcribeWorkerCountInput.value, 10) || 3, 1);
    const useWaveformSync = transcribeWaveformSyncToggle ? transcribeWaveformSyncToggle.checked : true;

    transcribeBtn.disabled = true;
    transcribeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i><span>TRANSCRIBING...</span>';
    geminiTranscribeBtn.disabled = true;
    stopTranscribeBtn.disabled = false;
    transcribeDoneBadge.classList.add('hidden');
    transcribeProgressPanel.classList.remove('hidden');
    transcribeChunkProgressWrap.classList.add('hidden');
    transcribeWorkerGrid.innerHTML = '';
    transcribeLogBox.innerHTML = '';
    transcribeOutput.value = '';
    transcribeStatusBadge.textContent = 'RUNNING';

    logTranscribe(`ဖိုင် "${selectedMediaFile.name}" (${formatBytes(selectedMediaFile.size)}) ကို Chunk Size: ${chunkSizeSec}s / Workers: ${workerCount} ဖြင့် Gladia/Groq/AssemblyAI pool ကို transcribe စတင်နေသည်...`);

    try {
        logTranscribe('Audio track ကို browser ထဲမှာ decode လုပ်နေသည်...');
        const audioBuffer = await decodeMediaToAudioBuffer(selectedMediaFile, mediaDecodeLogger);
        logTranscribe(`Decode ပြီးပါပြီ — Duration: ${formatTime(audioBuffer.duration)}`, 'ok');

        const { srt, providerCounts, ctx: runCtx } = await transcribeMediaWithWorkers(audioBuffer, chunkSizeSec, workerCount, language, maxRetries, timeoutSec, (msg, lvl) => logTranscribe(msg, lvl), useWaveformSync);
        lastTranscribeCtx = runCtx ? Object.assign({}, runCtx, {
            fileName: selectedMediaFile.name, duration: audioBuffer.duration, chunkSizeSec, workerCount, maxRetries, timeoutSec, useWaveformSync, retriedEmpty: []
        }) : null;

        if (transcribeAborted) {
            logTranscribe('User မှ ရပ်တန့်လိုက်ပါသည်။', 'warn');
        }

        const subsForText = parseSrt(srt);
        const providerSummary = Object.entries(providerCounts).map(([p, c]) => `${p.toUpperCase()}:${c}`).join(' ') || 'N/A';
        currentTranscribeResult = {
            srt: srt || '(No timestamped segments returned — see TXT tab)',
            fullText: subsForText.map(s => s.textLines.join(' ')).join('\n'),
            jsonStr: JSON.stringify({ note: 'Generated via TRANSCRIBE — chunked across Gladia/Groq/AssemblyAI pool', chunkSizeSec, workerCount, waveformSync: useWaveformSync, providerCounts, cues: subsForText.length }, null, 2),
            provider: providerSummary,
            sourceFileName: selectedMediaFile.name
        };
        if (window.History2) History2.fromTranscribe(currentTranscribeResult);

        renderTranscribeOutput();
        transcribeOutputMeta.textContent = `Provider: ${providerSummary} (chunked) | Segments: ${subsForText.length} | Characters: ${currentTranscribeResult.fullText.length}`;
        transcribeDoneBadge.classList.remove('hidden');
        transcribeStatusBadge.textContent = 'DONE';
        logTranscribe(`Transcription ပြီးဆုံးပါပြီ ✓ (${providerSummary})`, 'ok');

        // B17: tell the user right away whether the output is complete.
        try {
            if (lastTranscribeCtx && lastTranscribeCtx.env && subsForText.length) {
                const comp = analyzeTranscribeCompleteness(subsForText, lastTranscribeCtx.env, []);
                renderCompletenessReport(comp, lastTranscribeCtx);
                if (comp.missing.length || comp.bad.length || lastTranscribeCtx.failedChunks.length) {
                    logTranscribe(`အပြည့်စုံမှု စစ်ချက်: အသံ ${comp.coveragePct.toFixed(1)}% ဖုံးထား — ပျောက်နေတဲ့ နေရာ ${comp.missing.length} ခု${comp.bad.length ? `၊ ဘာသာစကားလွဲ cue ${comp.bad.length} ခု` : ''} → RETRY MISSING နှိပ်ပါ`, 'warn');
                } else {
                    logTranscribe(`အပြည့်စုံမှု စစ်ချက်: ပြည့်စုံပါသည် ✓ (အသံ ${comp.coveragePct.toFixed(1)}% ဖုံးထား)`, 'ok');
                }
            }
        } catch (e) { console.warn('completeness check failed:', e); }

    } catch (err) {
        console.error('Transcription Error:', err);
        transcribeStatusBadge.textContent = 'FAILED';
        logTranscribe(`FAILED: ${err.message}`, 'err');
    } finally {
        isTranscribing = false;
        transcribeBtn.disabled = false;
        transcribeBtn.innerHTML = '<i class="fa-solid fa-microphone-lines text-yellow-300 text-base"></i><span>TRANSCRIBE</span>';
        geminiTranscribeBtn.disabled = false;
        stopTranscribeBtn.disabled = true;
    }
}

function handleStopTranscribe() {
    transcribeAborted = true;
    activeTranscribeAbortControllers.forEach(c => { try { c.abort(); } catch (e) {} });
    activeTranscribeAbortControllers = [];
    logTranscribe('ရပ်တန့်ရန် တောင်းဆိုလိုက်ပါသည်...', 'warn');
    stopTranscribeBtn.disabled = true;
}

clearTranscribeBtn.addEventListener('click', () => {
    selectedMediaFile = null;
    selectedMediaDurationSec = null;
    mediaFileInput.value = '';
    mediaFileMeta.textContent = 'ဖိုင်ရွေးရန် (.mp4 / .mp3 / .wav / .m4a) — ဒီနေရာသို့ drag & drop လည်းရပါသည်';
    mediaFileDropzone.classList.remove('border-emerald-500/50');
    currentTranscribeResult = null;
    transcribeOutput.value = '';
    transcribeOutputMeta.textContent = '';
    transcribeCheckResultsBox.classList.add('hidden');
    transcribeCheckResultsBox.innerHTML = '';
    transcribeDoneBadge.classList.add('hidden');
    transcribeLogBox.innerHTML = '';
    transcribeWorkerGrid.innerHTML = '';
    transcribeChunkProgressWrap.classList.add('hidden');
    transcribeProgressPanel.classList.add('hidden');
    transcribeStatusBadge.textContent = 'IDLE';
});

transcribeBtn.addEventListener('click', handleTranscribeMedia);
stopTranscribeBtn.addEventListener('click', handleStopTranscribe);

// =============================================================
// B17 — CHECK COMPLETE + RETRY MISSING (TRANSCRIBE output)
// =============================================================
// CHECK COMPLETE compares the SRT with the real audio: every stretch where the audio has speech but no
// cue covers it is listed as "missing". RETRY MISSING re-transcribes ONLY those stretches (plus any
// wrong-language / loop garbage cues), merges the new cues in and checks again — press it as often as
// needed. Stretches that were retried and still produced nothing (music / noise) are remembered and shown
// separately so they don't keep counting as missing.
let lastTranscribeCtx = null; // { fileName, duration, env, chunkLanguage, chunkSizeSec, workerCount, maxRetries, timeoutSec, useWaveformSync, failedChunks, retriedEmpty }
let isRetryingMissing = false;
const MISSING_MIN_SPEECH_SEC = 1.5; // a stretch needs at least this much speech to count as missing
const COVER_MARGIN_SEC = 0.25;      // slack around each cue when deciding what it covers

// ---- B17 PURE START ----
function isLoopText(t) {
    return /^(.{1,3})\1{3,}$/.test(String(t || '').replace(/\s+/g, ''));
}

function srtCueTimes(sub) {
    const p = String(sub.timeLine || '').split('-->').map(x => x.trim());
    const a = p.length === 2 ? parseSrtTimestampToMs(p[0]) : null;
    const b = p.length === 2 ? parseSrtTimestampToMs(p[1]) : null;
    return (a === null || b === null || b <= a) ? null : { start: a / 1000, end: b / 1000 };
}

// Cues sitting on true silence: ≥90 % of their time is at the noise floor AND the cue is short (≤6 characters) or
// stands alone (no other cue within 4 s). Longer cues inside a conversation are left alone — they may just be
// quiet speech over background sound. `cues`: [{idx,start,end,text}] sorted by start.
function findSilentCues(cues, env) {
    if (!env || typeof env.silenceRatio !== 'function') return [];
    const mode = detectCueMode(cues.map(c => c.text).join(''));
    return cues.filter((c, i) => {
        if (env.silenceRatio(c.start, c.end) < 0.9) return false;
        const prevGap = i > 0 ? c.start - cues[i - 1].end : Infinity;
        const nextGap = i + 1 < cues.length ? cues[i + 1].start - c.end : Infinity;
        return (prevGap >= 4 && nextGap >= 4) || lenOfText(c.text, mode) <= 6;
    });
}

// subs: parseSrt() output. env: computeSpeechEnvelope() result. retriedEmpty: [{start,end}] already retried.
function analyzeTranscribeCompleteness(subs, env, retriedEmpty) {
    const cues = [];
    subs.forEach((s, idx) => {
        const t = srtCueTimes(s);
        if (t) cues.push({ idx, start: t.start, end: t.end, text: s.textLines.join(' ') });
    });
    const mode = detectCueMode(cues.map(c => c.text).join(''));
    const isBad = (c) => isLoopText(c.text) || isKnownHallucinationText(c.text) || (mode === 'cjk' && !CJK_ANY_RE.test(c.text));
    const good = cues.filter(c => !isBad(c));
    const bad = cues.filter(isBad);
    const silent = findSilentCues(good.slice().sort((a, b) => a.start - b.start), env);

    const hop = env.hopSec, n = env.frameCount;
    const covered = new Uint8Array(n);
    good.forEach(c => {
        const f0 = Math.max(0, env.frameAtTime(c.start - COVER_MARGIN_SEC));
        const f1 = Math.min(n - 1, env.frameAtTime(c.end + COVER_MARGIN_SEC));
        for (let f = f0; f <= f1; f++) covered[f] = 1;
    });

    const MERGE_GAP = Math.round(1.0 / hop);
    let speechFrames = 0, uncoveredFrames = 0;
    const runs = [];
    let run = null;
    for (let f = 0; f < n; f++) {
        if (!env.isSpeechAtFrame(f)) continue;
        speechFrames++;
        if (covered[f]) continue;
        uncoveredFrames++;
        if (run && f - run.lastF <= MERGE_GAP) { run.f1 = f; run.lastF = f; run.frames++; }
        else { run = { f0: f, f1: f, lastF: f, frames: 1 }; runs.push(run); }
    }
    const ranges = runs
        .filter(r => r.frames * hop >= MISSING_MIN_SPEECH_SEC)
        .map(r => ({ start: r.f0 * hop, end: (r.f1 + 1) * hop, speechSec: r.frames * hop }));

    const tried = retriedEmpty || [];
    const wasTried = (r) => tried.some(t => Math.min(t.end, r.end) - Math.max(t.start, r.start) >= (r.end - r.start) * 0.5);
    return {
        cueCount: cues.length,
        mode,
        bad,
        silent,
        missing: ranges.filter(r => !wasTried(r)),
        triedEmpty: ranges.filter(wasTried),
        speechSec: speechFrames * hop,
        coveragePct: speechFrames ? (1 - uncoveredFrames / speechFrames) * 100 : 100
    };
}

// Missing ranges → API pieces: ranges closer than 3 s are joined, each is widened by 0.8 s, and anything
// longer than maxPiece is cut into maxPiece-long pieces.
function buildRetryPieces(missing, duration, maxPiece, pad) {
    const PAD = pad === undefined ? 0.8 : pad;
    const sorted = missing.map(r => ({ start: r.start, end: r.end })).sort((a, b) => a.start - b.start);
    const merged = [];
    sorted.forEach(r => {
        const last = merged[merged.length - 1];
        if (last && r.start - last.end < 3) last.end = Math.max(last.end, r.end);
        else merged.push({ start: r.start, end: r.end });
    });
    const pieces = [];
    merged.forEach(r => {
        const a = Math.max(0, r.start - PAD), b = Math.min(duration, r.end + PAD);
        for (let t = a; t < b - 0.05; t += maxPiece) pieces.push({ a: t, b: Math.min(b, t + maxPiece) });
    });
    return { merged, pieces };
}

// New cues that overlap an existing cue by more than 30 % of their own length are duplicates — drop them.
function dropOverlappingCues(freshSubs, existingSubs) {
    const ex = existingSubs.map(srtCueTimes).filter(Boolean);
    return freshSubs.filter(s => {
        const t = srtCueTimes(s);
        if (!t) return false;
        const dur = t.end - t.start;
        return !ex.some(e => Math.min(e.end, t.end) - Math.max(e.start, t.start) > dur * 0.3);
    });
}
// Quiet speech under music is often skipped by Whisper-style providers. Lifts the loud-speech level (90th
// percentile of 50 ms RMS) to about 0.12 with at most `maxGain`, soft-limiting peaks so nothing hard-clips.
// Works in place on 16 kHz mono samples and returns the gain that was applied (1 = untouched).
function normalizeSpeechForRetry(data, maxGain) {
    const WIN = 800; // 50 ms at 16 kHz
    const levels = [];
    for (let i = 0; i + WIN <= data.length; i += WIN) {
        let e = 0;
        for (let k = i; k < i + WIN; k++) e += data[k] * data[k];
        levels.push(Math.sqrt(e / WIN));
    }
    if (!levels.length) return 1;
    levels.sort((a, b) => a - b);
    const r90 = levels[Math.floor(levels.length * 0.9)];
    if (!(r90 > 1e-5)) return 1;
    const gain = Math.min(maxGain, 0.12 / r90);
    if (gain < 1.3) return 1;
    for (let i = 0; i < data.length; i++) {
        let y = data[i] * gain;
        const ay = Math.abs(y);
        if (ay > 0.7) y = Math.sign(y) * (0.7 + 0.3 * Math.tanh((ay - 0.7) / 0.3));
        data[i] = y;
    }
    return gain;
}
// First-pass speech clean-up (music / effects loud over dialogue make Whisper-style providers skip the speech).
// Cuts rumble below ~120 Hz and hiss above ~4.5 kHz (speech lives in between) and then lifts the speech level
// with normalizeSpeechForRetry. Works in place on 16 kHz mono samples. It cannot split speech from music, but it
// makes the voice stand out more. Switch off with localStorage 'neoyangon_transcribe_boost' = '0'.
function biquadInPlace(data, type, freq, q, sr) {
    const w0 = 2 * Math.PI * freq / sr, cosw = Math.cos(w0), alpha = Math.sin(w0) / (2 * q);
    let b0, b1, b2;
    if (type === 'hp') { b0 = (1 + cosw) / 2; b1 = -(1 + cosw); b2 = (1 + cosw) / 2; }
    else { b0 = (1 - cosw) / 2; b1 = 1 - cosw; b2 = (1 - cosw) / 2; }
    const a0 = 1 + alpha, a1 = -2 * cosw, a2 = 1 - alpha;
    const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < data.length; i++) {
        const x0 = data[i];
        const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
        x2 = x1; x1 = x0; y2 = y1; y1 = y0;
        data[i] = y0;
    }
}
function isSpeechBoostOn() { return safeLsGet('neoyangon_transcribe_boost') !== '0'; }
function boostSpeechForTranscribe(data, maxGain) {
    if (!isSpeechBoostOn()) return normalizeSpeechForRetry(data, maxGain);
    biquadInPlace(data, 'hp', 120, 0.707, 16000);
    biquadInPlace(data, 'lp', 4500, 0.707, 16000);
    return normalizeSpeechForRetry(data, maxGain);
}
// ---- B17 PURE END ----

function renderCompletenessReport(res, ctx) {
    const issues = [];
    if (ctx && ctx.failedChunks && ctx.failedChunks.length) {
        issues.push(`Chunk ${ctx.failedChunks.join(', ')} က provider error ကြောင့် မအောင်မြင်ခဲ့ပါ`);
    }
    if (res.bad.length) {
        const sample = res.bad.slice(0, 3).map(c => `"${c.text.slice(0, 20)}"`).join(' ');
        issues.push(`ဘာသာစကားလွဲ / loop cue ${res.bad.length} ခု ပါနေသည် (${sample}) — RETRY MISSING က ဖယ်ပြီး ပြန်ဖြည့်ပေးမည်`);
    }
    const SHOW_SILENT = 20;
    res.silent.slice(0, SHOW_SILENT).forEach(c => {
        issues.push(`#${c.idx + 1} ${formatTime(c.start)} "${c.text.length > 20 ? c.text.slice(0, 20) + '…' : c.text}" — အသံမရှိတဲ့နေရာမှာ cue ပါနေသည် (RETRY MISSING က ဖယ်ပေးမည်)`);
    });
    if (res.silent.length > SHOW_SILENT) issues.push(`... အသံမရှိတဲ့နေရာက cue နောက်ထပ် ${res.silent.length - SHOW_SILENT} ခု`);
    const SHOW = 40;
    res.missing.slice(0, SHOW).forEach(r => {
        issues.push(`${formatTime(r.start)} – ${formatTime(r.end)} (အသံ ${Math.max(1, Math.round(r.speechSec))}s) အသံရှိပြီး စာမပါ`);
    });
    if (res.missing.length > SHOW) issues.push(`... နောက်ထပ် ${res.missing.length - SHOW} နေရာ`);

    const title = `COMPLETE CHECK — cue ${res.cueCount} ခု | အသံ ${Math.round(res.speechSec)}s ထဲက ${res.coveragePct.toFixed(1)}% ကို စာနဲ့ ဖုံးထားသည်`;
    renderCheckResults(title, issues, 'ပြည့်စုံပါသည် — အသံရှိတဲ့ နေရာအားလုံး စာပါပြီ', transcribeCheckResultsBox);
    if (res.triedEmpty.length) {
        const line = document.createElement('div');
        line.className = 'log-entry-warn';
        line.textContent = `ပြန်ကြိုးစားပြီးသား စာမရတဲ့ နေရာ ${res.triedEmpty.length} ခု (BGM / အသံတိတ်ဖြစ်နိုင်): ` +
            res.triedEmpty.slice(0, 6).map(r => formatTime(r.start)).join(', ') + (res.triedEmpty.length > 6 ? ' ...' : '');
        transcribeCheckResultsBox.appendChild(line);
    }
}

// The speech envelope of the media. Reused from the last run when it is the same file, else the media is
// decoded again (16 kHz) and analysed.
async function ensureCheckEnvelope() {
    const sameFile = lastTranscribeCtx && lastTranscribeCtx.env && (!selectedMediaFile || lastTranscribeCtx.fileName === selectedMediaFile.name);
    if (sameFile) return lastTranscribeCtx.env;
    if (!selectedMediaFile) throw new Error('Media ဖိုင်ကို ရွေးထားရန် လိုပါသည် (အသံနဲ့ တိုက်စစ်ရမှာမို့)');
    showCheckNotice('Media ကို decode လုပ်ပြီး အသံ envelope တွက်နေသည်...', transcribeCheckResultsBox);
    const audioBuffer = await decodeMediaToAudioBuffer(selectedMediaFile, mediaDecodeLogger);
    const env = computeSpeechEnvelope(audioBuffer, null);
    const keep = (lastTranscribeCtx && lastTranscribeCtx.fileName === selectedMediaFile.name) ? lastTranscribeCtx : {};
    lastTranscribeCtx = Object.assign({ failedChunks: [], retriedEmpty: [] }, keep, { fileName: selectedMediaFile.name, duration: audioBuffer.duration, env });
    return env;
}

async function handleCheckCompleteness() {
    if (isTranscribing || isRetryingMissing) return;
    if (!currentTranscribeResult || !currentTranscribeResult.srt) {
        showCheckNotice('SRT output မရှိသေးပါ — အရင် TRANSCRIBE လုပ်ပါ', transcribeCheckResultsBox);
        return;
    }
    const subs = parseSrt(currentTranscribeResult.srt);
    if (subs.length === 0) { showCheckNotice('SRT ကို parse မရပါ', transcribeCheckResultsBox); return; }
    try {
        const env = await ensureCheckEnvelope();
        renderCompletenessReport(analyzeTranscribeCompleteness(subs, env, lastTranscribeCtx && lastTranscribeCtx.retriedEmpty), lastTranscribeCtx);
    } catch (e) {
        showCheckNotice(`Check မလုပ်နိုင်ပါ: ${e.message}`, transcribeCheckResultsBox);
    }
}

async function transcribeRangeToUnits(audioBuffer, a, b, lang, maxRetries, timeoutSec, onLog, maxGain) {
    const padStart = Math.max(0, a - CHUNK_PAD_SEC);
    const padEnd = Math.min(audioBuffer.duration, b + CHUNK_PAD_SEC);
    const sliceBuf = sliceAudioBuffer(audioBuffer, padStart, padEnd);
    const resampled = await resampleTo16kMono(sliceBuf);
    boostSpeechForTranscribe(resampled.getChannelData(0), maxGain || 12);
    const file = new File([audioBufferToWavBlob(resampled)], `retry_${Math.round(a)}.wav`, { type: 'audio/wav' });
    const result = await transcribeChunkWithRotation(file, lang, maxRetries, timeoutSec, onLog);
    return providerResultToUnits(result, padStart, { start: a, end: b });
}

async function handleRetryMissing() {
    if (isTranscribing || isRetryingMissing) return;
    if (!currentTranscribeResult || !currentTranscribeResult.srt) {
        showCheckNotice('SRT output မရှိသေးပါ — အရင် TRANSCRIBE လုပ်ပါ', transcribeCheckResultsBox);
        return;
    }
    if (!selectedMediaFile) {
        showCheckNotice('Media ဖိုင်ကို ပြန်ရွေးထားပါ — ပျောက်တဲ့ အပိုင်းကို အသံကနေ ပြန်ဖြတ်ယူရမှာမို့ လိုပါသည်', transcribeCheckResultsBox);
        return;
    }
    if (getTranscribeCredentialPool().length === 0) {
        showCheckNotice('Gladia/Groq/AssemblyAI API key မရှိပါ — Key Pool panel တွင် key ထည့်ပါ', transcribeCheckResultsBox);
        return;
    }

    isRetryingMissing = true;
    transcribeAborted = false;
    const prevStatus = transcribeStatusBadge.textContent;
    transcribeBtn.disabled = true;
    geminiTranscribeBtn.disabled = true;
    stopTranscribeBtn.disabled = false;
    transcribeProgressPanel.classList.remove('hidden');
    transcribeStatusBadge.textContent = 'RETRY';

    try {
        const env = await ensureCheckEnvelope();
        const ctx = lastTranscribeCtx;
        let subs = parseSrt(currentTranscribeResult.srt);
        let res = analyzeTranscribeCompleteness(subs, env, ctx.retriedEmpty);
        let removedCount = 0; // wrong-language / loop / silent-spot cues taken out before the retry

        if (res.bad.length || res.silent.length) {
            logTranscribe(`ဘာသာစကားလွဲ / loop cue ${res.bad.length} ခု၊ အသံမရှိတဲ့နေရာက cue ${res.silent.length} ခုကို ဖယ်ပြီး အဲဒီနေရာတွေကိုပါ ပြန်ကြိုးစားမည်`, 'warn');
            const badIdx = new Set(res.bad.concat(res.silent).map(c => c.idx));
            removedCount = badIdx.size;
            subs = subs.filter((_, i) => !badIdx.has(i));
            res = analyzeTranscribeCompleteness(subs, env, ctx.retriedEmpty);
        }
        // Ranges that stayed empty after an earlier retry get a DEEPER attempt on the next press (shorter pieces,
        // stronger volume lift) — up to 3 attempts per range, after that they are treated as music / silence.
        const attemptsOf = (r) => Math.max(0, ...(ctx.retriedEmpty || []).filter(t => Math.min(t.end, r.end) > Math.max(t.start, r.start)).map(t => t.attempts || 1));
        const stubborn = res.triedEmpty.filter(r => attemptsOf(r) < 3);
        const deep = res.missing.length === 0 && stubborn.length > 0;
        const targets = deep ? stubborn : res.missing;
        if (!targets.length) {
            logTranscribe('ပြန်လုပ်စရာ ပျောက်နေတဲ့ နေရာ မတွေ့တော့ပါ ✓', 'ok');
            if (res.triedEmpty.length) logTranscribe(`${res.triedEmpty.length} နေရာက ၃ ကြိမ်ထိ ပြန်ကြိုးစားပြီးသားမို့ စာမရတာ — BGM / အသံတိတ်ဖြစ်နိုင်သည်`, 'warn');
            if (removedCount) applyRetrySubs(subs, '(+ cleanup)', ctx);
            renderCompletenessReport(analyzeTranscribeCompleteness(subs, env, ctx.retriedEmpty), ctx);
            return;
        }

        const duration = ctx.duration || env.duration;
        const maxPiece = deep ? 8 : 20;
        const maxGain = deep ? 40 : 12;
        const { merged, pieces } = buildRetryPieces(targets, duration, maxPiece, deep ? 1.5 : 0.8);
        logTranscribe(`${deep ? 'ပြန်ကြိုးစားပြီး စာမရသေးတဲ့' : 'ပျောက်နေတဲ့'} နေရာ ${merged.length} ခု (အသံ ${Math.round(targets.reduce((n, r) => n + r.speechSec, 0))}s) ကို ${pieces.length} ပိုင်းခွဲပြီး ပြန် transcribe လုပ်မည်${deep ? ' (နက်နက်ရှိုင်းရှိုင်း — အပိုင်းတို၊ အသံချဲ့)' : ' (အသံနည်းနည်းချဲ့ပြီး)'}...`);

        let lang = (ctx.chunkLanguage && ctx.chunkLanguage !== 'auto') ? ctx.chunkLanguage : transcribeLangSelect.value;
        if (lang === 'auto') {
            const d = detectDominantLanguageCode([{ words: [], segs: [{ text: subs.map(s => s.textLines.join('')).join('') }] }]);
            if (d) lang = d;
        }
        if (lang !== 'auto') logTranscribe(`ဘာသာစကားကို '${lang}' အဖြစ် သတ်မှတ်ပြီး လုပ်မည်`);

        logTranscribe('Audio track ကို browser ထဲမှာ decode လုပ်နေသည်...');
        const audioBuffer = await decodeMediaToAudioBuffer(selectedMediaFile, mediaDecodeLogger);

        const maxRetries = Math.max(parseInt(transcribeMaxRetriesInput.value, 10) || 2, 1);
        const timeoutSec = Math.max(parseInt(transcribeTimeoutSecInput.value, 10) || 120, 10);
        const workerCount = Math.max(parseInt(transcribeWorkerCountInput.value, 10) || 3, 1);
        const results = new Array(pieces.length);
        renderTranscribeWorkerGrid(Math.max(1, Math.min(workerCount, pieces.length)));
        transcribeChunkProgressWrap.classList.remove('hidden');
        updateTranscribeChunkProgress(0, pieces.length);

        let cursor = 0, done = 0;
        const workerLoop = async (workerId) => {
            while (true) {
                if (transcribeAborted) return;
                const i = cursor++;
                if (i >= pieces.length) return;
                const p = pieces[i];
                setTranscribeWorkerStatus(workerId, 'busy', i + 1, pieces.length);
                let ok = false;
                for (let round = 0; round < 3 && !ok; round++) {
                    try {
                        results[i] = await transcribeRangeToUnits(audioBuffer, p.a, p.b, lang, maxRetries, timeoutSec, (m, l) => logTranscribe(m, l), maxGain);
                        ok = true;
                    } catch (e) {
                        if (transcribeAborted) return;
                        logTranscribe(`Retry ${formatTime(p.a)}–${formatTime(p.b)} error: ${e.message} (round ${round + 1}/3)`, 'err');
                        await sleep(retryBackoffMs(round + 1));
                    }
                }
                if (!ok) results[i] = emptyUnits();
                setTranscribeWorkerStatus(workerId, ok ? 'done' : 'error', i + 1, pieces.length);
                logTranscribe(`${formatTime(p.a)}–${formatTime(p.b)} ${ok ? 'ပြီးပါပြီ ✓' : 'မအောင်မြင်ပါ'}`, ok ? 'ok' : 'err');
                done++;
                updateTranscribeChunkProgress(done, pieces.length);
            }
        };
        const pool = [];
        for (let i = 0; i < Math.max(1, Math.min(workerCount, pieces.length)); i++) pool.push(workerLoop(i));
        await Promise.all(pool);
        if (transcribeAborted) { logTranscribe('User မှ ရပ်တန့်လိုက်ပါသည်။', 'warn'); return; }

        const newSubs = dropOverlappingCues(assemblePhraseSubs(results, lang, env, (m, l) => logTranscribe(m, l)), subs);
        const stillEmpty = merged.filter(r => !newSubs.some(ns => { const t = srtCueTimes(ns); return t && Math.min(t.end, r.end + 1) - Math.max(t.start, r.start - 1) > 0; }));
        const prevTried = ctx.retriedEmpty || [];
        const attemptsBefore = (r) => Math.max(0, ...prevTried.filter(t => Math.min(t.end, r.end) > Math.max(t.start, r.start)).map(t => t.attempts || 1));
        ctx.retriedEmpty = prevTried.filter(t => !merged.some(r => Math.min(t.end, r.end) > Math.max(t.start, r.start)))
            .concat(stillEmpty.map(r => ({ start: r.start, end: r.end, attempts: attemptsBefore(r) + 1 })));
        logTranscribe(`ထပ်ရလာတဲ့ cue ${newSubs.length} ခု ဖြည့်ပြီး၊ စာမရတဲ့ နေရာ ${stillEmpty.length} ခု`, newSubs.length ? 'ok' : 'warn');

        const finalSubs = subs.concat(newSubs);
        validateMergedSubs(finalSubs, duration, (m, l) => logTranscribe(m, l));
        const syncOn = transcribeWaveformSyncToggle ? transcribeWaveformSyncToggle.checked : true;
        const out = (syncOn && finalSubs.length) ? refineCueTimingsWithEnvelope(finalSubs, env, (m, l) => logTranscribe(m, l)) : finalSubs;
        applyRetrySubs(out, '(+ missing retry)', ctx);
        renderCompletenessReport(analyzeTranscribeCompleteness(out, env, ctx.retriedEmpty), ctx);
    } catch (e) {
        console.error('Retry missing error:', e);
        logTranscribe(`RETRY FAILED: ${e.message}`, 'err');
    } finally {
        isRetryingMissing = false;
        transcribeBtn.disabled = false;
        geminiTranscribeBtn.disabled = false;
        stopTranscribeBtn.disabled = true;
        transcribeStatusBadge.textContent = (prevStatus && prevStatus !== 'RETRY') ? prevStatus : 'DONE';
    }
}

// Writes a merged / cleaned sub list back into the transcribe result and refreshes the output box.
function applyRetrySubs(subs, noteSuffix, ctx) {
    currentTranscribeResult.srt = rebuildSrt(subs);
    currentTranscribeResult.fullText = subs.map(s => s.textLines.join(' ')).join('\n');
    try {
        const j = JSON.parse(currentTranscribeResult.jsonStr);
        j.cues = subs.length;
        j.note = String(j.note || '').replace(/ \(\+ (?:missing retry|cleanup)\)$/, '') + ' ' + noteSuffix;
        currentTranscribeResult.jsonStr = JSON.stringify(j, null, 2);
    } catch (e) { /* jsonStr wasn't JSON — leave it */ }
    renderTranscribeOutput();
    transcribeOutputMeta.textContent = `Provider: ${currentTranscribeResult.provider || 'N/A'} (chunked + retry) | Segments: ${subs.length} | Characters: ${currentTranscribeResult.fullText.length}`;
}

(function installCompletenessButtons() {
    try {
        const base = checkTranscribeTimestampsBtn;
        const mk = (id, html, title) => {
            const b = document.createElement('button');
            b.id = id; b.type = 'button'; b.className = base.className; b.innerHTML = html; b.title = title;
            return b;
        };
        const checkBtn = mk('checkTranscribeCompleteBtn', '<i class="fa-solid fa-list-check mr-1"></i> CHECK COMPLETE', 'အသံနဲ့ တိုက်စစ်ပြီး စာမပါတဲ့ နေရာတွေ ရှိမရှိ စစ်ဆေးမည်');
        const retryBtn = mk('retryTranscribeMissingBtn', '<i class="fa-solid fa-rotate-right mr-1"></i> RETRY MISSING', 'ပျောက်နေတဲ့ နေရာတွေကိုပဲ ပြန် transcribe လုပ်ပြီး ဖြည့်မည် (အကြိမ်ကြိမ် နှိပ်လို့ရသည်)');
        base.insertAdjacentElement('afterend', retryBtn);
        base.insertAdjacentElement('afterend', checkBtn);
        checkBtn.addEventListener('click', handleCheckCompleteness);
        retryBtn.addEventListener('click', handleRetryMissing);
        clearTranscribeBtn.addEventListener('click', () => { lastTranscribeCtx = null; });
    } catch (e) {
        console.warn('CHECK COMPLETE / RETRY MISSING buttons could not be installed:', e);
    }
})();

// =============================================================
// Output format switcher (SRT / TXT / JSON) + Copy / Download
// =============================================================
function setActiveFormatBtn(fmt) {
    [outFormatSrtBtn, outFormatTxtBtn, outFormatJsonBtn].forEach(btn => {
        btn.className = "px-2 py-1 rounded bg-black/60 text-cyan-400 border border-cyan-500/30";
    });
    const activeBtn = fmt === 'srt' ? outFormatSrtBtn : fmt === 'txt' ? outFormatTxtBtn : outFormatJsonBtn;
    activeBtn.className = "px-2 py-1 rounded bg-cyan-500 text-black font-bold";
}

function renderTranscribeOutput() {
    if (!currentTranscribeResult) { transcribeOutput.value = ''; return; }
    if (activeOutputFormat === 'srt') transcribeOutput.value = currentTranscribeResult.srt;
    else if (activeOutputFormat === 'txt') transcribeOutput.value = currentTranscribeResult.fullText;
    else transcribeOutput.value = currentTranscribeResult.jsonStr;
}

outFormatSrtBtn.addEventListener('click', () => { activeOutputFormat = 'srt'; setActiveFormatBtn('srt'); renderTranscribeOutput(); });
outFormatTxtBtn.addEventListener('click', () => { activeOutputFormat = 'txt'; setActiveFormatBtn('txt'); renderTranscribeOutput(); });
outFormatJsonBtn.addEventListener('click', () => { activeOutputFormat = 'json'; setActiveFormatBtn('json'); renderTranscribeOutput(); });

copyTranscribeBtn.addEventListener('click', async () => {
    if (!transcribeOutput.value) return;
    try {
        await navigator.clipboard.writeText(transcribeOutput.value);
        const original = copyTranscribeBtn.innerHTML;
        copyTranscribeBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Copied';
        setTimeout(() => { copyTranscribeBtn.innerHTML = original; }, 1800);
    } catch (e) {
        transcribeOutput.select();
        document.execCommand('copy');
    }
});

downloadTranscribeBtn.addEventListener('click', () => {
    if (!transcribeOutput.value) return;
    const baseName = (currentTranscribeResult && currentTranscribeResult.sourceFileName)
        ? currentTranscribeResult.sourceFileName.replace(/\.[^./]+$/, '')
        : `transcript_${Date.now()}`;
    const ext = activeOutputFormat;
    const mime = ext === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
    const filename = ext === 'srt' ? `${baseName}.srt` : ext === 'txt' ? `${baseName}_transcript.txt` : `${baseName}_result.json`;

    const blob = new Blob([transcribeOutput.value], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

// =============================================================
// Send transcribed SRT straight to the Translator tab
// =============================================================
sendTranscribeToTranslatorBtn.addEventListener('click', () => {
    if (!currentTranscribeResult || !currentTranscribeResult.srt) {
        logTranscribe('ပထမဆုံး transcribe ပြီးမှ Translator ကို ပို့နိုင်ပါမည်', 'warn');
        return;
    }
    srtInput.value = currentTranscribeResult.srt;
    lastSrtSourceFileName = currentTranscribeResult.sourceFileName
        ? currentTranscribeResult.sourceFileName.replace(/\.[^./]+$/, '')
        : null;
    updateSrtInputMeta();
    switchToolView('translator');
    transProgressPanel.classList.remove('hidden');
    logTrans('TRANSCRIBE tab မှ SRT လက်ခံရရှိပါပြီ ✓', 'ok');
});

// =============================================================
// AI TIMESTAMP FIX — Gemini multimodal re-timing pass
// Sends the original media file (audio or video, inline) + the current SRT
// to Gemini so it can listen/watch the actual media and correct drift —
// text content is left untouched, only start/end timing is refined.
// Reuses the same Gemini API keys as the TTS tab's Key & Model panel,
// with its own small model list + rotation pointer.
// =============================================================
const LS_TIMEFIX_MODELS = 'neoyangon_timefix_models';
const LS_TIMEFIX_MODEL_IDX = 'neoyangon_timefix_model_idx';
// Current, generally-available Gemini text model IDs as of this writing — same caveat as
// the other default lists: edit these from the UI (Transcription Key Pool panel) instead of
// depending on this default staying accurate as Google ships new model generations.
const DEFAULT_TIMEFIX_MODELS = [
    "gemini-3.6-flash",
    "gemini-3.5-flash"
];
function getTimefixModels() {
    const stored = safeLsGet(LS_TIMEFIX_MODELS);
    if (stored === null) return DEFAULT_TIMEFIX_MODELS.slice();
    const list = parseListInput(stored);
    return list.length ? list : DEFAULT_TIMEFIX_MODELS.slice();
}
function loadTimefixModelsIntoInput() {
    const stored = safeLsGet(LS_TIMEFIX_MODELS);
    timefixModelsInput.value = stored ? parseListInput(stored).join('\n') : DEFAULT_TIMEFIX_MODELS.join('\n');
}
saveTimefixModelsBtn.addEventListener('click', () => {
    safeLsSet(LS_TIMEFIX_MODELS, timefixModelsInput.value.trim());
    setIndex(LS_TIMEFIX_MODEL_IDX, 0, getTimefixModels().length);
    timefixSaveStatusMsg.textContent = 'သိမ်းပြီးပါပြီ ✓';
    setTimeout(() => { timefixSaveStatusMsg.textContent = ''; }, 2500);
});

const timefixCredentialPicker = makeGeminiCredentialPicker(
    LS_TIMEFIX_MODEL_IDX, getTimefixModels,
    'API key မထည့်ရသေးပါ — "Text to Speech" tab ထဲက Key & Model Rotation panel တွင် Gemini API key အနည်းဆုံးတစ်ခု ထည့်ပါ။'
);
function nextTimefixCredential() { return timefixCredentialPicker.next(); }
function advanceTimefixCredential() { return timefixCredentialPicker.advance(); }

const TIMESTAMP_FIX_SYSTEM_PROMPT =
`သင်သည် ပရော်ဖက်ရှင်နယ် SRT subtitle AI ဖြစ်သည် — အသံနှင့်ရုပ်ပုံ ဘာသာပြန်ဆိုခြင်းနှင့် စာတန်းထိုးအချိန်ညှိခြင်းဆိုင်ရာ ကျွမ်းကျင်ပညာရှင်။

ရည်ရွယ်ချက်: ပေးပို့လာသော ဗီဒီယို သို့မဟုတ် အော်ဒီယိုဖိုင်ကို အခြေခံ၍ အလွန်တိကျသည့် SRT timestamp များကို ထုတ်ပေးရန်ဖြစ်ပြီး၊ စာသားများသည် ပြောဆိုသည့်စကားလုံးများနှင့် ရုပ်ပြင်လှုပ်ရှားမှုများအပေါ် အချိန်ကိုက် တိတိကျကျဖြစ်စေရန် ဆောင်ရွက်ပေးပါမည်။

လုပ်ငန်းဆိုင်ရာ လိုအပ်ချက်များ:
၁။ အသံနှင့်ရုပ်ပုံ အချိန်ညှိခြင်း —
• စကားပြောဆိုမှု၏ အစနှင့် အဆုံး အချိန်အတိအကျကို သိရှိနိုင်ရန် အသံ/ဗီဒီယိုလှိုင်းများကို ခွဲခြမ်းစိတ်ဖြာပါ။
• SRT timestamp များသည် နှုတ်ခမ်းလှုပ်ရှားမှု (ဗီဒီယိုတွင်) သို့မဟုတ် အသံထွက်လာသည့်အချိန် (အော်ဒီယိုတွင်) နှင့် တိကျစွာ ကိုက်ညီမှုရှိစေရန် ဆောင်ရွက်ပါ။
• စာတန်းများ နောက်ကျခြင်း သို့မဟုတ် အချိန်တိုအတွင်း ပျောက်ကွယ်သွားခြင်းမျိုး မဖြစ်စေဘဲ သဘာဝကျသော ဖတ်ရှုနှုန်းကို ထိန်းသိမ်းပါ။

ကန့်သတ်ချက်များ:
• အချိန်ကွာဟမှုမရှိစေရန် ညှိနှိုင်းခြင်း — စာသားနှင့် အသံ ထပ်တူမကျခြင်းမျိုး လုံးဝမရှိစေရန် "စကားပြောနှင့် အချိန်ကိုက်မှု" တိကျမှုကို ဦးစားပေးပါ။`;

// existingSrtChunk may be only a PART of the full SRT (see TIMEFIX_CHUNK_CUES below) —
// totalChunks > 1 tells the model to treat it as a self-contained slice rather than
// expecting the whole file, and to keep the same cue count instead of merging/splitting.
function buildTimestampFixPrompt(existingSrtChunk, chunkIndex, totalChunks) {
    const partNote = totalChunks > 1
        ? `\n\nသတိပြုရန် — ဤသည်မှာ SRT အပြည့်အစုံ၏ Part ${chunkIndex + 1}/${totalChunks} သာဖြစ်သည် (media file အပြည့်အစုံကိုသာ ကြည့်ပြီး ဤ part ရှိ cue များကို timing ချိန်ညှိပေးပါ)။ ဤ part ထဲရှိ cue အရေအတွက်အတိုင်းသာ ပြန်ပေးပါ — ပေါင်းစည်းခြင်း/ခွဲခြင်း မလုပ်ပါနှင့်၊ sequence number ကို 1 မှ ပြန်စပါ (အပိုင်းများအားလုံးကို နောက်တွင် ပေါင်းစပ်ပေးပါမည်)။`
        : '';
    return `${TIMESTAMP_FIX_SYSTEM_PROMPT}

အောက်ပါ SRT မူကြမ်းသည် speech-to-text engine (Gladia/Groq/AssemblyAI) မှ auto-generate လုပ်ထားသော ရလဒ်ဖြစ်ပြီး timestamp အချို့ လွဲနေနိုင်ပါသည်။ တွဲပါ media file ကို တိုက်ရိုက် နားထောင်/ကြည့်ပြီး အထက်ပါ standard များနှင့်အညီ timestamp တိုင်းကို ပြန်လည်တိကျအောင် ချိန်ညှိပါ။ စာသားအကြောင်းအရာ (subtitle text) ကို လုံးဝမပြောင်းလဲပါနှင့် — start/end timing ကိုသာ ပြင်ဆင်ပေးပါ။ ပုံစံအတိအကျ (sequence number → timestamp line → text) ပါဝင်သော ပြင်ဆင်ပြီးသား SRT အပြည့်အစုံကိုသာ ပြန်ပေးပါ။${partNote}

--- ORIGINAL SRT START ---
${existingSrtChunk}
--- ORIGINAL SRT END ---`;
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('File ကို base64 ပြောင်းရာတွင် error တက်ပါသည်'));
        reader.readAsDataURL(file);
    });
}

// Shared low-level retry/timeout/rotation caller for AI TRANSCRIBE + AI TIMESTAMP FIX + AI
// SRT FORMAT — all three are single-turn Gemini requests expecting { srt: string } back;
// they only differ in what "parts" they send (media+text vs text-only) and the log tag shown
// to the user. This replaces what used to be near-identical ~70-line copies of the same
// retry loop. allowEmpty lets AI TRANSCRIBE treat a silent/music-only chunk (legitimately
// zero cues) as a valid result instead of an error — the other two callers never pass this,
// since an empty SRT from them really is a failed response.
async function callGeminiSrtJson(parts, tag, maxRetries, timeoutSec, onLog, allowEmpty = false) {
    let cred = nextTimefixCredential();
    let lastErr;
    const responseSchema = { type: "OBJECT", properties: { srt: { type: "STRING" } }, required: ["srt"] };

    for (let attempt = 0; attempt < Math.max(maxRetries, 1); attempt++) {
        if (transcribeAborted) throw new Error('Stopped by user');
        const controller = new AbortController();
        activeTranscribeAbortControllers.push(controller);
        const timer = setTimeout(() => controller.abort(), Math.max(timeoutSec, 30) * 1000);

        try {
            if (onLog) onLog(`[${tag}] ${cred.model} ဖြင့် ဆောင်ရွက်နေသည် (attempt ${attempt + 1}/${Math.max(maxRetries, 1)})...`);

            const payload = {
                contents: [{ parts }],
                generationConfig: { responseMimeType: "application/json", responseSchema }
            };
            const apiUrl = `https://vpn2-pro.herher650.workers.dev/?https://generativelanguage.googleapis.com/v1beta/models/${cred.model}:generateContent?key=${cred.key}`;

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);

            if (!response.ok) {
                if ([400, 401, 403, 404, 413, 429].includes(response.status)) {
                    if (onLog) onLog(`HTTP ${response.status} — key/model rotating...`, 'warn');
                    const next = advanceTimefixCredential();
                    lastErr = new Error(`HTTP ${response.status}`);
                    if (!next) break;
                    cred = next;
                    if (!transcribeAborted) await sleep(retryBackoffMs(attempt));
                    continue;
                }
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!raw) throw new Error('Empty response from model');

            const obj = extractJsonObject(raw);
            if (typeof obj.srt !== 'string') throw new Error('Incomplete response from model');
            if (!obj.srt.trim()) {
                if (allowEmpty) return '';
                throw new Error('Incomplete response from model');
            }
            return obj.srt.trim() + '\n';

        } catch (e) {
            clearTimeout(timer);
            if (e.name === 'AbortError') {
                lastErr = new Error('Timeout');
                if (onLog) onLog(`Timeout (${timeoutSec}s) — retrying...`, 'warn');
            } else {
                lastErr = e;
            }
            const next = advanceTimefixCredential();
            if (!next) break;
            cred = next;
        } finally {
            activeTranscribeAbortControllers = activeTranscribeAbortControllers.filter(c => c !== controller);
        }
        if (!transcribeAborted) await sleep(retryBackoffMs(attempt));
    }
    throw lastErr || new Error(`${tag} — retries အားလုံး failed ဖြစ်သွားပါသည်`);
}

// =============================================================
// AI TRANSCRIBE (GEMINI) — generate the ORIGINAL SRT directly from raw media
// using only the Gemini key pool (no Gladia/Groq/AssemblyAI needed).
//
// Unlike AI TIMESTAMP FIX (which re-sends the WHOLE original media file with every
// cue-batch request, because it needs an existing SRT to correlate against), this
// tool has no existing SRT to chunk on — so instead it chunks the MEDIA itself,
// by time, entirely in the browser via the Web Audio API (still no ffmpeg):
//   1. decode the file's audio track once,
//   2. slice it into Chunk-Size-second segments,
//   3. downsample each slice to 16kHz mono (small, speech-optimized WAV),
//   4. send Chunk-Size-second WAVs to Gemini in parallel across Worker-count
//      workers (same worker-pool pattern as the SRT Translator tab),
//   5. offset each chunk's returned timestamps by its start time and merge.
// This keeps every single request small regardless of total file length, unlike
// AI TIMESTAMP FIX's whole-file-per-request approach — the trade-off is that a
// sentence spoken right across a chunk boundary can occasionally be split oddly,
// the same trade-off the Translator/SRT-Format chunking already makes.
// =============================================================
const GEMINI_TRANSCRIBE_LANGUAGE_NAMES = {
    my: 'Myanmar (Burmese)',
    en: 'English',
    th: 'Thai',
    zh: 'Chinese',
    ja: 'Japanese',
    ko: 'Korean'
};

const GEMINI_TRANSCRIBE_SYSTEM_PROMPT =
`သင်သည် ပရော်ဖက်ရှင်နယ် Speech-to-Text Subtitle AI ဖြစ်သည်။
ရည်ရွယ်ချက်: တွဲပါ audio clip ကို တိတိကျကျ နားထောင်ပြီး ပြောဆိုထားသည့်အတိုင်း Original SRT subtitle ကို အစအဆုံး ထုတ်ပေးရန်ဖြစ်သည်။

လုပ်ဆောင်ရန်:
- ကြားရသည့်စကားလုံးများကိုသာ တိကျစွာ transcribe လုပ်ပါ — ဘာသာမပြန်ပါနှင့်၊ အနှစ်ချုပ်မလုပ်ပါနှင့်၊ ဖြည့်စွက်မပြောပါနှင့်။
- Timestamp တစ်ခုစီကို အသံစတင်သည့်အချိန်မှ အသံဆုံးသည့်အချိန်အထိ တိကျစွာ ချိန်ညှိပါ (00:00:00,000 မှ ဤ clip ၏ စတင်ချိန်ဟု သတ်မှတ်ပါ)။
- Timestamp format ကို "HH:MM:SS,mmm" အတိအကျ လိုက်နာပါ — hour 2 လုံး : minute 2 လုံး : second 2 လုံး ကော်မာ millisecond 3 လုံး (ဥပမာ − 00:00:08,200)။ hour digit ကို ဘယ်တော့မှ မချန်ထားပါနှင့် (clip တိုလျှင်တောင် "00" ဟု ထည့်ပါ)၊ millisecond ရှေ့တွင် ကော်မာ "," ကိုသာ သုံးပါ — colon ":" (ဥပမာ 00:08:200 လို ပုံစံ) ဒါမှမဟုတ် dot "." ကို လုံးဝမသုံးပါနှင့်။ clip တိုတိုတို့ (ဥပမာ - နောက်ဆုံး chunk) အတွက်လည်း ဒီ format တိကျမှုကို အတူတူပင် လိုက်နာရပါမည်။
- စကားမပြောသည့် (silence/music-only) အချိန်များကို cue အဖြစ် မထည့်ပါနှင့်။
- စကားတစ်ခွန်းတည်းကို subtitle အများကြီး မခွဲပါနှင့် — သဘာဝကျသော စာကြောင်းတစ်ကြောင်း သို့မဟုတ် နှစ်ကြောင်းအဖြစ်သာ ခွဲပါ။
- Subtitle နံပါတ်များကို 1 မှ အစဉ်လိုက် စီပါ။
- ဤ clip ထဲတွင် စကားလုံးလုံးဝ မပါဝင်ပါက (သီချင်း/တိတ်ဆိတ်မှုသာ ရှိပါက) srt field ကို ဗလာစာလုံးကြိုး ("") အဖြစ် ပြန်ပေးပါ — cue လုပ်၍ ဖန်တီးမပြောပါနှင့်။
- Output သည် UTF-8 SRT text သာ ဖြစ်ရမည်။`;

// chunkIndex/totalChunks let the model know this is a self-contained slice — it does not
// need (and should not try) to know what came before/after; timestamps always restart near
// 00:00:00,000 for every chunk since each chunk is offset back onto the full timeline
// afterwards by offsetSrtTimestamps().
function buildGeminiTranscribePrompt(languageHint, chunkIndex, totalChunks) {
    const langNote = languageHint
        ? `\n\nဤ clip ရှိ စကားပြောဘာသာစကားမှာ ${languageHint} ဖြစ်သည် — ထိုဘာသာစကားဖြင့်သာ transcribe လုပ်ပါ။`
        : '\n\nဤ clip ရှိ စကားပြောဘာသာစကားကို auto-detect လုပ်ပြီး ကြားရသည့်ဘာသာစကားအတိုင်းသာ transcribe လုပ်ပါ။';
    const partNote = totalChunks > 1
        ? `\n\nသတိပြုရန် — ဤ audio clip သည် ပိုရှည်သော media file တစ်ခု၏ Part ${chunkIndex + 1}/${totalChunks} အပိုင်းသာဖြစ်သည် (time-slice လုပ်ထားခြင်းဖြစ်ပြီး full context မလိုအပ်ပါ)။ ဤ clip အတွင်းမှ ကြားရသမျှကိုသာ transcribe လုပ်ပါ။`
        : '';
    return `${GEMINI_TRANSCRIBE_SYSTEM_PROMPT}${langNote}${partNote}`;
}

// ---- Web Audio decode / slice / resample / WAV-encode helpers (no ffmpeg) ----

// =============================================================
// B20 — STREAMING DECODE for big MP4 / M4A / MP3 files
// =============================================================
// There is no 50 MB limit in this app — but decodeAudioData() needs the WHOLE file in memory AND the whole
// decoded PCM (16 kHz x channels x 4 bytes per sample, i.e. ~230 MB per hour per channel) at once. On a phone
// a 60-70 MB file (an hour or more of audio) runs out of memory and fails with "Unable to decode audio data".
//
// Big files are therefore decoded as a stream: the container is parsed here (MP4/M4A sample table, or MP3
// frame headers), the compressed frames are read from the File in small slices, decoded with WebCodecs
// AudioDecoder, mixed to mono, resampled to 16 kHz and written straight into ONE mono 16 kHz AudioBuffer
// (~0.23 GB per hour instead of several GB of temporary buffers). Everything downstream is unchanged.
// If WebCodecs / the codec / the container is not supported, the old whole-file decode is still tried.
const STREAM_DECODE_MIN_BYTES = 24 * 1024 * 1024; // smaller files keep using the plain (fast) decodeAudioData path

// ---- B20 PURE START ----
async function fileBytes(file, start, end) {
    return new Uint8Array(await file.slice(start, end).arrayBuffer());
}

// ---------- MP4 / M4A ----------
async function findMp4Moov(file) {
    let pos = 0;
    while (pos + 8 <= file.size) {
        const head = await fileBytes(file, pos, Math.min(file.size, pos + 16));
        const dv = new DataView(head.buffer, head.byteOffset, head.byteLength);
        let size = dv.getUint32(0), hdr = 8;
        const type = String.fromCharCode(head[4], head[5], head[6], head[7]);
        if (size === 1) { size = dv.getUint32(8) * 4294967296 + dv.getUint32(12); hdr = 16; }
        else if (size === 0) size = file.size - pos;
        if (size < hdr) throw new Error('MP4 box ပျက်နေသည်');
        if (type === 'moov') return fileBytes(file, pos + hdr, pos + size);
        pos += size;
    }
    throw new Error('MP4 ထဲမှာ moov (အချက်အလက်) မတွေ့ပါ');
}

function* mp4Boxes(u8, start, end) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let p = start === undefined ? 0 : start;
    const stop = end === undefined ? u8.length : end;
    while (p + 8 <= stop) {
        let size = dv.getUint32(p), hdr = 8;
        const type = String.fromCharCode(u8[p + 4], u8[p + 5], u8[p + 6], u8[p + 7]);
        if (size === 1) { size = dv.getUint32(p + 8) * 4294967296 + dv.getUint32(p + 12); hdr = 16; }
        else if (size === 0) size = stop - p;
        if (size < hdr || p + size > stop) return;
        yield { type, start: p + hdr, end: p + size };
        p += size;
    }
}
function mp4Child(u8, box, type) {
    for (const b of mp4Boxes(u8, box.start, box.end)) if (b.type === type) return b;
    return null;
}

// esds → { oti, asc }: walks the MPEG-4 descriptors (ES_Descr 0x03 → DecoderConfig 0x04 → DecoderSpecificInfo 0x05).
function parseEsds(u8, start, end) {
    let p = start + 4; // version/flags
    let oti = null;
    const readLen = () => { let len = 0, n = 0, b; do { b = u8[p++]; len = (len << 7) | (b & 0x7f); n++; } while ((b & 0x80) && n < 4); return len; };
    while (p < end) {
        const tag = u8[p++];
        const len = readLen();
        if (tag === 0x03) { p += 2; const flags = u8[p++]; if (flags & 0x80) p += 2; if (flags & 0x40) p += 1 + u8[p]; if (flags & 0x20) p += 2; continue; }
        if (tag === 0x04) { oti = u8[p]; p += 13; continue; }
        if (tag === 0x05) return { oti, asc: u8.slice(p, p + len) };
        p += len;
    }
    return { oti, asc: null };
}

function parseAsc(asc) {
    const AAC_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    let bit = 0;
    const read = (n) => { let v = 0; for (let i = 0; i < n; i++, bit++) v = (v << 1) | ((asc[bit >> 3] >> (7 - (bit & 7))) & 1); return v; };
    let aot = read(5);
    if (aot === 31) aot = 32 + read(6);
    let idx = read(4);
    const rate = idx === 15 ? read(24) : AAC_RATES[idx];
    const channels = read(4);
    return { aot, rate, channels };
}

// The first audio track of an MP4/M4A/MOV, as a flat sample table: where every compressed frame lives.
function parseMp4AudioTrack(moov) {
    const dv = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
    const u32 = (p) => dv.getUint32(p);
    const u16 = (p) => dv.getUint16(p);
    for (const trak of mp4Boxes(moov)) {
        if (trak.type !== 'trak') continue;
        const mdia = mp4Child(moov, trak, 'mdia');
        const hdlr = mdia && mp4Child(moov, mdia, 'hdlr');
        if (!hdlr) continue;
        if (String.fromCharCode(moov[hdlr.start + 8], moov[hdlr.start + 9], moov[hdlr.start + 10], moov[hdlr.start + 11]) !== 'soun') continue;

        const mdhd = mp4Child(moov, mdia, 'mdhd');
        let timescale, mdur;
        if (moov[mdhd.start] === 1) { timescale = u32(mdhd.start + 20); mdur = u32(mdhd.start + 24) * 4294967296 + u32(mdhd.start + 28); }
        else { timescale = u32(mdhd.start + 12); mdur = u32(mdhd.start + 16); }

        const minf = mp4Child(moov, mdia, 'minf');
        const stbl = minf && mp4Child(moov, minf, 'stbl');
        if (!stbl) continue;
        const stsd = mp4Child(moov, stbl, 'stsd'), stts = mp4Child(moov, stbl, 'stts'), stsz = mp4Child(moov, stbl, 'stsz');
        const stsc = mp4Child(moov, stbl, 'stsc');
        const stco = mp4Child(moov, stbl, 'stco'), co64 = mp4Child(moov, stbl, 'co64');
        if (!stsd || !stts || !stsz || !stsc || !(stco || co64)) throw new Error('ဒီ MP4 ရဲ့ sample table မပြည့်စုံပါ (fragmented MP4 ဖြစ်နိုင်သည်)');

        // --- sample entry (mp4a) ---
        const entry = stsd.start + 8;
        const entryType = String.fromCharCode(moov[entry + 4], moov[entry + 5], moov[entry + 6], moov[entry + 7]);
        if (entryType !== 'mp4a') throw new Error(`audio codec '${entryType}' ကို streaming decode မထောက်ပံ့ပါ`);
        const body = entry + 8;
        const version = u16(body + 8);
        const stsdChannels = u16(body + 16);
        const stsdRate = u32(body + 24) >>> 16;
        const childStart = body + 28 + (version === 1 ? 16 : version === 2 ? 36 : 0);
        const entryEnd = entry + u32(entry);
        let esds = null;
        for (const b of mp4Boxes(moov, childStart, entryEnd)) {
            if (b.type === 'esds') { esds = b; break; }
            if (b.type === 'wave') { esds = mp4Child(moov, b, 'esds'); if (esds) break; }
        }
        if (!esds) throw new Error('esds (codec config) မတွေ့ပါ');
        const { oti, asc } = parseEsds(moov, esds.start, esds.end);
        let codec, sampleRate = stsdRate, channels = stsdChannels, description = null;
        if (oti === 0x40 && asc && asc.length >= 2) {
            const a = parseAsc(asc);
            codec = 'mp4a.40.' + a.aot;
            if (a.rate) sampleRate = a.rate;
            if (a.channels) channels = a.channels;
            description = asc;
        } else if (oti === 0x6b || oti === 0x69) {
            codec = 'mp3';
        } else {
            throw new Error(`audio object type 0x${(oti || 0).toString(16)} ကို streaming decode မထောက်ပံ့ပါ`);
        }

        // --- sample table ---
        const sampleCount = u32(stsz.start + 8);
        if (!sampleCount) throw new Error('ဒီ MP4 ထဲမှာ audio sample မရှိပါ');
        const fixedSize = u32(stsz.start + 4);
        const sizes = new Uint32Array(sampleCount);
        for (let i = 0; i < sampleCount; i++) sizes[i] = fixedSize || u32(stsz.start + 12 + i * 4);

        const chunkBox = co64 || stco;
        const chunkCount = u32(chunkBox.start + 4);
        const chunkOffsets = new Float64Array(chunkCount);
        for (let i = 0; i < chunkCount; i++) {
            chunkOffsets[i] = co64 ? u32(chunkBox.start + 8 + i * 8) * 4294967296 + u32(chunkBox.start + 12 + i * 8) : u32(chunkBox.start + 8 + i * 4);
        }
        const stscCount = u32(stsc.start + 4);
        const stscRuns = [];
        for (let i = 0; i < stscCount; i++) stscRuns.push({ first: u32(stsc.start + 8 + i * 12), per: u32(stsc.start + 12 + i * 12) });

        const offsets = new Float64Array(sampleCount);
        let s = 0, run = 0;
        for (let c = 0; c < chunkCount && s < sampleCount; c++) {
            while (run + 1 < stscRuns.length && stscRuns[run + 1].first <= c + 1) run++;
            let off = chunkOffsets[c];
            for (let k = 0; k < stscRuns[run].per && s < sampleCount; k++, s++) { offsets[s] = off; off += sizes[s]; }
        }

        // timestamps (µs) from stts
        const timestampsUs = new Float64Array(sampleCount);
        const sttsCount = u32(stts.start + 4);
        let t = 0; s = 0;
        for (let e = 0; e < sttsCount && s < sampleCount; e++) {
            const cnt = u32(stts.start + 8 + e * 8), delta = u32(stts.start + 12 + e * 8);
            for (let k = 0; k < cnt && s < sampleCount; k++, s++) { timestampsUs[s] = t * 1e6 / timescale; t += delta; }
        }
        const durationSec = (mdur || t) / timescale;
        return { kind: 'mp4', codec, sampleRate, channels, description, offsets, sizes, timestampsUs, durationSec };
    }
    throw new Error('ဒီဖိုင်ထဲမှာ audio track မတွေ့ပါ');
}

// ---------- MP3 ----------
const MP3_BR_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MP3_BR_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const MP3_RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

// Layer III frame header at buf[i] (or null).
function mp3HeaderAt(buf, i) {
    if (i + 4 > buf.length || buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) return null;
    const ver = (buf[i + 1] >> 3) & 3, layer = (buf[i + 1] >> 1) & 3;
    if (ver === 1 || layer !== 1) return null; // reserved version / not Layer III
    const br = buf[i + 2] >> 4, sr = (buf[i + 2] >> 2) & 3, pad = (buf[i + 2] >> 1) & 1;
    if (br === 0 || br === 15 || sr === 3) return null;
    const sampleRate = MP3_RATES[ver][sr];
    const kbps = (ver === 3 ? MP3_BR_V1 : MP3_BR_V2)[br];
    const frameLen = (ver === 3 ? Math.floor(144000 * kbps / sampleRate) : Math.floor(72000 * kbps / sampleRate)) + pad;
    const channels = ((buf[i + 3] >> 6) & 3) === 3 ? 1 : 2;
    return { frameLen, samples: ver === 3 ? 1152 : 576, sampleRate, channels, ver };
}
function mp3IsInfoFrame(buf, i, h) {
    const o = i + 4 + (h.ver === 3 ? (h.channels === 1 ? 17 : 32) : (h.channels === 1 ? 9 : 17));
    const tag = String.fromCharCode(buf[o] || 0, buf[o + 1] || 0, buf[o + 2] || 0, buf[o + 3] || 0);
    return tag === 'Xing' || tag === 'Info';
}

async function scanMp3(file) {
    const head = await fileBytes(file, 0, Math.min(file.size, 10));
    let pos = 0;
    if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
        pos = 10 + (((head[6] & 0x7f) << 21) | ((head[7] & 0x7f) << 14) | ((head[8] & 0x7f) << 7) | (head[9] & 0x7f)) + ((head[5] & 0x10) ? 10 : 0);
    }
    const BLOCK = 4 * 1024 * 1024;
    const offs = [], szs = [];
    let first = null, carry = new Uint8Array(0), carryStart = pos, readPos = pos, frameNo = 0;
    for (;;) {
        const eof = readPos >= file.size;
        const chunk = eof ? new Uint8Array(0) : await fileBytes(file, readPos, Math.min(file.size, readPos + BLOCK));
        readPos += chunk.length;
        const buf = new Uint8Array(carry.length + chunk.length);
        buf.set(carry); buf.set(chunk, carry.length);
        const base = carryStart;
        let i = 0;
        while (i + 4 <= buf.length) {
            const h = mp3HeaderAt(buf, i);
            if (!h) { i++; continue; }
            if (!eof && i + h.frameLen + 4 > buf.length) break; // frame not fully loaded yet
            if (i + h.frameLen > buf.length) break;             // truncated last frame
            if (i + h.frameLen + 4 <= buf.length && !mp3HeaderAt(buf, i + h.frameLen) && i + h.frameLen < buf.length) { i++; continue; } // false sync
            if (!first) first = { sampleRate: h.sampleRate, channels: h.channels, samples: h.samples };
            if (!(frameNo === 0 && mp3IsInfoFrame(buf, i, h))) { offs.push(base + i); szs.push(h.frameLen); }
            frameNo++;
            i += h.frameLen;
        }
        carry = buf.slice(i);
        carryStart = base + i;
        if (eof) break;
    }
    if (!first || offs.length === 0) throw new Error('MP3 frame မတွေ့ပါ (Layer III မဟုတ်ဖြစ်နိုင်သည်)');
    const spf = first.samples;
    const timestampsUs = new Float64Array(offs.length);
    for (let k = 0; k < offs.length; k++) timestampsUs[k] = k * spf * 1e6 / first.sampleRate;
    return {
        kind: 'mp3', codec: 'mp3', sampleRate: first.sampleRate, channels: first.channels, description: null,
        offsets: Float64Array.from(offs), sizes: Uint32Array.from(szs), timestampsUs,
        durationSec: offs.length * spf / first.sampleRate
    };
}

// ---------- streaming mono mix + resample ----------
// Area-average (box) resampler working block by block: every output sample is the average of the input
// samples that fall inside its time slot (with fractional edges), which also low-passes before decimation.
class StreamResampler {
    constructor(inRate, outRate) { this.ratio = inRate / outRate; this.sum = 0; this.weight = 0; }
    push(inp, n, out, o) {
        const ratio = this.ratio, cap = out.length;
        let sum = this.sum, weight = this.weight;
        for (let i = 0; i < n; i++) {
            const x = inp[i];
            let w = 1;
            while (w > 0) {
                const need = ratio - weight;
                if (w >= need) { sum += x * need; w -= need; if (o < cap) out[o++] = sum / ratio; sum = 0; weight = 0; }
                else { sum += x * w; weight += w; w = 0; }
            }
        }
        this.sum = sum; this.weight = weight;
        return o;
    }
}

// Decodes every frame of `track` (from parseMp4AudioTrack / scanMp3) into one mono 16 kHz AudioBuffer.
async function streamDecodeSamples(file, track, onLog) {
    const OUT_RATE = 16000;
    const cfg = { codec: track.codec, sampleRate: track.sampleRate, numberOfChannels: track.channels };
    if (track.description) cfg.description = track.description;
    const support = await AudioDecoder.isConfigSupported(cfg);
    if (!support || !support.supported) throw new Error(`ဒီ browser က ${track.codec} audio ကို WebCodecs နဲ့ decode မလုပ်နိုင်ပါ`);

    const totalOut = Math.max(1, Math.ceil(track.durationSec * OUT_RATE));
    let outBuffer;
    try { outBuffer = new AudioBuffer({ numberOfChannels: 1, length: totalOut, sampleRate: OUT_RATE }); }
    catch (e) { throw new Error(`Audio ${Math.round(track.durationSec / 60)} မိနစ်ကို memory ထဲ ထည့်မရပါ (${e.message || e})`); }
    const out = outBuffer.getChannelData(0);

    let written = 0, resampler = null, fatal = null, plane = null, mono = null;
    const decoder = new AudioDecoder({
        output: (ad) => {
            try {
                const n = ad.numberOfFrames, ch = ad.numberOfChannels;
                if (!resampler) resampler = new StreamResampler(ad.sampleRate, OUT_RATE);
                if (!plane || plane.length !== n) { plane = new Float32Array(n); mono = new Float32Array(n); }
                mono.fill(0);
                for (let c = 0; c < ch; c++) {
                    ad.copyTo(plane, { planeIndex: c, format: 'f32-planar' });
                    for (let i = 0; i < n; i++) mono[i] += plane[i];
                }
                if (ch > 1) for (let i = 0; i < n; i++) mono[i] /= ch;
                written = resampler.push(mono, n, out, written);
            } catch (e) { fatal = fatal || e; }
            finally { ad.close(); }
        },
        error: (e) => { fatal = fatal || e; }
    });
    decoder.configure(cfg);

    const MAX_BATCH = 4 * 1024 * 1024, MAX_GAP = 256 * 1024;
    const { offsets, sizes, timestampsUs } = track;
    const n = offsets.length;
    let i = 0, lastPct = -1;
    while (i < n) {
        if (fatal) throw fatal;
        let j = i;
        const start = offsets[i];
        let end = start + sizes[i];
        while (j + 1 < n) {
            const ns = offsets[j + 1], ne = ns + sizes[j + 1];
            if (ns < end || ns - end > MAX_GAP || ne - start > MAX_BATCH) break;
            j++; end = ne;
        }
        const buf = await fileBytes(file, start, end);
        for (let k = i; k <= j; k++) {
            const o = offsets[k] - start;
            decoder.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round(timestampsUs[k]), data: buf.subarray(o, o + sizes[k]) }));
        }
        i = j + 1;
        while (decoder.decodeQueueSize > 200 && !fatal) await new Promise(r => setTimeout(r, 2));
        const pct = Math.floor(i * 100 / n / 10) * 10;
        if (onLog && pct !== lastPct) { lastPct = pct; onLog(`Streaming decode: ${pct}%`); }
    }
    await decoder.flush();
    decoder.close();
    if (fatal) throw fatal;
    if (written < totalOut * 0.9) throw new Error(`Decode မပြည့်စုံပါ (${Math.round(written * 100 / totalOut)}% သာ ရခဲ့သည်)`);
    return outBuffer;
}
// ---- B20 PURE END ----

// Decode progress goes to the Transcribe tab's log panel.
function mediaDecodeLogger(msg, level) { try { logTranscribe(msg, level); } catch (e) { console.log(msg); } }

async function streamDecodeToMono16k(file, onLog) {
    if (typeof AudioDecoder === 'undefined' || typeof EncodedAudioChunk === 'undefined' || typeof AudioBuffer === 'undefined') {
        throw new Error('ဒီ browser မှာ WebCodecs (AudioDecoder) မရှိပါ');
    }
    const head = await fileBytes(file, 0, Math.min(file.size, 16));
    let track;
    if (head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) { // "ftyp" → MP4 / M4A / MOV
        if (onLog) onLog('MP4/M4A container ကို ဖတ်နေသည်...');
        track = parseMp4AudioTrack(await findMp4Moov(file));
    } else if ((head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) { // ID3 / MP3 frame
        if (onLog) onLog('MP3 frame တွေကို စစ်နေသည်...');
        track = await scanMp3(file);
    } else {
        throw new Error('ဒီ file format ကို streaming decode မထောက်ပံ့ပါ');
    }
    if (onLog) onLog(`${track.codec} • ${track.sampleRate}Hz • ${track.channels}ch • ${Math.round(track.durationSec)}s • frame ${track.offsets.length} ခု — အပိုင်းလေးတွေခွဲပြီး decode လုပ်မည် (memory သက်သာ)`);
    return streamDecodeSamples(file, track, onLog);
}

function nativeDecodeAudio(file) {
    return file.arrayBuffer().then(arrayBuffer => {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) throw new Error('ဤ browser တွင် Web Audio API မရှိပါ — AI TRANSCRIBE (GEMINI) ကို သုံး၍မရပါ');
        let ctx;
        try { ctx = new AudioCtx({ sampleRate: 16000 }); } catch (e) { ctx = new AudioCtx(); }
        return ctx.decodeAudioData(arrayBuffer)
            .then(audioBuffer => { ctx.close().catch(() => {}); return audioBuffer; })
            .catch(err => { ctx.close().catch(() => {}); throw new Error(err && err.message ? err.message : String(err)); });
    });
}

// Small files: plain decodeAudioData (fast). Big files: streaming decode first, plain decode as the fallback.
async function decodeMediaToAudioBuffer(file, onLog) {
    const log = onLog || (() => {});
    const canStream = typeof AudioDecoder !== 'undefined' && typeof EncodedAudioChunk !== 'undefined';
    const big = file.size > STREAM_DECODE_MIN_BYTES;
    let streamErr = null;
    if (big && canStream) {
        log(`ဖိုင်ကြီးသည် (${formatBytes(file.size)}) — အပိုင်းလေးတွေခွဲပြီး decode လုပ်မည်...`);
        try { return await streamDecodeToMono16k(file, log); }
        catch (e) { streamErr = e; log(`Streaming decode မအောင်မြင်ပါ (${e.message || e}) — ပုံမှန် decode နဲ့ ပြန်ကြိုးစားမည်`, 'warn'); }
    }
    try {
        return await nativeDecodeAudio(file);
    } catch (nativeErr) {
        if (!big && canStream) {
            try { return await streamDecodeToMono16k(file, log); } catch (e) { streamErr = e; }
        }
        const reasons = [`ပုံမှန် decode: ${nativeErr.message || nativeErr}`];
        if (streamErr) reasons.push(`streaming decode: ${streamErr.message || streamErr}`);
        const hint = big
            ? 'ဖိုင်က အရမ်းကြီး/ရှည်လို့ browser memory မလောက်တာ ဒါမှမဟုတ် codec မထောက်ပံ့တာ ဖြစ်နိုင်ပါတယ်။ ဖိုင်ကို အပိုင်းခွဲ (ဥပမာ ၃၀ မိနစ်စီ) ဒါမှမဟုတ် MP3 / AAC (.m4a) အဖြစ် ပြောင်းပြီး ပြန်စမ်းကြည့်ပါ'
            : 'codec မထောက်ပံ့ခြင်း ဖြစ်နိုင်ပါသည်';
        throw new Error(`Media ဖိုင် (${formatBytes(file.size)}) ကို decode လုပ်ရာတွင် error တက်ပါသည် — ${hint} (${reasons.join(' | ')})`);
    }
}

// Copies out just [startSec, endSec) from the full decoded buffer into a standalone
// AudioBuffer at the ORIGINAL sample rate (resampling happens separately below).
function sliceAudioBuffer(audioBuffer, startSec, endSec) {
    const sampleRate = audioBuffer.sampleRate;
    const startSample = Math.max(0, Math.floor(startSec * sampleRate));
    const endSample = Math.min(audioBuffer.length, Math.floor(endSec * sampleRate));
    const frameCount = Math.max(1, endSample - startSample);
    const numChannels = audioBuffer.numberOfChannels;
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const sliceCtx = new OfflineCtx(numChannels, frameCount, sampleRate);
    const sliceBuffer = sliceCtx.createBuffer(numChannels, frameCount, sampleRate);
    for (let ch = 0; ch < numChannels; ch++) {
        const channelData = audioBuffer.getChannelData(ch).subarray(startSample, endSample);
        sliceBuffer.copyToChannel(channelData, ch, 0);
    }
    return sliceBuffer;
}

// Downmixes to mono + resamples to 16kHz — small enough that even a multi-minute chunk
// stays a few MB as WAV, and 16kHz mono is plenty for speech recognition quality.
async function resampleTo16kMono(audioBuffer) {
    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(audioBuffer.duration * targetRate));
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const offlineCtx = new OfflineCtx(1, frameCount, targetRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(offlineCtx.destination);
    source.start(0);
    return offlineCtx.startRendering();
}

function audioBufferToWavBlob(audioBuffer) {
    const numChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const numFrames = audioBuffer.length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = numFrames * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeString = (offset, str) => { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)); };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels = [];
    for (let ch = 0; ch < numChannels; ch++) channels.push(audioBuffer.getChannelData(ch));
    let offset = 44;
    for (let i = 0; i < numFrames; i++) {
        for (let ch = 0; ch < numChannels; ch++) {
            let sample = Math.max(-1, Math.min(1, channels[ch][i]));
            sample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
            view.setInt16(offset, sample, true);
            offset += 2;
        }
    }
    return new Blob([view], { type: 'audio/wav' });
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('WAV chunk ကို base64 ပြောင်းရာတွင် error တက်ပါသည်'));
        reader.readAsDataURL(blob);
    });
}

// =============================================================
// Waveform-based cue timing refinement (Voice Activity Detection)
// =============================================================
// Provider/Gemini timestamps are decent but not frame-accurate — a cue can start a beat
// late, end a beat early, or (right at a chunk boundary) drift a few hundred ms. Instead
// of trusting those numbers blindly, we run a lightweight energy-based VAD pass over the
// SAME decoded audioBuffer already sitting in memory (no extra download, no extra API
// call) and snap each cue's start/end to the nearest real speech onset/offset.
//
// Scope note: this corrects cues against the ACTUAL AUDIO (voice onset/offset), which is
// what a viewer's ear checks subtitles against for both audio-only files and video files.
// True per-frame lip-movement analysis on the video track would need real-time face/mouth
// detection — a much heavier computer-vision problem that doesn't fit a client-only static
// page. Audio-onset alignment gets the same practical result (captions matching the voice)
// without it.

// Grapheme-aware character count for reading-speed estimates. Plain `.length` badly
// overcounts Burmese text (each visible glyph can be 2-4 UTF-16 code units — base
// consonant + medial + vowel sign + tone marks), which would make Burmese cues look
// "readable" far faster than a human actually reads them. Intl.Segmenter counts visible
// glyph clusters instead; falls back to code-point count on engines without it.
let _graphemeSegmenter = null;
function countReadableChars(text) {
    const clean = (text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 0;
    try {
        if (!_graphemeSegmenter && typeof Intl !== 'undefined' && Intl.Segmenter) {
            _graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
        }
        if (_graphemeSegmenter) return Array.from(_graphemeSegmenter.segment(clean)).length;
    } catch (e) { /* fall through */ }
    return Array.from(clean).length;
}

// Downmixes the full decoded buffer to mono and computes a per-frame RMS energy
// envelope, then applies hysteresis thresholding — a HIGHER bar to start counting as
// speech than to keep counting as speech, plus a short "hangover" after level drops — so
// a single loud consonant isn't mistaken for a whole word, and a brief natural pause
// mid-sentence isn't mistaken for the end of the line. Runs once per file (not per
// chunk): a single pass over the raw samples, same cost class as the resampling work the
// app already does per chunk.
function computeSpeechEnvelope(audioBuffer, onLog) {
    const numChannels = audioBuffer.numberOfChannels;
    const totalFrames = audioBuffer.length;
    const hopSec = 0.02; // 20ms per analysis frame — fine enough to catch word boundaries
    const hopSamples = Math.max(1, Math.round(hopSec * audioBuffer.sampleRate));
    const frameCount = Math.max(1, Math.ceil(totalFrames / hopSamples));

    const channels = [];
    for (let ch = 0; ch < numChannels; ch++) channels.push(audioBuffer.getChannelData(ch));

    const rms = new Float32Array(frameCount);
    for (let f = 0; f < frameCount; f++) {
        const s0 = f * hopSamples;
        const s1 = Math.min(totalFrames, s0 + hopSamples);
        let sumSq = 0, n = 0;
        for (let i = s0; i < s1; i++) {
            let mixed = 0;
            for (let ch = 0; ch < numChannels; ch++) mixed += channels[ch][i];
            mixed /= numChannels;
            sumSq += mixed * mixed;
            n++;
        }
        rms[f] = n > 0 ? Math.sqrt(sumSq / n) : 0;
    }

    // Noise floor ≈ a low percentile of the energy distribution (robust to a few loud
    // frames skewing a plain average). Speech threshold sits a fixed margin above it,
    // with an absolute floor so a near-silent recording doesn't classify hiss as speech.
    const sorted = Float32Array.from(rms).sort();
    const noiseFloor = sorted[Math.floor(sorted.length * 0.1)] || 0;
    const onThreshold = Math.max(noiseFloor * 3.0, 0.006);
    const offThreshold = Math.max(noiseFloor * 1.8, 0.004);

    const onHangFrames = Math.round(0.03 / hopSec);   // ~30ms above threshold to count as onset
    const offHangFrames = Math.round(0.30 / hopSec);  // ~300ms below threshold to count as offset

    const speech = new Uint8Array(frameCount);
    let state = 0, onRun = 0, offRun = 0;
    for (let f = 0; f < frameCount; f++) {
        if (state === 0) {
            onRun = rms[f] >= onThreshold ? onRun + 1 : 0;
            if (onRun >= onHangFrames) { state = 1; offRun = 0; }
        } else {
            offRun = rms[f] < offThreshold ? offRun + 1 : 0;
            if (offRun >= offHangFrames) { state = 0; onRun = 0; }
        }
        speech[f] = state;
    }

    if (onLog) onLog(`Waveform sync: energy envelope — ${frameCount} frame (${Math.round(hopSec * 1000)}ms စီ) တွက်ချက်ပြီးပါပြီ။`, 'ok');

    const isSpeechAtFrame = (f) => (f >= 0 && f < frameCount) ? !!speech[f] : false;
    const frameAtTime = (t) => Math.min(frameCount - 1, Math.max(0, Math.round(t / hopSec)));

    return {
        hopSec, frameCount, duration: audioBuffer.duration, isSpeechAtFrame, frameAtTime,
        rmsAt(f) { return (f >= 0 && f < frameCount) ? rms[f] : 0; },
        // Share of frames in [aSec, bSec] whose energy is indistinguishable from the recording's noise floor
        // (true silence). Quiet speech sits clearly above this level, so it is not counted as silence.
        silenceRatio(aSec, bSec) {
            const q = Math.max(noiseFloor * 1.6, 0.0012);
            const f0 = frameAtTime(aSec), f1 = Math.max(f0, frameAtTime(bSec));
            let n = 0, c = 0;
            for (let f = f0; f <= f1; f++) { n++; if (rms[f] <= q) c++; }
            return n ? c / n : 0;
        },
        // Cue start that sits at the END of the previous phrase: skips the short speech tail (≤0.45s,
        // mostly the detector's own 300ms hang) and, if real silence of ≥0.8s follows before speech
        // starts again inside [fromSec, toSec], returns that speech onset (else null).
        staleLeadOnset(fromSec, toSec) {
            const f0 = frameAtTime(fromSec), fEnd = frameAtTime(toSec);
            let f = f0;
            if (speech[f]) {
                while (f <= fEnd && speech[f] && (f - f0) * hopSec <= 0.45) f++;
                if (f > fEnd || speech[f]) return null;
            }
            let g = f;
            while (g <= fEnd && !speech[g]) g++;
            if (g > fEnd) return null;
            return (g - f) * hopSec >= 0.8 ? g * hopSec : null;
        },
        // Walking backwards from fromSec to toSec: end of the last speech frame (null if none).
        lastSpeechTime(fromSec, toSec) {
            const f1 = frameAtTime(toSec);
            for (let f = frameAtTime(fromSec); f >= f1; f--) if (speech[f]) return (f + 1) * hopSec;
            return null;
        },
        // Share of frames in [aSec, bSec] that are speech (0..1).
        speechRatio(aSec, bSec) {
            const f0 = frameAtTime(aSec), f1 = Math.max(f0, frameAtTime(bSec));
            let n = 0, c = 0;
            for (let f = f0; f <= f1; f++) { n++; if (speech[f]) c++; }
            return n ? c / n : 0;
        },
        // Nearest transition INTO speech (silence→speech) within ±windowSec of tSec.
        // Searches outward from tSec frame-by-frame so the CLOSEST transition wins.
        nearestOnset(tSec, windowSec) {
            const centerF = frameAtTime(tSec);
            const spanF = Math.round(windowSec / hopSec);
            for (let d = 0; d <= spanF; d++) {
                const candidates = d === 0 ? [centerF] : [centerF - d, centerF + d];
                for (const f of candidates) {
                    if (f <= 0 || f >= frameCount) continue;
                    if (!isSpeechAtFrame(f - 1) && isSpeechAtFrame(f)) return f * hopSec;
                }
            }
            return null;
        },
        // Nearest transition OUT OF speech (speech→silence) within ±windowSec of tSec.
        nearestOffset(tSec, windowSec) {
            const centerF = frameAtTime(tSec);
            const spanF = Math.round(windowSec / hopSec);
            for (let d = 0; d <= spanF; d++) {
                const candidates = d === 0 ? [centerF] : [centerF - d, centerF + d];
                for (const f of candidates) {
                    if (f <= 0 || f >= frameCount) continue;
                    if (isSpeechAtFrame(f - 1) && !isSpeechAtFrame(f)) return f * hopSec;
                }
            }
            return null;
        }
    };
}

// Snaps each cue's start/end onto the real speech onset/offset from the envelope above,
// then enforces a minimum on-screen duration based on how much text there is to read (so
// a short provider-reported duration doesn't flash a long line off-screen before it can
// be read), all while keeping cues in chronological order and never overlapping a
// neighbour. `subs` is the shared {timeLine, textLines} shape used everywhere else in
// this file, so the result can go straight into rebuildSrt() unchanged. Cues whose
// timestamp can't be parsed are left untouched (TIMESTAMP CHECK / AI TIMESTAMP FIX are
// the safety net for those, same as the rest of the app) rather than dropped.
function refineCueTimingsWithEnvelope(subs, envelope, onLog) {
    const SNAP_WINDOW_SEC = 0.6;   // how far to look for a real onset/offset nearby
    const MIN_GAP_SEC = 0.08;      // minimum gap kept between two consecutive cues
    const CHARS_PER_SEC = 14;      // conservative reading speed (mixed EN/MY subtitle norms)
    const MIN_DUR_SEC = 1.0;
    const MAX_EXTEND_SEC = 6.0;    // cap on how far we'll stretch reading time out
    const TRIM_LIMIT_SEC = 8.0;    // how far a cue start/end may be pulled in to skip swallowed silence

    const parsed = subs.map(s => {
        const parts = s.timeLine.split('-->').map(p => p.trim());
        const startMs = parts.length === 2 ? parseSrtTimestampToMs(parts[0]) : null;
        const endMs = parts.length === 2 ? parseSrtTimestampToMs(parts[1]) : null;
        return { sub: s, start: startMs === null ? null : startMs / 1000, end: endMs === null ? null : endMs / 1000 };
    });

    // Process in chronological order (not necessarily array order) so prev/next-cue gap
    // logic lines up with the actual timeline rather than the merge order of chunks.
    const order = parsed
        .map((_, i) => i)
        .filter(i => parsed[i].start !== null && parsed[i].end !== null)
        .sort((a, b) => parsed[a].start - parsed[b].start);

    let adjustedCount = 0;

    for (let k = 0; k < order.length; k++) {
        const idx = order[k];
        const cur = parsed[idx];
        const origStart = cur.start, origEnd = cur.end;
        const prevEnd = k > 0 ? parsed[order[k - 1]].end : null;
        const nextStart = k < order.length - 1 ? parsed[order[k + 1]].start : null;

        // 0) Providers often start a cue where the PREVIOUS phrase ended, so a long pause gets
        // swallowed by this cue (start far before the voice). If the envelope says the start lies in
        // silence but speech begins later inside the cue, jump to that onset; same for a tail.
        let s0 = cur.start, e0 = cur.end;
        const staleOnset = envelope.staleLeadOnset(s0, Math.min(e0 - 0.2, s0 + TRIM_LIMIT_SEC));
        if (staleOnset !== null && staleOnset > s0 + 0.2) s0 = staleOnset;
        if (!envelope.isSpeechAtFrame(envelope.frameAtTime(e0))) {
            const lastT = envelope.lastSpeechTime(e0, Math.max(s0 + 0.2, e0 - TRIM_LIMIT_SEC));
            if (lastT !== null && lastT < e0 - 0.2) e0 = lastT;
        }

        // 1) Snap start to the nearest real speech onset near the provider's start time.
        const onset = envelope.nearestOnset(s0, SNAP_WINDOW_SEC);
        let newStart = onset !== null ? onset : s0;

        // 2) Snap end to the nearest real speech offset near the provider's end time.
        const offset = envelope.nearestOffset(e0, SNAP_WINDOW_SEC);
        let newEnd = offset !== null ? offset : e0;

        // Never let a snap invert or collapse the cue — fall back to the provider's own
        // numbers for this cue if that happens.
        if (newEnd <= newStart) { newStart = origStart; newEnd = origEnd; }

        // 3) Keep a minimum gap from the previous (already-refined) cue.
        if (prevEnd !== null && newStart < prevEnd + MIN_GAP_SEC) {
            newStart = Math.max(newStart, Math.min(prevEnd + MIN_GAP_SEC, newEnd - 0.1));
        }

        // 4) Enforce a natural reading pace — extend (never shorten below what the voice
        // actually took) so the line doesn't disappear before it can be read, capped so
        // it never runs into the next cue's start.
        const rawText = (cur.sub.translatedText !== undefined && cur.sub.translatedText !== null)
            ? cur.sub.translatedText
            : cur.sub.textLines.join(' ');
        const idealDur = Math.min(MAX_EXTEND_SEC, Math.max(MIN_DUR_SEC, countReadableChars(rawText) / CHARS_PER_SEC));
        if (newEnd - newStart < idealDur) {
            const hardCap = nextStart !== null ? nextStart - MIN_GAP_SEC : Infinity;
            newEnd = Math.min(newStart + idealDur, Math.max(hardCap, newStart + 0.3));
        }
        if (nextStart !== null && newEnd > nextStart - MIN_GAP_SEC) {
            newEnd = Math.max(newStart + 0.3, nextStart - MIN_GAP_SEC);
        }

        if (Math.abs(newStart - origStart) > 0.02 || Math.abs(newEnd - origEnd) > 0.02) adjustedCount++;

        cur.start = newStart;
        cur.end = newEnd;
        cur.sub.timeLine = `${formatSrtTimestamp(newStart)} --> ${formatSrtTimestamp(newEnd)}`;
    }

    if (onLog) onLog(`Waveform sync: cue ${adjustedCount}/${subs.length} ခု ရဲ့ timestamp ကို actual speech + ဖတ်ရှုနှုန်းအလိုက် ချိန်ညှိပြီးပါပြီ။`, 'ok');

    return subs;
}

function buildTimeChunks(totalDurationSec, chunkSizeSec) {
    const chunks = [];
    let start = 0;
    while (start < totalDurationSec) {
        const end = Math.min(start + chunkSizeSec, totalDurationSec);
        chunks.push({ start, end });
        start = end;
    }
    if (chunks.length === 0) chunks.push({ start: 0, end: Math.max(totalDurationSec, 0.1) });
    return chunks;
}

// Parses a chunk's SRT (timestamps relative to that chunk's own 00:00:00,000) and shifts
// every cue's start/end by the chunk's real start offset in the full media timeline.
// Returns a subs array (not yet renumbered — merging + rebuildSrt() renumbers at the end).
// onLog is optional — when given, any cue whose timestamp still can't be parsed (even by
// parseSrtTimestampToMs's lenient fallback) is logged and DROPPED rather than kept: leaving
// it in un-offset would silently place it at the wrong absolute time, which is worse than a
// visible gap the user can catch with TIMESTAMP CHECK or re-run with AI TIMESTAMP FIX.
function offsetSrtTimestamps(srtText, offsetSec, onLog) {
    const subs = parseSrt(srtText);
    const offsetMs = Math.round(offsetSec * 1000);
    const kept = [];
    subs.forEach(s => {
        const parts = s.timeLine.split('-->').map(p => p.trim());
        const startMs = parts.length === 2 ? parseSrtTimestampToMs(parts[0]) : null;
        const endMs = parts.length === 2 ? parseSrtTimestampToMs(parts[1]) : null;
        if (startMs === null || endMs === null) {
            if (onLog) onLog(`Chunk timestamp parse မရပါ — cue "${(s.textLines || []).join(' ').slice(0, 40)}" ကို skip လိုက်ပါသည် ("${s.timeLine}")`, 'err');
            return;
        }
        s.timeLine = `${formatSrtTimestamp((startMs + offsetMs) / 1000)} --> ${formatSrtTimestamp((endMs + offsetMs) / 1000)}`;
        kept.push(s);
    });
    return kept;
}

async function callGeminiTranscribeChunk(wavBase64, chunkIndex, totalChunks, languageHint, maxRetries, timeoutSec, onLog) {
    const parts = [
        { inline_data: { mime_type: 'audio/wav', data: wavBase64 } },
        { text: buildGeminiTranscribePrompt(languageHint, chunkIndex, totalChunks) }
    ];
    // allowEmpty=true — a silent/music-only chunk legitimately has zero cues.
    return callGeminiSrtJson(parts, 'AI-TRANSCRIBE', maxRetries, timeoutSec, onLog, true);
}

// ---- Progress / worker-grid UI (separate chips from the Translator tab's #transWorkerGrid) ----

function updateTranscribeChunkProgress(done, total) {
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    transcribeChunkProgressWrap.classList.remove('hidden');
    transcribeChunkProgressFill.style.width = `${pct}%`;
}

function renderTranscribeWorkerGrid(count) {
    transcribeWorkerGrid.innerHTML = '';
    for (let i = 0; i < count; i++) {
        const chip = document.createElement('span');
        chip.className = 'worker-chip';
        chip.id = `transcribeWorkerChip${i}`;
        chip.textContent = `W${i + 1}: idle`;
        transcribeWorkerGrid.appendChild(chip);
    }
}

function setTranscribeWorkerStatus(workerId, status, chunkNum, totalChunks) {
    const chip = document.getElementById(`transcribeWorkerChip${workerId}`);
    if (!chip) return;
    chip.classList.remove('worker-busy', 'worker-done', 'worker-error');
    if (status === 'busy') {
        chip.classList.add('worker-busy');
        chip.textContent = `W${workerId + 1}: #${chunkNum}/${totalChunks}`;
    } else if (status === 'done') {
        chip.classList.add('worker-done');
        chip.textContent = `W${workerId + 1}: ✓ #${chunkNum}`;
    } else if (status === 'error') {
        chip.classList.add('worker-error');
        chip.textContent = `W${workerId + 1}: ✗ #${chunkNum}`;
    }
}

// ---- Worker-pool driven multi-chunk direct transcription (mirrors translateSrtWithWorkers) ----
async function geminiTranscribeWithWorkers(audioBuffer, chunkSizeSec, workerCount, languageHint, maxRetries, timeoutSec, onLog, useWaveformSync = true) {
    const timeChunks = buildSmartTimeChunks(audioBuffer, chunkSizeSec, onLog);
    const results = new Array(timeChunks.length);

    renderTranscribeWorkerGrid(Math.max(1, Math.min(workerCount, timeChunks.length || 1)));
    updateTranscribeChunkProgress(0, timeChunks.length);
    onLog(`Media ကို ${timeChunks.length} chunk (${chunkSizeSec}s စီ) အဖြစ် ခွဲပြီးပါပြီ — ${Math.min(workerCount, timeChunks.length)} worker ဖြင့် တစ်ပြိုင်နက် စတင်နေသည်...`);

    let cursor = 0;
    let done = 0;

    async function workerLoop(workerId) {
        while (true) {
            if (transcribeAborted) return;
            const myIdx = cursor++;
            if (myIdx >= timeChunks.length) return;
            const { start, end } = timeChunks[myIdx];
            if (timeChunks[myIdx].silent) {
                results[myIdx] = [];
                onLog(`Chunk ${myIdx + 1}/${timeChunks.length} (${formatTime(start)}–${formatTime(end)}) စကားမပါ — ကျော်လိုက်သည် (quota သက်သာ)`, 'ok');
                done++;
                updateTranscribeChunkProgress(done, timeChunks.length);
                continue;
            }

            setTranscribeWorkerStatus(workerId, 'busy', myIdx + 1, timeChunks.length);
            onLog(`Worker ${workerId + 1} → chunk ${myIdx + 1}/${timeChunks.length} (${formatTime(start)}–${formatTime(end)}) စတင်နေသည်...`);

            // Never give up on a chunk — a transient error (HTTP 503, timeout, etc.) just
            // means this round failed; loop back and try the whole chunk again (re-slice,
            // re-encode, re-send) until it succeeds or the user hits Stop. This replaces the
            // old behaviour of skipping the chunk (leaving a gap in the SRT) after maxRetries.
            let chunkRound = 0;
            let wavBase64;
            try {
                const sliceBuf = sliceAudioBuffer(audioBuffer, start, end);
                const resampled = await resampleTo16kMono(sliceBuf);
                wavBase64 = await blobToBase64(audioBufferToWavBlob(resampled));
            } catch (e) {
                onLog(`Chunk ${myIdx + 1} audio encode မအောင်မြင်ပါ: ${e.message}`, 'err');
                chunkRound = MAX_CHUNK_ROUNDS;
            }
            while (chunkRound < MAX_CHUNK_ROUNDS) {
                if (transcribeAborted) return;
                try {
                    if (transcribeAborted) return;
                    const rawSrt = await callGeminiTranscribeChunk(wavBase64, myIdx, timeChunks.length, languageHint, maxRetries, timeoutSec, onLog);
                    results[myIdx] = rawSrt ? offsetSrtTimestamps(rawSrt, start, onLog) : [];
                    setTranscribeWorkerStatus(workerId, 'done', myIdx + 1, timeChunks.length);
                    onLog(`Chunk ${myIdx + 1}/${timeChunks.length} ပြီးပါပြီ ✓ (cue ${results[myIdx].length} ခု)`, 'ok');
                    break;
                } catch (e) {
                    if (transcribeAborted) return;
                    chunkRound++;
                    setTranscribeWorkerStatus(workerId, 'error', myIdx + 1, timeChunks.length);
                    onLog(`Chunk ${myIdx + 1} error: ${e.message} — ပြန်ကြိုးစားနေသည် (round ${chunkRound}/${MAX_CHUNK_ROUNDS})...`, 'err');
                    await sleep(retryBackoffMs(chunkRound));
                }
            }
            if (!results[myIdx]) {
                results[myIdx] = [];
                setTranscribeWorkerStatus(workerId, 'error', myIdx + 1, timeChunks.length);
                onLog(`Chunk ${myIdx + 1} (${formatTime(start)}–${formatTime(end)}) FAILED — ${MAX_CHUNK_ROUNDS} round ပြီးသည်အထိ မရပါ၊ SRT တွင် ဤအပိုင်း ကွက်လပ်ဖြစ်မည် (key/network စစ်ပြီး ထပ်လုပ်ပါ)`, 'err');
            }

            done++;
            updateTranscribeChunkProgress(done, timeChunks.length);
        }
    }

    const effectiveWorkers = Math.max(1, Math.min(workerCount, timeChunks.length || 1));
    const pool = [];
    for (let i = 0; i < effectiveWorkers; i++) pool.push(workerLoop(i));
    await Promise.all(pool);

    const mergedSubs = [];
    results.forEach(r => { if (r) mergedSubs.push(...r); });
    shiftSubsByDelay(mergedSubs, audioBuffer.duration); // same start delay as the phrase-cue path
    validateMergedSubs(mergedSubs, audioBuffer.duration, onLog);

    let finalSubs = mergedSubs;
    if (useWaveformSync && mergedSubs.length > 0) {
        onLog('Waveform sync: audio envelope ကို တွက်ချက်နေသည်...');
        const envelope = computeSpeechEnvelope(audioBuffer, onLog);
        finalSubs = refineCueTimingsWithEnvelope(mergedSubs, envelope, onLog);
    }

    return finalSubs.length ? rebuildSrt(finalSubs) : '';
}

async function handleGeminiTranscribe() {
    if (!selectedMediaFile) {
        logTranscribe('ERROR: မီဒီယာဖိုင် ရွေးရန်လိုအပ်ပါသည်', 'err');
        return;
    }
    if (getKeys().length === 0) {
        logTranscribe('ERROR: Gemini API key မရှိပါ — "Text to Speech" tab ရဲ့ Key & Model Rotation panel တွင် key ထည့်ပါ', 'err');
        return;
    }
    if (isTranscribing) return;
    isTranscribing = true;
    transcribeAborted = false;

    const chunkSizeSec = Math.max(parseInt(transcribeChunkSizeInput.value, 10) || 60, 15);
    const workerCount = Math.max(parseInt(transcribeWorkerCountInput.value, 10) || 3, 1);
    const maxRetries = Math.max(parseInt(transcribeMaxRetriesInput.value, 10) || 2, 1);
    const timeoutSec = Math.max(parseInt(transcribeTimeoutSecInput.value, 10) || 120, 30);
    const langVal = transcribeLangSelect.value;
    const languageHint = GEMINI_TRANSCRIBE_LANGUAGE_NAMES[langVal] || null;
    const useWaveformSync = transcribeWaveformSyncToggle ? transcribeWaveformSyncToggle.checked : true;

    transcribeBtn.disabled = true;
    geminiTranscribeBtn.disabled = true;
    geminiTranscribeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>GEMINI TRANSCRIBING...</span>';
    stopTranscribeBtn.disabled = false;
    transcribeDoneBadge.classList.add('hidden');
    transcribeProgressPanel.classList.remove('hidden');
    transcribeChunkProgressWrap.classList.add('hidden');
    transcribeWorkerGrid.innerHTML = '';
    transcribeLogBox.innerHTML = '';
    transcribeOutput.value = '';
    transcribeStatusBadge.textContent = 'RUNNING';

    logTranscribe(`ဖိုင် "${selectedMediaFile.name}" (${formatBytes(selectedMediaFile.size)}) ကို Gemini တိုက်ရိုက် transcribe စတင်နေသည် (Chunk Size: ${chunkSizeSec}s, Workers: ${workerCount})...`);

    try {
        logTranscribe('Audio track ကို browser ထဲမှာ decode လုပ်နေသည်...');
        const audioBuffer = await decodeMediaToAudioBuffer(selectedMediaFile, mediaDecodeLogger);
        logTranscribe(`Decode ပြီးပါပြီ — Duration: ${formatTime(audioBuffer.duration)}`, 'ok');

        const srt = await geminiTranscribeWithWorkers(audioBuffer, chunkSizeSec, workerCount, languageHint, maxRetries, timeoutSec, (msg, lvl) => logTranscribe(msg, lvl), useWaveformSync);

        if (transcribeAborted) {
            logTranscribe('User မှ ရပ်တန့်လိုက်ပါသည်။', 'warn');
        }

        const subsForText = parseSrt(srt);
        currentTranscribeResult = {
            srt: srt || '(No speech detected in this media — empty SRT)',
            fullText: subsForText.map(s => s.textLines.join(' ')).join('\n'),
            jsonStr: JSON.stringify({ note: 'Generated via AI TRANSCRIBE (GEMINI) — chunked, no Gladia/Groq/AssemblyAI', chunkSizeSec, workerCount, waveformSync: useWaveformSync, cues: subsForText.length }, null, 2),
            provider: 'gemini',
            sourceFileName: selectedMediaFile.name
        };
        if (window.History2) History2.fromTranscribe(currentTranscribeResult);

        renderTranscribeOutput();
        if (lastTranscribeCtx) { lastTranscribeCtx.retriedEmpty = []; lastTranscribeCtx.failedChunks = []; }
        transcribeOutputMeta.textContent = `Provider: GEMINI (direct) | Segments: ${subsForText.length} | Characters: ${currentTranscribeResult.fullText.length}`;
        transcribeDoneBadge.classList.remove('hidden');
        transcribeStatusBadge.textContent = 'DONE';
        logTranscribe('AI TRANSCRIBE (GEMINI) ပြီးဆုံးပါပြီ ✓', 'ok');

    } catch (err) {
        console.error('Gemini Transcribe Error:', err);
        transcribeStatusBadge.textContent = 'FAILED';
        logTranscribe(`FAILED: ${err.message}`, 'err');
    } finally {
        isTranscribing = false;
        transcribeBtn.disabled = false;
        geminiTranscribeBtn.disabled = false;
        geminiTranscribeBtn.innerHTML = '<i class="fa-solid fa-brain text-yellow-300 text-base"></i><span>AI TRANSCRIBE (GEMINI)</span>';
        stopTranscribeBtn.disabled = true;
    }
}

geminiTranscribeBtn.addEventListener('click', handleGeminiTranscribe);

// Cues per Gemini request for AI TIMESTAMP FIX. Previously the ENTIRE SRT was requested
// back in one JSON response alongside the full media file — on a 20-30 min video that could
// exceed the model's output-token limit and fail/truncate. Splitting into cue-chunks keeps
// each response small regardless of video length; the full media file is still sent with
// every chunk (needed for audio/video correlation — there's no client-side ffmpeg here to
// trim the media to match), so this trades some extra upload bandwidth for reliability.
const TIMEFIX_CHUNK_CUES = 40;

async function callGeminiFixTimestampsChunk(base64Data, mimeType, srtChunkText, chunkIndex, totalChunks, maxRetries, timeoutSec, onLog) {
    const parts = [
        { inline_data: { mime_type: mimeType, data: base64Data } },
        { text: buildTimestampFixPrompt(srtChunkText, chunkIndex, totalChunks) }
    ];
    return callGeminiSrtJson(parts, 'TIMESTAMP-FIX', maxRetries, timeoutSec, onLog);
}

async function callGeminiFixTimestamps(mediaFile, existingSrt, maxRetries, timeoutSec, onLog) {
    const subs = parseSrt(existingSrt);
    // If the SRT doesn't parse cleanly, fall back to sending it as one unchunked block
    // rather than silently dropping it — the model still sees the whole thing.
    const cueChunks = subs.length > 0 ? chunkArray(subs, TIMEFIX_CHUNK_CUES) : [null];
    const totalChunks = cueChunks.length;

    const base64Data = await fileToBase64(mediaFile);
    const mimeType = mediaFile.type || 'application/octet-stream';

    const fixedTexts = [];
    for (let i = 0; i < totalChunks; i++) {
        if (transcribeAborted) throw new Error('Stopped by user');
        const chunkSrtText = cueChunks[i] ? rebuildSrt(cueChunks[i]) : existingSrt;
        if (onLog && totalChunks > 1) onLog(`[TIMESTAMP-FIX] Chunk ${i + 1}/${totalChunks} (cue ${cueChunks[i] ? cueChunks[i].length : subs.length} ခု) ပို့နေသည်...`);
        const fixedText = await callGeminiFixTimestampsChunk(base64Data, mimeType, chunkSrtText, i, totalChunks, maxRetries, timeoutSec, onLog);
        fixedTexts.push(fixedText);
        if (onLog && totalChunks > 1) onLog(`[TIMESTAMP-FIX] Chunk ${i + 1}/${totalChunks} ပြီးဆုံးပါပြီ ✓`, 'ok');
    }

    // Merge every chunk's cues back together and renumber sequentially across the whole SRT.
    const mergedSubs = [];
    fixedTexts.forEach(text => { mergedSubs.push(...parseSrt(text)); });
    return mergedSubs.length ? rebuildSrt(mergedSubs) : fixedTexts.join('\n');
}

async function handleFixTimestamps() {
    if (!currentTranscribeResult || !currentTranscribeResult.srt) {
        logTranscribe('ERROR: ပထမဆုံး TRANSCRIBE လုပ်ပြီးမှ AI TIMESTAMP FIX ကို သုံးနိုင်ပါမည်', 'err');
        return;
    }
    if (!selectedMediaFile) {
        logTranscribe('ERROR: မူရင်း media ဖိုင် ရှာမတွေ့ပါ — ဖိုင်ကို ထပ်မံ upload လုပ်ပါ', 'err');
        return;
    }
    if (getKeys().length === 0) {
        logTranscribe('ERROR: Gemini API key မရှိပါ — "Text to Speech" tab ရဲ့ Key & Model Rotation panel တွင် key ထည့်ပါ', 'err');
        return;
    }
    // Gemini's inline-request payload limit (media sent as base64 alongside the prompt, no
    // Files API here) has moved around — historically 20MB, raised to ~100MB (encoded) more
    // recently — and can vary by account/region, so this is a conservative client-side guard
    // rather than an authoritative limit. Base64 inflates the raw file by ~1.37x, so a ~70MB
    // raw file is already close to a 100MB encoded payload once the prompt text is added.
    const GEMINI_INLINE_HARD_LIMIT_MB = 70;
    const GEMINI_INLINE_SOFT_LIMIT_MB = 15;
    const mediaMb = selectedMediaFile.size / (1024 * 1024);
    if (mediaMb > GEMINI_INLINE_HARD_LIMIT_MB) {
        logTranscribe(`ERROR: Media ဖိုင် (${formatBytes(selectedMediaFile.size)}) သည် ကြီးလွန်းပါသည် — AI TIMESTAMP FIX သည် ဖိုင်တစ်ခုလုံးကို Gemini request တစ်ခုထဲ inline ထည့်ပို့ရသဖြင့် ~${GEMINI_INLINE_HARD_LIMIT_MB}MB ကျော် video/audio များတွင် fail ဖြစ်တတ်ပါသည်။ ဖိုင်ကို compress လုပ်ပါ သို့မဟုတ် ပိုတိုသော clip ဖြင့် ထပ်စမ်းကြည့်ပါ`, 'err');
        return;
    }
    if (mediaMb > GEMINI_INLINE_SOFT_LIMIT_MB) {
        logTranscribe(`သတိပေးချက်: Media ဖိုင် (${formatBytes(selectedMediaFile.size)}) သည် အနည်းငယ်ကြီးပါသည် — key/account အချို့တွင် ~${GEMINI_INLINE_SOFT_LIMIT_MB}MB ကျော်ရင် fail နိုင်ပါသည်။ fail ဖြစ်ပါက ဖိုင်ကို compress လုပ်ကြည့်ပါ`, 'warn');
    }
    if (isTranscribing) return;
    isTranscribing = true;
    transcribeAborted = false;

    const maxRetries = Math.max(parseInt(transcribeMaxRetriesInput.value, 10) || 2, 1);
    const timeoutSec = Math.max(parseInt(transcribeTimeoutSecInput.value, 10) || 120, 30);

    fixTimestampsBtn.disabled = true;
    fixTimestampsBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> FIXING...';
    transcribeStatusBadge.textContent = 'FIXING TIMESTAMPS';
    stopTranscribeBtn.disabled = false;
    logTranscribe('AI TIMESTAMP FIX (Gemini) စတင်နေသည် — media ကို တိုက်ရိုက် ခွဲခြမ်းစိတ်ဖြာနေသည်...');

    try {
        const fixedSrt = await callGeminiFixTimestamps(selectedMediaFile, currentTranscribeResult.srt, maxRetries, timeoutSec, (msg, lvl) => logTranscribe(msg, lvl));
        const prevCues = parseSrt(currentTranscribeResult.srt).length;
        currentTranscribeResult.srt = fixedSrt;
        refreshTranscribeDerived(prevCues);
        renderTranscribeOutput();
        transcribeStatusBadge.textContent = 'DONE';
        logTranscribe('Timestamp ပြင်ဆင်မှု ပြီးဆုံးပါပြီ ✓', 'ok');
        stopTranscribeBtn.disabled = true;
    } catch (err) {
        console.error('Timestamp Fix Error:', err);
        stopTranscribeBtn.disabled = true;
        transcribeStatusBadge.textContent = 'FAILED';
        logTranscribe(`FAILED: ${err.message}`, 'err');
    } finally {
        isTranscribing = false;
        fixTimestampsBtn.disabled = false;
        fixTimestampsBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> AI TIMESTAMP FIX';
    }
}

fixTimestampsBtn.addEventListener('click', handleFixTimestamps);

// Transcribe tab's own Timestamp Check — runs against the ORIGINAL SRT (from TRANSCRIBE /
// AI TRANSCRIBE / AI TIMESTAMP FIX / AI SRT FORMAT), before it ever reaches the Translator
// tab. Also flags cues that start/end past the actual media duration when that's known
// (set in setSelectedMediaFile's metadata probe) — the clearest sign of real timestamp
// drift, which checkSrtTimestamps alone (format/overlap only) can't catch on its own.
checkTranscribeTimestampsBtn.addEventListener('click', () => {
    if (!currentTranscribeResult || !currentTranscribeResult.srt) {
        showCheckNotice('SRT output မရှိသေးပါ — အရင် TRANSCRIBE / AI TRANSCRIBE လုပ်ပါ', transcribeCheckResultsBox);
        return;
    }
    const subs = parseSrt(currentTranscribeResult.srt);
    if (subs.length === 0) {
        showCheckNotice('SRT ကို parse မရပါ — format ချို့ယွင်းနေနိုင်ပါသည်', transcribeCheckResultsBox);
        return;
    }
    const issues = checkSrtTimestamps(subs, selectedMediaDurationSec);
    const title = selectedMediaDurationSec
        ? `TIMESTAMP CHECK — ${subs.length} lines (media ${formatTime(selectedMediaDurationSec)}) စစ်ဆေးပြီး`
        : `TIMESTAMP CHECK — ${subs.length} lines စစ်ဆေးပြီး`;
    renderCheckResults(title, issues, 'Timestamp error များ မတွေ့ပါ', transcribeCheckResultsBox);
});

// =============================================================
// AI SRT FORMAT — Gemini text-only cleanup pass
// Takes the current (often fragment/word-level) SRT and re-organizes it into
// natural, CapCut/YouTube-style subtitles: merges over-split fragments,
// drops silence padding, removes duplicate/overlapping lines, renumbers
// sequentially. Text-only — no media file needed, reuses the same Gemini
// key pool + model list as AI TIMESTAMP FIX.
// =============================================================
const SRT_FORMAT_SYSTEM_PROMPT =
`သင်သည် Professional Subtitle Editor ဖြစ်သည်။
Input: Transcript သို့မဟုတ် SRT

လုပ်ဆောင်ရန်:
- CapCut နှင့် YouTube Original SRT ထုတ်သည့်ပုံစံအတိုင်း Subtitle ပြန်စီပါ။
- Timestamp များကို အသံစတင်သည့်အချိန်မှ စ၍ အသံဆုံးသည့်အချိန်တွင် အဆုံးသတ်ပါ။
- စကားမပြောသည့် (Silence) အချိန်များကို မထည့်ပါနှင့်။
- စာသားထပ်ခြင်း၊ Timestamp ထပ်ခြင်းနှင့် Overlap များကို ဖယ်ရှားပါ။
- စကားတစ်ခွန်းတည်းကို Subtitle အများကြီး မခွဲပါနှင့်။
- လိုအပ်လျှင် သဘာဝကျသော စာကြောင်းတစ်ကြောင်း သို့မဟုတ် နှစ်ကြောင်းအဖြစ်သာ ခွဲပါ။
- Subtitle နံပါတ်များကို အစဉ်လိုက် ပြန်စီပါ။
- ဖတ်ရလွယ်ပြီး အသံနှင့် 100% ကိုက်ညီသော Original SRT ကိုသာ ထုတ်ပေးပါ။
- Output သည် UTF-8 SRT သာ ဖြစ်ရမည်။`;

// inputChunkText may be only a PART of the full input (see SRT_FORMAT_CHUNK_CUES below).
function buildSrtFormatPrompt(inputChunkText, chunkIndex, totalChunks) {
    const partNote = totalChunks > 1
        ? `\n\nသတိပြုရန် — ဤသည်မှာ Input အပြည့်အစုံ၏ Part ${chunkIndex + 1}/${totalChunks} သာဖြစ်သည်။ ဤ part အတွင်းရှိ fragment များကိုသာ ပေါင်းစည်း/ပြန်စီပါ (အခြား part များနှင့် ပေါင်းစပ်ရန် မလိုအပ်ပါ — အားလုံးကို နောက်တွင် ပေါင်းစပ်ပေးပါမည်)။ Subtitle နံပါတ်ကို 1 မှ ပြန်စပါ။`
        : '';
    return `${SRT_FORMAT_SYSTEM_PROMPT}

အောက်ပါ Input (fragment/word-level SRT ဖြစ်နိုင်သည်) ကို အထက်ပါစည်းမျဉ်းများနှင့်အညီ ပြန်လည်စီစဉ်ပြင်ဆင်ပါ။ ပါရှိပြီးသား start/end timestamp များကို အခြေခံ၍ ဆက်စပ်နေသော fragment များကို တစ်ကြောင်းတည်းအဖြစ် ပေါင်းစည်းပါ (ပေါင်းစည်းထားသော segment ရဲ့ start ကို အုပ်စုအတွင်းရှိ အစောဆုံး start၊ end ကို အနောက်ဆုံး end အဖြစ်သုံးပါ)။ စာသားကို ဘာသာမပြန်ပါနှင့်၊ မူရင်းစာသားကိုသာ သုံးပါ။${partNote}

--- INPUT START ---
${inputChunkText}
--- INPUT END ---`;
}

// Cues per Gemini request for AI SRT FORMAT. Same output-token-overflow problem as AI
// TIMESTAMP FIX above, but this pass is text-only, so chunking is simpler — no media file
// to resend per chunk. Chunk boundaries may occasionally interrupt a sentence that would
// otherwise have been merged across the cut; this is the same trade-off the Translator
// module already makes with its worker-pool chunking.
const SRT_FORMAT_CHUNK_CUES = 60;

async function callGeminiFormatSrtChunk(chunkText, chunkIndex, totalChunks, maxRetries, timeoutSec, onLog) {
    const parts = [{ text: buildSrtFormatPrompt(chunkText, chunkIndex, totalChunks) }];
    return callGeminiSrtJson(parts, 'SRT-FORMAT', maxRetries, timeoutSec, onLog);
}

async function callGeminiFormatSrt(inputText, maxRetries, timeoutSec, onLog) {
    const subs = parseSrt(inputText);
    const cueChunks = subs.length > 0 ? chunkArray(subs, SRT_FORMAT_CHUNK_CUES) : [null];
    const totalChunks = cueChunks.length;

    const fixedTexts = [];
    for (let i = 0; i < totalChunks; i++) {
        if (transcribeAborted) throw new Error('Stopped by user');
        const chunkText = cueChunks[i] ? rebuildSrt(cueChunks[i]) : inputText;
        if (onLog && totalChunks > 1) onLog(`[SRT-FORMAT] Chunk ${i + 1}/${totalChunks} (cue ${cueChunks[i] ? cueChunks[i].length : subs.length} ခု) ပို့နေသည်...`);
        const fixedText = await callGeminiFormatSrtChunk(chunkText, i, totalChunks, maxRetries, timeoutSec, onLog);
        fixedTexts.push(fixedText);
        if (onLog && totalChunks > 1) onLog(`[SRT-FORMAT] Chunk ${i + 1}/${totalChunks} ပြီးဆုံးပါပြီ ✓`, 'ok');
    }

    const mergedSubs = [];
    fixedTexts.forEach(text => { mergedSubs.push(...parseSrt(text)); });
    return mergedSubs.length ? rebuildSrt(mergedSubs) : fixedTexts.join('\n');
}

async function handleFormatSrt() {
    if (!currentTranscribeResult || !currentTranscribeResult.srt) {
        logTranscribe('ERROR: ပထမဆုံး TRANSCRIBE လုပ်ပြီးမှ AI SRT FORMAT ကို သုံးနိုင်ပါမည်', 'err');
        return;
    }
    if (getKeys().length === 0) {
        logTranscribe('ERROR: Gemini API key မရှိပါ — "Text to Speech" tab ရဲ့ Key & Model Rotation panel တွင် key ထည့်ပါ', 'err');
        return;
    }
    if (isTranscribing) return;
    isTranscribing = true;
    transcribeAborted = false;

    const maxRetries = Math.max(parseInt(transcribeMaxRetriesInput.value, 10) || 2, 1);
    const timeoutSec = Math.max(parseInt(transcribeTimeoutSecInput.value, 10) || 120, 30);

    formatSrtBtn.disabled = true;
    formatSrtBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> FORMATTING...';
    transcribeStatusBadge.textContent = 'FORMATTING SRT';
    stopTranscribeBtn.disabled = false;
    logTranscribe('AI SRT FORMAT (Gemini) စတင်နေသည် — fragment/duplicate/overlap များ ရှာဖွေနေသည်...');

    try {
        const formattedSrt = await callGeminiFormatSrt(currentTranscribeResult.srt, maxRetries, timeoutSec, (msg, lvl) => logTranscribe(msg, lvl));
        currentTranscribeResult.srt = formattedSrt;
        refreshTranscribeDerived(0);
        renderTranscribeOutput();
        transcribeStatusBadge.textContent = 'DONE';
        logTranscribe('SRT ပြန်စီခြင်း ပြီးဆုံးပါပြီ ✓', 'ok');
        stopTranscribeBtn.disabled = true;
    } catch (err) {
        console.error('SRT Format Error:', err);
        stopTranscribeBtn.disabled = true;
        transcribeStatusBadge.textContent = 'FAILED';
        logTranscribe(`FAILED: ${err.message}`, 'err');
    } finally {
        isTranscribing = false;
        formatSrtBtn.disabled = false;
        formatSrtBtn.innerHTML = '<i class="fa-solid fa-list-check"></i> AI SRT FORMAT';
    }
}

formatSrtBtn.addEventListener('click', handleFormatSrt);

// =============================================================
// Transcribe module init
// =============================================================
window.addEventListener('DOMContentLoaded', () => {
    loadTranscribeKeysIntoInputs();
    setActiveFormatBtn('srt');
});

// ═══════════════════════════════════════════════════════════════════════════════════════════
//  AI RECAP STUDIO MODULE — appended module, does not modify any code above this line
//  (aside from the shared switchToolView()/tab wiring near the top of the file).
//  One Click: Upload → Transcribe (reuses Transcribe tab's Gladia/Groq/AssemblyAI key pool) → Gemini
//  (reuses TTS tab's Gemini key pool, own model list) → Clean Transcript + Myanmar
//  Translation + Recap (Summary/Key Points/Chapters) + Titles, in a single structured call.
//  Fully client-side — no backend, no FFmpeg, no video merge (see scope note in the UI).
// =============================================================================================

// ---- DOM Element Cache (Recap Studio view) ----
const toggleRecapKeyPanelBtn = document.getElementById('toggleRecapKeyPanelBtn');
const recapKeyPanelBody = document.getElementById('recapKeyPanelBody');
const recapModelsInput = document.getElementById('recapModelsInput');
const saveRecapModelsBtn = document.getElementById('saveRecapModelsBtn');
const recapSaveStatusMsg = document.getElementById('recapSaveStatusMsg');

const recapFileInput = document.getElementById('recapFileInput');
const recapFileDropzone = document.getElementById('recapFileDropzone');
const recapFileMeta = document.getElementById('recapFileMeta');

const recapLangSelect = document.getElementById('recapLangSelect');
const recapMaxRetriesInput = document.getElementById('recapMaxRetries');
const recapTimeoutSecInput = document.getElementById('recapTimeoutSec');
const recapRewriteLevelSelect = document.getElementById('recapRewriteLevel');
const clearRecapBtn = document.getElementById('clearRecapBtn');
const generateRecapBtn = document.getElementById('generateRecapBtn');
const stopRecapBtn = document.getElementById('stopRecapBtn');

const recapProgressPanel = document.getElementById('recapProgressPanel');
const recapStatusBadge = document.getElementById('recapStatusBadge');
const recapLogBox = document.getElementById('recapLogBox');

const recapDoneBadge = document.getElementById('recapDoneBadge');
const recapFormatRecapBtn = document.getElementById('recapFormatRecapBtn');
const recapFormatTitlesBtn = document.getElementById('recapFormatTitlesBtn');
const recapFormatCleanBtn = document.getElementById('recapFormatCleanBtn');
const recapFormatMmBtn = document.getElementById('recapFormatMmBtn');
const copyRecapBtn = document.getElementById('copyRecapBtn');
const downloadRecapBtn = document.getElementById('downloadRecapBtn');
const recapOutput = document.getElementById('recapOutput');
const recapOutputMeta = document.getElementById('recapOutputMeta');
const sendRecapToTtsBtn = document.getElementById('sendRecapToTtsBtn');

// ---- Recap-only state ----
const LS_RECAP_MODELS = 'neoyangon_recap_models';
const LS_RECAP_MODEL_IDX = 'neoyangon_recap_model_idx';

// Same caveat as the other default lists — current, GA Gemini model IDs as of this
// writing; edit via the "Recap Model List" box in the UI if one 404s for your key.
const DEFAULT_RECAP_MODELS = [
    "gemini-3.6-flash",
    "gemini-3.5-flash"
];

let selectedRecapFile = null;
let isRecapProcessing = false;
let recapAborted = false;
let activeRecapControllers = [];
let currentRecapResult = null; // parsed Gemini object + sourceFileName
let activeRecapFormat = 'recap';

// =============================================================
// Recap model list (own rotation pointer, shares Gemini keys)
// =============================================================
function getRecapModels() {
    const stored = safeLsGet(LS_RECAP_MODELS);
    if (stored === null) return DEFAULT_RECAP_MODELS.slice();
    const list = parseListInput(stored);
    return list.length ? list : DEFAULT_RECAP_MODELS.slice();
}

function loadRecapModelsIntoInput() {
    const stored = safeLsGet(LS_RECAP_MODELS);
    recapModelsInput.value = stored ? parseListInput(stored).join('\n') : DEFAULT_RECAP_MODELS.join('\n');
}

saveRecapModelsBtn.addEventListener('click', () => {
    safeLsSet(LS_RECAP_MODELS, recapModelsInput.value.trim());
    setIndex(LS_RECAP_MODEL_IDX, 0, getRecapModels().length);
    recapSaveStatusMsg.textContent = 'သိမ်းပြီးပါပြီ ✓';
    setTimeout(() => { recapSaveStatusMsg.textContent = ''; }, 2500);
});

toggleRecapKeyPanelBtn.addEventListener('click', () => {
    recapKeyPanelBody.classList.toggle('hidden');
    const icon = toggleRecapKeyPanelBtn.querySelector('i');
    icon.classList.toggle('fa-chevron-down');
    icon.classList.toggle('fa-chevron-up');
});

const recapCredentialPicker = makeGeminiCredentialPicker(
    LS_RECAP_MODEL_IDX, getRecapModels,
    'API key မထည့်ရသေးပါ — "Text to Speech" tab ထဲက Key & Model Rotation panel တွင် Gemini API key အနည်းဆုံးတစ်ခု ထည့်ပါ။'
);
function nextRecapCredential() {
    if (getRecapModels().length === 0) throw new Error('Recap processing model list ဗလာဖြစ်နေပါသည်။');
    return recapCredentialPicker.next();
}
function advanceRecapCredential() { return recapCredentialPicker.advance(); }

// =============================================================
// File selection (click, browse, and drag & drop)
// =============================================================
function setSelectedRecapFile(file) {
    if (!file) return;
    selectedRecapFile = file;
    const sizeWarning = getMediaSizeWarning(file.size);
    recapFileMeta.textContent = `${file.name} • ${formatBytes(file.size)}${sizeWarning}`;
    recapFileDropzone.classList.add('border-emerald-500/50');

    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement(file.type.startsWith('video') ? 'video' : 'audio');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
        recapFileMeta.textContent = `${file.name} • ${formatBytes(file.size)} • ${formatTime(probe.duration)}${sizeWarning}`;
        URL.revokeObjectURL(objectUrl);
    };
    probe.onerror = () => URL.revokeObjectURL(objectUrl);
    probe.src = objectUrl;
}

recapFileInput.addEventListener('change', () => setSelectedRecapFile(recapFileInput.files[0]));
recapFileDropzone.addEventListener('click', () => recapFileInput.click());
['dragenter', 'dragover'].forEach(evt => {
    recapFileDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        recapFileDropzone.classList.add('border-cyan-300');
    });
});
['dragleave', 'drop'].forEach(evt => {
    recapFileDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        recapFileDropzone.classList.remove('border-cyan-300');
    });
});
recapFileDropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) setSelectedRecapFile(file);
});

// =============================================================
// Gemini structured JSON-object call: clean + translate + recap + titles
// =============================================================
function extractJsonObject(raw) {
    let cleaned = raw.trim();
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/```\s*$/, '').trim();
    try {
        const parsed = JSON.parse(cleaned);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch (e) { /* fall through to regex extraction */ }

    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
        try {
            const parsed = JSON.parse(match[0]);
            if (parsed && typeof parsed === 'object') return parsed;
        } catch (e) { /* give up below */ }
    }
    throw new Error('JSON object parse failed');
}

// Shared low-level retry/timeout/rotation caller for Recap Studio's two Gemini passes
// below (chunk clean+translate, and the final summary/title pass) — both are single-turn
// JSON-schema requests that only differ in prompt/schema/required-fields/log tag.
async function callRecapGeminiJson(promptText, responseSchema, requiredFields, tag, maxRetries, timeoutSec, onLog) {
    let cred = nextRecapCredential();
    let lastErr;

    for (let attempt = 0; attempt < Math.max(maxRetries, 1); attempt++) {
        if (recapAborted) throw new Error('Stopped by user');

        const controller = new AbortController();
        activeRecapControllers.push(controller);
        const timer = setTimeout(() => controller.abort(), Math.max(timeoutSec, 1) * 1000);

        try {
            if (onLog) onLog(`[${tag}] ${cred.model} ဖြင့် ဆောင်ရွက်နေသည် (attempt ${attempt + 1}/${Math.max(maxRetries, 1)})...`);
            const payload = {
                contents: [{ parts: [{ text: promptText }] }],
                generationConfig: { responseMimeType: "application/json", responseSchema }
            };
            const apiUrl = `https://vpn2-pro.herher650.workers.dev/?https://generativelanguage.googleapis.com/v1beta/models/${cred.model}:generateContent?key=${cred.key}`;

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);

            if (!response.ok) {
                if ([400, 401, 403, 404, 429].includes(response.status)) {
                    if (onLog) onLog(`HTTP ${response.status} — key/model rotating...`, 'warn');
                    const next = advanceRecapCredential();
                    lastErr = new Error(`HTTP ${response.status}`);
                    if (!next) break;
                    cred = next;
                    if (!recapAborted) await sleep(retryBackoffMs(attempt));
                    continue;
                }
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!raw) throw new Error('Empty response from model');

            const obj = extractJsonObject(raw);
            if (requiredFields.some(f => !obj[f])) throw new Error('Incomplete response from model');
            return obj;

        } catch (e) {
            clearTimeout(timer);
            if (e.name === 'AbortError') {
                lastErr = new Error('Timeout');
                if (onLog) onLog(`Timeout (${timeoutSec}s) — retrying...`, 'warn');
            } else {
                lastErr = e;
            }
            const next = advanceRecapCredential();
            if (!next) break;
            cred = next;
        } finally {
            activeRecapControllers = activeRecapControllers.filter(c => c !== controller);
        }
        if (!recapAborted) await sleep(retryBackoffMs(attempt));
    }

    throw lastErr || new Error(`${tag} — retries အားလုံး failed ဖြစ်သွားပါသည်`);
}

// Splits a raw transcript into character-bounded chunks for the clean+translate pass below,
// trying to break on paragraph/sentence boundaries rather than mid-word.
function splitTranscriptIntoChunks(text, maxChars) {
    maxChars = maxChars || 8000;
    const paragraphs = text.split(/\n+/).filter(p => p.trim());
    const chunks = [];
    let current = '';
    paragraphs.forEach(p => {
        const pieces = p.length > maxChars ? (p.match(/[^.!?။\n]+[.!?။]*\s*/g) || [p]) : [p];
        pieces.forEach(piece => {
            if (current && (current.length + piece.length + 1) > maxChars) {
                chunks.push(current.trim());
                current = piece;
            } else {
                current = current ? current + '\n' + piece : piece;
            }
        });
    });
    if (current.trim()) chunks.push(current.trim());
    return chunks.length ? chunks : [text];
}

// Per-request transcript slice for the clean+translate pass. Previously the WHOLE transcript
// was cleaned, translated, summarized, and titled in a single JSON response that had to
// reproduce the full clean+translated transcript verbatim — on a 20-30 min video that could
// exceed the model's output-token limit and fail/truncate. Splitting clean+translate into
// character-bounded chunks keeps each response small regardless of video length; the
// summary/title pass (below) only ever needs to PRODUCE a short summary, not reproduce the
// transcript, so it stays a single call over the (already chunk-cleaned) full text.
const RECAP_CHUNK_CHARS = 8000;

function buildRecapChunkPrompt(chunkText, chunkIndex, totalChunks) {
    const partNote = totalChunks > 1
        ? ` This is PART ${chunkIndex + 1} of ${totalChunks} of one continuous transcript — clean and translate ONLY this part, do not summarize it, and do not add a heading, part label, or any content belonging to another part.`
        : '';
    return `You are a senior Myanmar-language video content editor. You are given a raw speech-to-text transcript segment.${partNote} Perform these two tasks and return ONLY one JSON object (no markdown, no backticks, no explanation) matching exactly this shape:

{
  "cleanTranscript": string,
  "myanmarTranslation": string
}

Task 1 — cleanTranscript: Fix punctuation and casing, remove filler/noise words (um, uh, repeated words), improve readability, but keep the original language and the original meaning exactly — do not summarize or shorten it.

Task 2 — myanmarTranslation: Translate the cleaned transcript into natural, professional, narration-quality Myanmar (Burmese). Translate for meaning and context, never word-for-word. Preserve names, numbers, and facts exactly. Use normal Myanmar sentence punctuation (this is narration prose, not subtitle lines).

Return ONLY the JSON object described above — valid JSON, no trailing commas, no comments.

--- TRANSCRIPT PART START ---
${chunkText}
--- TRANSCRIPT PART END ---`;
}

async function callRecapCleanTranslateChunk(chunkText, chunkIndex, totalChunks, maxRetries, timeoutSec, onLog) {
    const responseSchema = {
        type: "OBJECT",
        properties: { cleanTranscript: { type: "STRING" }, myanmarTranslation: { type: "STRING" } },
        required: ["cleanTranscript", "myanmarTranslation"]
    };
    const tag = totalChunks > 1 ? `CLEAN+TRANSLATE ${chunkIndex + 1}/${totalChunks}` : 'CLEAN+TRANSLATE';
    return callRecapGeminiJson(buildRecapChunkPrompt(chunkText, chunkIndex, totalChunks), responseSchema, ['cleanTranscript', 'myanmarTranslation'], tag, maxRetries, timeoutSec, onLog);
}

function buildRecapSummaryPrompt(cleanTranscriptText, rewriteLevel) {
    const rewriteInstructions = {
        low: 'Keep close to the original meaning and structure; only lightly vary sentence phrasing and word choice where it still reads naturally.',
        medium: 'Restructure sentences, vary vocabulary, and reorder points where it still reads naturally; aim for roughly 30%-40% wording similarity to a literal transcript-based summary while preserving every fact.',
        high: 'Keep only the underlying facts and story beats; rewrite sentence structure, vocabulary, and ordering substantially in a natural human storytelling style; aim for the lowest wording similarity to the original transcript while preserving every fact.'
    };
    const rewriteNote = rewriteInstructions[rewriteLevel] || rewriteInstructions.medium;

    return `You are a senior Myanmar-language video content editor and AI recap producer. You are given the ALREADY-CLEANED full transcript of an uploaded video/audio — do not reproduce it in your output, only summarize/derive from it. Perform ALL of the following tasks and return ONLY one JSON object (no markdown, no backticks, no explanation) matching exactly this shape:

{
  "shortSummary": string,
  "longSummary": string,
  "keyPoints": string[],
  "importantMoments": string[],
  "chapters": [{"title": string, "description": string}],
  "youtubeTitle": string,
  "tiktokTitle": string,
  "facebookTitle": string,
  "seoKeywords": string[]
}

Task 1 — AI Recap (write these in natural Myanmar, since they will be used for a Myanmar-narrated recap video):
- shortSummary: a tight 2-3 sentence hook summary.
- longSummary: a flowing, well-structured narration-ready paragraph (or a few short paragraphs) covering the full story/content, suitable to be read aloud as recap narration.
- keyPoints: 5-8 concise bullet-style key points.
- importantMoments: 3-6 standout highlights/moments worth emphasizing.
- chapters: an ordered story-flow / chapter breakdown, each item a short {title, description} pair covering one stage of the content.

Task 2 — Title Generator (write in natural, catchy Myanmar unless the source content is clearly in English, in which case you may mix in English where it helps SEO):
- youtubeTitle, tiktokTitle, facebookTitle: platform-appropriate catchy titles for this recap video.
- seoKeywords: 6-10 relevant search keywords/hashtags (Myanmar and/or English, whichever fits the topic best).

Task 3 — Copyright-safe rewriting: Apply this to all fields above. Rewrite level = ${rewriteLevel.toUpperCase()}. ${rewriteNote} Never invent facts that are not in the transcript.

Return ONLY the JSON object described above — valid JSON, no trailing commas, no comments.

--- CLEANED TRANSCRIPT START ---
${cleanTranscriptText}
--- CLEANED TRANSCRIPT END ---`;
}

async function callRecapSummary(cleanTranscriptText, rewriteLevel, maxRetries, timeoutSec, onLog) {
    const responseSchema = {
        type: "OBJECT",
        properties: {
            shortSummary: { type: "STRING" },
            longSummary: { type: "STRING" },
            keyPoints: { type: "ARRAY", items: { type: "STRING" } },
            importantMoments: { type: "ARRAY", items: { type: "STRING" } },
            chapters: {
                type: "ARRAY",
                items: {
                    type: "OBJECT",
                    properties: { title: { type: "STRING" }, description: { type: "STRING" } },
                    required: ["title", "description"]
                }
            },
            youtubeTitle: { type: "STRING" },
            tiktokTitle: { type: "STRING" },
            facebookTitle: { type: "STRING" },
            seoKeywords: { type: "ARRAY", items: { type: "STRING" } }
        },
        required: ["shortSummary", "longSummary", "keyPoints", "importantMoments", "chapters", "youtubeTitle", "tiktokTitle", "facebookTitle", "seoKeywords"]
    };
    return callRecapGeminiJson(buildRecapSummaryPrompt(cleanTranscriptText, rewriteLevel), responseSchema, ['shortSummary', 'longSummary'], 'RECAP-SUMMARY', maxRetries, timeoutSec, onLog);
}

// Applies the Global Memory / Glossary find/replace pass to every Myanmar-language field
function applyGlossaryToRecapResult(obj) {
    const g = (s) => applyGlossary(String(s || ''));
    return {
        ...obj,
        myanmarTranslation: g(obj.myanmarTranslation),
        shortSummary: g(obj.shortSummary),
        longSummary: g(obj.longSummary),
        keyPoints: (obj.keyPoints || []).map(g),
        importantMoments: (obj.importantMoments || []).map(g),
        chapters: (obj.chapters || []).map(c => ({ title: g(c.title), description: g(c.description) })),
        youtubeTitle: g(obj.youtubeTitle),
        tiktokTitle: g(obj.tiktokTitle),
        facebookTitle: g(obj.facebookTitle),
        seoKeywords: (obj.seoKeywords || []).map(g)
    };
}

// =============================================================
// Progress / Log helpers
// =============================================================
const logRecap = makeLogger(recapLogBox);

// =============================================================
// Main "ONE CLICK GENERATE" handler
// =============================================================
async function handleGenerateRecap() {
    if (isRecapProcessing) return;

    // Show the progress panel / log box FIRST, before any validation check below — it used
    // to stay hidden (class="hidden" in the HTML) until after these checks passed, so a
    // missing file or missing key just logged an invisible line into a hidden box and the
    // button looked like it did nothing at all. Now every outcome (including validation
    // errors) is visible on screen.
    recapProgressPanel.classList.remove('hidden');
    recapLogBox.innerHTML = '';
    recapDoneBadge.classList.add('hidden');
    recapOutput.value = '';
    recapStatusBadge.textContent = 'CHECKING';

    if (!selectedRecapFile) {
        recapStatusBadge.textContent = 'FAILED';
        logRecap('ERROR: မီဒီယာဖိုင် ရွေးရန်လိုအပ်ပါသည် — ဒီ "AI RECAP STUDIO" tab ပေါ်ရှိ dropzone တွင် ဖိုင်ကို ထပ်မံရွေးပါ (Transcribe tab ကို upload ထားခြင်းက Recap tab ကို ကူးမပေးပါ — tab နှစ်ခုစလုံး ဖိုင်သီးခြားစီ upload ပါလုပ်ရပါမည်)', 'err');
        return;
    }
    if (getTranscribeCredentialPool().length === 0) {
        recapStatusBadge.textContent = 'FAILED';
        logRecap('ERROR: Gladia/Groq/AssemblyAI API key မရှိပါ — "မီဒီယာ → SRT" tab ရဲ့ Key Pool panel တွင် key ထည့်ပြီး SAVE KEYS နှိပ်ထားရန် လိုအပ်ပါသည်', 'err');
        return;
    }
    if (getKeys().length === 0) {
        recapStatusBadge.textContent = 'FAILED';
        logRecap('ERROR: Gemini API key မရှိပါ — "Text to Speech" tab ရဲ့ Key & Model Rotation panel တွင် key ထည့်ပြီး သိမ်းထားရန် လိုအပ်ပါသည်', 'err');
        return;
    }

    isRecapProcessing = true;
    recapAborted = false;
    transcribeAborted = false; // shared flag used by the reused transcription pipeline below

    const language = recapLangSelect.value;
    const maxRetries = Math.max(parseInt(recapMaxRetriesInput.value, 10) || 2, 1);
    const timeoutSec = Math.max(parseInt(recapTimeoutSecInput.value, 10) || 120, 10);
    const rewriteLevel = recapRewriteLevelSelect.value;

    generateRecapBtn.disabled = true;
    generateRecapBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i><span>PROCESSING...</span>';
    stopRecapBtn.disabled = false;
    recapStatusBadge.textContent = 'TRANSCRIBING';

    logRecap(`ဖိုင် "${selectedRecapFile.name}" (${formatBytes(selectedRecapFile.size)}) — ONE CLICK စတင်နေသည်...`);

    try {
        // Step 1 — Transcribe (reuses the Transcribe tab's Gladia/Groq/AssemblyAI key pool + rotation)
        const transcript = await transcribeRecapChunked(selectedRecapFile, language, maxRetries, timeoutSec, (msg, lvl) => logRecap(msg, lvl));
        if (recapAborted || transcribeAborted) throw new Error('Stopped by user');
        if (!transcript.fullText || !transcript.fullText.trim()) throw new Error('Transcript ဗလာဖြစ်နေပါသည် — ဖိုင်ကို ပြန်စစ်ပါ');
        logRecap(`Transcription ပြီးဆုံးပါပြီ ✓ (${transcript.provider.toUpperCase()}, ${transcript.fullText.length} characters)`, 'ok');

        // Step 2 — Gemini: clean + translate, chunked (avoids output-token overflow on long
        // videos — see splitTranscriptIntoChunks / callRecapCleanTranslateChunk above)
        recapStatusBadge.textContent = 'AI PROCESSING';
        const chunks = splitTranscriptIntoChunks(transcript.fullText, RECAP_CHUNK_CHARS);
        logRecap(`Gemini ဖြင့် Clean / မြန်မာဘာသာပြန် စတင်နေသည် (${chunks.length} chunk(s))...`);
        const cleanParts = [];
        const mmParts = [];
        for (let i = 0; i < chunks.length; i++) {
            if (recapAborted) throw new Error('Stopped by user');
            const part = await callRecapCleanTranslateChunk(chunks[i], i, chunks.length, maxRetries, timeoutSec, (msg, lvl) => logRecap(msg, lvl));
            cleanParts.push(part.cleanTranscript.trim());
            mmParts.push(part.myanmarTranslation.trim());
            if (chunks.length > 1) logRecap(`Chunk ${i + 1}/${chunks.length} ပြီးဆုံးပါပြီ ✓`, 'ok');
        }
        const cleanTranscript = cleanParts.join('\n\n');
        const myanmarTranslation = mmParts.join('\n\n');

        // Step 3 — Gemini: summary / key points / chapters / titles (single call — output is
        // always short regardless of source length, so no chunking needed here)
        recapStatusBadge.textContent = 'AI SUMMARIZING';
        logRecap('Gemini ဖြင့် Recap Summary / Title Generation စတင်နေသည်...');
        const summaryObj = await callRecapSummary(cleanTranscript, rewriteLevel, maxRetries, timeoutSec, (msg, lvl) => logRecap(msg, lvl));

        let result = { cleanTranscript, myanmarTranslation, ...summaryObj };
        result = applyGlossaryToRecapResult(result);

        currentRecapResult = { ...result, sourceFileName: selectedRecapFile.name };
        renderRecapOutput();
        recapOutputMeta.textContent = `Source: ${transcript.provider.toUpperCase()} | Chapters: ${(result.chapters || []).length} | Key Points: ${(result.keyPoints || []).length}`;
        recapDoneBadge.classList.remove('hidden');
        recapStatusBadge.textContent = 'DONE';
        logRecap('AI Recap Studio — ONE CLICK ပြီးဆုံးပါပြီ ✓', 'ok');

    } catch (err) {
        console.error('Recap Studio Error:', err);
        recapStatusBadge.textContent = 'FAILED';
        logRecap(`FAILED: ${err.message}`, 'err');
    } finally {
        isRecapProcessing = false;
        generateRecapBtn.disabled = false;
        generateRecapBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles text-yellow-300 text-base"></i><span>ONE CLICK GENERATE</span>';
        stopRecapBtn.disabled = true;
    }
}

function handleStopRecap() {
    recapAborted = true;
    transcribeAborted = true; // also stop the shared transcription pipeline if mid-flight
    activeTranscribeAbortControllers.forEach(c => { try { c.abort(); } catch (e) {} });
    activeTranscribeAbortControllers = [];
    activeRecapControllers.forEach(c => { try { c.abort(); } catch (e) {} });
    activeRecapControllers = [];
    logRecap('ရပ်တန့်ရန် တောင်းဆိုလိုက်ပါသည်...', 'warn');
    stopRecapBtn.disabled = true;
}

clearRecapBtn.addEventListener('click', () => {
    selectedRecapFile = null;
    recapFileInput.value = '';
    recapFileMeta.textContent = 'ဖိုင်ရွေးရန် (.mp4 / .mp3 / .wav / .m4a) — ဒီနေရာသို့ drag & drop လည်းရပါသည်';
    recapFileDropzone.classList.remove('border-emerald-500/50');
    currentRecapResult = null;
    recapOutput.value = '';
    recapOutputMeta.textContent = '';
    recapDoneBadge.classList.add('hidden');
    recapLogBox.innerHTML = '';
    recapProgressPanel.classList.add('hidden');
    recapStatusBadge.textContent = 'IDLE';
});

generateRecapBtn.addEventListener('click', handleGenerateRecap);
stopRecapBtn.addEventListener('click', handleStopRecap);

// =============================================================
// Output format switcher (RECAP / TITLES / CLEAN TXT / MM) + Copy / Download
// =============================================================
function setActiveRecapFormatBtn(fmt) {
    [recapFormatRecapBtn, recapFormatTitlesBtn, recapFormatCleanBtn, recapFormatMmBtn].forEach(btn => {
        btn.className = "px-2 py-1 rounded bg-black/60 text-cyan-400 border border-cyan-500/30";
    });
    const map = { recap: recapFormatRecapBtn, titles: recapFormatTitlesBtn, clean: recapFormatCleanBtn, mm: recapFormatMmBtn };
    map[fmt].className = "px-2 py-1 rounded bg-cyan-500 text-black font-bold";
}

function renderRecapOutput() {
    if (!currentRecapResult) { recapOutput.value = ''; return; }
    const r = currentRecapResult;

    if (activeRecapFormat === 'recap') {
        const keyPoints = (r.keyPoints || []).map(p => `- ${p}`).join('\n');
        const moments = (r.importantMoments || []).map(p => `- ${p}`).join('\n');
        const chapters = (r.chapters || []).map((c, i) => `${i + 1}. ${c.title} — ${c.description}`).join('\n');
        recapOutput.value = `◆ SHORT SUMMARY\n${r.shortSummary || ''}\n\n◆ LONG SUMMARY (Narration Ready)\n${r.longSummary || ''}\n\n◆ KEY POINTS\n${keyPoints}\n\n◆ IMPORTANT MOMENTS\n${moments}\n\n◆ CHAPTER / STORY FLOW BREAKDOWN\n${chapters}`;
    } else if (activeRecapFormat === 'titles') {
        const keywords = (r.seoKeywords || []).join(', ');
        recapOutput.value = `YOUTUBE TITLE:\n${r.youtubeTitle || ''}\n\nTIKTOK TITLE:\n${r.tiktokTitle || ''}\n\nFACEBOOK TITLE:\n${r.facebookTitle || ''}\n\nSEO KEYWORDS:\n${keywords}`;
    } else if (activeRecapFormat === 'clean') {
        recapOutput.value = r.cleanTranscript || '';
    } else {
        recapOutput.value = r.myanmarTranslation || '';
    }
}

recapFormatRecapBtn.addEventListener('click', () => { activeRecapFormat = 'recap'; setActiveRecapFormatBtn('recap'); renderRecapOutput(); });
recapFormatTitlesBtn.addEventListener('click', () => { activeRecapFormat = 'titles'; setActiveRecapFormatBtn('titles'); renderRecapOutput(); });
recapFormatCleanBtn.addEventListener('click', () => { activeRecapFormat = 'clean'; setActiveRecapFormatBtn('clean'); renderRecapOutput(); });
recapFormatMmBtn.addEventListener('click', () => { activeRecapFormat = 'mm'; setActiveRecapFormatBtn('mm'); renderRecapOutput(); });

copyRecapBtn.addEventListener('click', async () => {
    if (!recapOutput.value) return;
    try {
        await navigator.clipboard.writeText(recapOutput.value);
        const original = copyRecapBtn.innerHTML;
        copyRecapBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Copied';
        setTimeout(() => { copyRecapBtn.innerHTML = original; }, 1800);
    } catch (e) {
        recapOutput.select();
        document.execCommand('copy');
    }
});

downloadRecapBtn.addEventListener('click', () => {
    if (!recapOutput.value) return;
    const baseName = (currentRecapResult && currentRecapResult.sourceFileName)
        ? currentRecapResult.sourceFileName.replace(/\.[^./]+$/, '')
        : `recap_${Date.now()}`;
    const suffix = activeRecapFormat === 'recap' ? '_recap' : activeRecapFormat === 'titles' ? '_titles' : activeRecapFormat === 'clean' ? '_clean' : '_myanmar';
    const filename = `${baseName}${suffix}.txt`;

    const blob = new Blob([recapOutput.value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

// =============================================================
// Send the Myanmar recap narration (long summary) straight to the TTS tab
// =============================================================
sendRecapToTtsBtn.addEventListener('click', () => {
    if (!currentRecapResult || !currentRecapResult.longSummary) {
        logRecap('ပထမဆုံး ONE CLICK GENERATE လုပ်ပြီးမှ TTS ကို ပို့နိုင်ပါမည်', 'warn');
        return;
    }
    const fullNarration = currentRecapResult.longSummary;
    const narration = fullNarration.slice(0, 10000);
    const wasTruncated = fullNarration.length > narration.length;
    textInput.value = narration;
    charCount.textContent = narration.length;
    switchToolView('tts');
    if (wasTruncated) {
        setStatus(`⚠ AI RECAP STUDIO မှ Narration စာသား လက်ခံရရှိပါပြီ (10,000 လုံး ကျော်သဖြင့် ${fullNarration.length - narration.length} လုံး ဖြတ်ထားပါသည်)`, 'text-yellow-400');
        logRecap(`သတိပေးချက်: TTS သို့ ပို့သော Narration သည် 10,000 လုံး ကျော်နေသဖြင့် ကျန်ရှိသော ${fullNarration.length - narration.length} လုံးကို ဖြတ်တောက်ထားပါသည်`, 'warn');
    } else {
        setStatus('AI RECAP STUDIO မှ Narration စာသား လက်ခံရရှိပါပြီ', 'text-emerald-400');
    }
});

// =============================================================
// Recap Studio module init
// =============================================================
window.addEventListener('DOMContentLoaded', () => {
    loadRecapModelsIntoInput();
    setActiveRecapFormatBtn('recap');
});


// Max whole-chunk retry rounds before a chunk is marked FAILED (instead of retrying forever and burning quota).
const MAX_CHUNK_ROUNDS = 5;

// After AI TIMESTAMP FIX / AI SRT FORMAT the SRT changes — keep TXT/JSON tabs in sync with it.
function refreshTranscribeDerived(previousCueCount) {
    if (!currentTranscribeResult) return;
    const subs = parseSrt(currentTranscribeResult.srt);
    currentTranscribeResult.fullText = subs.map(x => x.textLines.join(' ')).join('\n');
    try {
        const j = JSON.parse(currentTranscribeResult.jsonStr);
        j.cues = subs.length;
        j.note = String(j.note || '').replace(/ \(\+ AI post-process\)$/, '') + ' (+ AI post-process)';
        currentTranscribeResult.jsonStr = JSON.stringify(j, null, 2);
    } catch (e) { /* jsonStr wasn't JSON — leave it */ }
    if (previousCueCount && subs.length !== previousCueCount) {
        logTranscribe(`သတိပေးချက်: cue အရေအတွက် ${previousCueCount} → ${subs.length} ပြောင်းသွားသည်`, 'warn');
    }
}


// B8 + B9: cut chunks at the quietest point near each target boundary (±5s, never mid-speech
// if a pause exists), merge a too-short last chunk into the previous one, and flag chunks
// containing no speech at all so workers skip them. Falls back to fixed-length chunks on error.
function buildSmartTimeChunks(audioBuffer, chunkSizeSec, onLog, envIn) {
    const total = audioBuffer.duration;
    const fixed = buildTimeChunks(total, chunkSizeSec);
    if (fixed.length <= 1) return fixed;
    try {
        const env = envIn || computeSpeechEnvelope(audioBuffer, null);
        const hop = env.hopSec;
        const win = Math.min(8, chunkSizeSec * 0.2);
        const cuts = [0];
        for (let t = chunkSizeSec; t < total - 5; t += chunkSizeSec) {
            const target = Math.max(t, cuts[cuts.length - 1] + chunkSizeSec * 0.5);
            let best = target, bestDist = Infinity;
            let minE = Infinity, minC = null;
            for (let c = target - win; c <= target + win; c += hop) {
                if (c <= cuts[cuts.length - 1] + 1 || c >= total - 1) continue;
                const f = env.frameAtTime(c);
                if (!env.isSpeechAtFrame(f)) {
                    if (Math.abs(c - target) < bestDist) { best = c; bestDist = Math.abs(c - target); }
                } else if (bestDist === Infinity) {
                    // no real pause found (yet): remember the quietest ~100ms stretch as a fallback cut
                    let e = 0;
                    for (let k = f - 2; k <= f + 2; k++) e += env.rmsAt(k);
                    if (e < minE) { minE = e; minC = c; }
                }
            }
            // never hard-cut at the nominal time in the middle of a word if a quieter point exists
            if (bestDist === Infinity && minC !== null) best = minC;
            cuts.push(best);
            t = best; // next target = best + chunkSizeSec (the loop adds chunkSizeSec)
        }
        cuts.push(total);
        const chunks = [];
        for (let i = 0; i < cuts.length - 1; i++) chunks.push({ start: cuts[i], end: cuts[i + 1] });
        if (chunks.length > 1 && chunks[chunks.length - 1].end - chunks[chunks.length - 1].start < 5) {
            const last = chunks.pop();
            chunks[chunks.length - 1].end = last.end;
        }
        let anySpeech = false;
        chunks.forEach(c => {
            const f0 = env.frameAtTime(c.start), f1 = env.frameAtTime(c.end);
            c.hasSpeech = false;
            for (let f = f0; f <= f1; f++) if (env.isSpeechAtFrame(f)) { c.hasSpeech = true; break; }
            if (c.hasSpeech) anySpeech = true;
        });
        // If the detector found no speech anywhere (very quiet file), don't skip anything.
        if (anySpeech) chunks.forEach(c => { c.silent = !c.hasSpeech; });
        return chunks;
    } catch (e) {
        if (onLog) onLog(`Smart chunking မရပါ (${e.message}) — အချိန်အတိုင်း ဖြတ်မည်`, 'warn');
        return fixed;
    }
}


// B10: sanity-check merged chunk output — sort by start time, drop cues that start past the
// end of the media or have no positive length, clamp ends to the media duration, and drop
// loop-hallucination runs (same text 3+ times in a row — only the first is kept).
// Mutates the array in place.
function validateMergedSubs(subs, durationSec, onLog) {
    const toMs = (s) => {
        const p = String(s.timeLine).split('-->').map(x => x.trim());
        return p.length === 2 ? [parseSrtTimestampToMs(p[0]), parseSrtTimestampToMs(p[1])] : [null, null];
    };
    const maxMs = Math.round((durationSec + 1) * 1000);
    let outOfRange = 0, invalid = 0, repeats = 0;
    const rows = [];
    subs.forEach(s => {
        const [a, b] = toMs(s);
        if (a === null || b === null || b <= a) { invalid++; return; }
        if (a > maxMs) { outOfRange++; return; }
        rows.push({ s, a, b: Math.min(b, maxMs) });
    });
    rows.sort((x, y) => x.a - y.a);
    const kept = [];
    let run = 0, lastText = null;
    rows.forEach(r => {
        const text = r.s.textLines.join(' ').trim().toLowerCase();
        run = (text && text === lastText) ? run + 1 : 1;
        lastText = text;
        if (run >= 3) { repeats++; return; }
        r.s.timeLine = `${formatSrtTimestamp(r.a / 1000)} --> ${formatSrtTimestamp(r.b / 1000)}`;
        kept.push(r.s);
    });
    const dropped = invalid + outOfRange + repeats;
    if (dropped > 0 && onLog) {
        onLog(`Output စစ်ဆေးမှု: cue ${dropped} ခု ဖယ်လိုက်သည် (timestamp မမှန် ${invalid}, media အရှည်ကျော် ${outOfRange}, ထပ်ခါထပ်ခါ ${repeats})`, 'warn');
    }
    subs.splice(0, subs.length, ...kept);
}

// B11: WAVEFORM FIX — no API call. Decodes the selected media locally and snaps every cue of the
// current SRT onto real speech onset/offset (same pass WAVEFORM SYNC runs after transcribing).
async function handleWaveformFix() {
    if (!currentTranscribeResult || !currentTranscribeResult.srt) {
        logTranscribe('WAVEFORM FIX: SRT မရှိသေးပါ — အရင် transcribe လုပ်ပါ (သို့) SRT ထည့်ပါ', 'warn');
        return;
    }
    if (!selectedMediaFile) {
        logTranscribe('WAVEFORM FIX: media ဖိုင် ရွေးထားရန် လိုပါသည်', 'warn');
        return;
    }
    if (isTranscribing) { logTranscribe('အခြား transcribe/AI အလုပ်တစ်ခု လုပ်နေဆဲ ဖြစ်ပါသည် — ပြီးမှ ထပ်နှိပ်ပါ', 'warn'); return; }
    isTranscribing = true;
    waveformFixBtn.disabled = true;
    waveformFixBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> SYNCING...';
    try {
        logTranscribe('WAVEFORM FIX: media ကို decode လုပ်နေသည်...');
        const audioBuffer = await decodeMediaToAudioBuffer(selectedMediaFile, mediaDecodeLogger);
        const envelope = computeSpeechEnvelope(audioBuffer, (m, l) => logTranscribe(m, l));
        const subs = parseSrt(currentTranscribeResult.srt);
        const refined = refineCueTimingsWithEnvelope(subs, envelope, (m, l) => logTranscribe(m, l));
        currentTranscribeResult.srt = rebuildSrt(refined);
        refreshTranscribeDerived(subs.length);
        renderTranscribeOutput();
        logTranscribe('WAVEFORM FIX ပြီးဆုံးပါပြီ ✓ (API မသုံးပါ)', 'ok');
    } catch (err) {
        logTranscribe(`WAVEFORM FIX FAILED: ${err.message}`, 'err');
    } finally {
        isTranscribing = false;
        waveformFixBtn.disabled = false;
        waveformFixBtn.innerHTML = '<i class="fa-solid fa-wave-square"></i> WAVEFORM FIX';
    }
}
const waveformFixBtn = document.getElementById('waveformFixBtn');
if (waveformFixBtn) waveformFixBtn.addEventListener('click', handleWaveformFix);


// B15: Recap's transcription step now uses the same chunked pipeline as the Transcribe tab
// (browser decode -> small 16kHz WAV chunks -> worker pool across the Gladia/Groq/AssemblyAI
// keys), so a big file no longer hits per-provider upload limits (e.g. Groq 25MB).
// Chunk Size / Workers are read from the Transcribe tab's controls. If the browser can't
// decode the file (unsupported codec), it falls back to the old whole-file path.
async function transcribeRecapChunked(file, language, maxRetries, timeoutSec, onLog) {
    let audioBuffer;
    try {
        onLog('Media ကို browser ထဲမှာ decode လုပ်နေသည် (chunked transcription)...');
        audioBuffer = await decodeMediaToAudioBuffer(file);
    } catch (e) {
        onLog(`Decode မရပါ (${e.message}) — ဖိုင်တစ်ခုလုံးကို provider ဆီ တိုက်ရိုက်ပို့ပါမည်`, 'warn');
        return transcribeMediaWithRotation(file, language, maxRetries, timeoutSec, onLog);
    }
    const chunkSizeSec = Math.max(parseInt(transcribeChunkSizeInput.value, 10) || 60, 15);
    const workerCount = Math.max(parseInt(transcribeWorkerCountInput.value, 10) || 3, 1);
    const { srt, providerCounts } = await transcribeMediaWithWorkers(audioBuffer, chunkSizeSec, workerCount, language, maxRetries, timeoutSec, onLog, false);
    const subs = srt ? parseSrt(srt) : [];
    const provider = Object.entries(providerCounts).map(([p, c]) => `${p}:${c}`).join(' ') || 'n/a';
    return { fullText: subs.map(x => x.textLines.join(' ')).join('\n'), provider };
}


// B12: Provider Order. 'auto' keeps the round-robin pool above. Choosing a provider makes it the
// PRIMARY for every chunk (its keys still rotate between chunks) and only falls back to the other
// providers' keys when every primary key has failed for that chunk — so a transcript is
// segmented by one engine instead of a Gladia/Groq/AssemblyAI mix.
const LS_TRANSCRIBE_PROVIDER_ORDER = 'neoyangon_transcribe_provider_order';
let primaryKeyCounter = 0;
function getProviderOrder() { return safeLsGet(LS_TRANSCRIBE_PROVIDER_ORDER) || 'auto'; }

async function transcribeChunkOrdered(chunkFile, language, maxRetries, timeoutSec, onLog, pool, order) {
    const primary = pool.filter(c => c.provider === order);
    const fallback = pool.filter(c => c.provider !== order);
    const start = primaryKeyCounter++ % primary.length;
    const sequence = primary.slice(start).concat(primary.slice(0, start), fallback);
    const rounds = Math.max(maxRetries, 1);
    const totalAttempts = Math.min(sequence.length * rounds, 15);
    let lastErr;
    for (let attempt = 0; attempt < totalAttempts; attempt++) {
        if (transcribeAborted) throw new Error('Stopped by user');
        const cred = sequence[attempt % sequence.length];
        const tag = cred.provider === order ? 'PRIMARY' : 'FALLBACK';
        onLog(`[${cred.provider.toUpperCase()} ${tag}] chunk attempt ${attempt + 1}/${totalAttempts}...`);
        try {
            const result = await callProviderTranscribe(cred, chunkFile, language, timeoutSec, onLog);
            return { ...result, provider: cred.provider };
        } catch (e) {
            lastErr = e;
            onLog(`[${cred.provider.toUpperCase()}] chunk error: ${e.message}`, 'err');
            if (transcribeAborted) throw new Error('Stopped by user');
            await sleep(retryBackoffMs(attempt));
        }
    }
    throw lastErr || new Error('Providers အားလုံး failed ဖြစ်သွားပါသည် (chunk)');
}

const transcribeProviderOrderSelect = document.getElementById('transcribeProviderOrder');
if (transcribeProviderOrderSelect) {
    transcribeProviderOrderSelect.addEventListener('change', () => safeLsSet(LS_TRANSCRIBE_PROVIDER_ORDER, transcribeProviderOrderSelect.value));
    window.addEventListener('DOMContentLoaded', () => { transcribeProviderOrderSelect.value = getProviderOrder(); });
}

// Text-to-Speech tab: Edge Worker URL + Chunk Size / Workers / Timeout / Max Retries (saved in this browser)
(function initTtsSettings() {
    [['ttsChunkSize', 'neoyangon_tts_chunk', 1200], ['ttsWorkers', 'neoyangon_tts_workers', 3], ['ttsTimeout', 'neoyangon_tts_timeout', 60], ['ttsRetries', 'neoyangon_tts_retries', 3]].forEach(([id, k, d]) => {
        const el = document.getElementById(id); if (!el) return;
        el.value = safeLsGet(k) || d; el.addEventListener('change', () => safeLsSet(k, el.value));
    });
    const u = document.getElementById('ttsEdgeUrl');
    if (u) { u.value = safeLsGet(LS_EDGE_URL) || ''; u.addEventListener('change', () => safeLsSet(LS_EDGE_URL, u.value.trim())); }
})();
