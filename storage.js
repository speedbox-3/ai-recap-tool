// ============================================================================
// storage.js — Persistent Storage Manager for Movie Recap Tool
// Handles Safe LocalStorage, IndexedDB (Projects, Autosave, Fonts, History),
// JSON Project Backup Export/Import, and Storage Quota Estimation.
// ============================================================================
(function (global) {
  'use strict';

  const DB_NAME = 'MovieRecapStudioDB';
  const DB_VERSION = 2;
  const STORES = {
    PROJECTS: 'projects',
    AUTOSAVE: 'autosave',
    FONTS: 'fonts',
    HISTORY: 'history'
  };

  const LS_PREFIX = 'mrt_';
  const KEY_MAP = {
    groq: 'neoyangon_groq_keys',
    assembly: 'neoyangon_assembly_keys',
    gladia: 'neoyangon_gladia_keys',
    gemini: 'neoyangon_gemini_keys',
    edgeUrl: 'neoyangon_edge_tts_url'
  };

  // ---------------- 1. Safe LocalStorage Helpers ----------------
  function safeLsGet(key, fallback = '') {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch {
      return fallback;
    }
  }

  function safeLsSet(key, val) {
    try {
      localStorage.setItem(key, String(val));
      return true;
    } catch {
      return false;
    }
  }

  function safeLsRemove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  function getJson(key, fallback = null) {
    try {
      const raw = safeLsGet(key, '');
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function setJson(key, obj) {
    try {
      return safeLsSet(key, JSON.stringify(obj));
    } catch {
      return false;
    }
  }

  // ---------------- 2. API Keys & Preferences ----------------
  function getApiKeys() {
    return {
      groq: safeLsGet(KEY_MAP.groq, ''),
      assembly: safeLsGet(KEY_MAP.assembly, ''),
      gladia: safeLsGet(KEY_MAP.gladia, ''),
      gemini: safeLsGet(KEY_MAP.gemini, ''),
      edgeUrl: safeLsGet(KEY_MAP.edgeUrl, '')
    };
  }

  function saveApiKeys(keys = {}) {
    Object.entries(KEY_MAP).forEach(([k, lsKey]) => {
      if (keys[k] !== undefined) safeLsSet(lsKey, String(keys[k]).trim());
    });
  }

  function clearApiKeys() {
    Object.values(KEY_MAP).forEach(safeLsRemove);
  }

  function getPrefs(defaults = {}) {
    return Object.assign({}, defaults, getJson(LS_PREFIX + 'prefs', {}));
  }

  function savePrefs(patch = {}) {
    const next = Object.assign(getPrefs(), patch);
    setJson(LS_PREFIX + 'prefs', next);
    return next;
  }

  // ---------------- 3. IndexedDB Core ----------------
  let _dbPromise = null;

  function openDB() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in global)) {
        reject(new Error('IndexedDB not supported'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORES.PROJECTS)) {
          db.createObjectStore(STORES.PROJECTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.AUTOSAVE)) {
          db.createObjectStore(STORES.AUTOSAVE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.FONTS)) {
          db.createObjectStore(STORES.FONTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.HISTORY)) {
          db.createObjectStore(STORES.HISTORY, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        _dbPromise = null;
        reject(req.error || new Error('Failed to open IndexedDB'));
      };
    });
    return _dbPromise;
  }

  async function dbRun(storeName, mode, fn) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let req;
      try {
        req = fn(store);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    });
  }

  // ---------------- 4. Projects CRUD & Size Guards ----------------
  const MAX_BLOB_BYTES = 250 * 1024 * 1024; // 250 MB safety limit per media blob

  function trimBlob(blob) {
    if (!blob || !(blob instanceof Blob)) return null;
    return blob.size <= MAX_BLOB_BYTES ? blob : null;
  }

  async function saveProject(project) {
    const record = {
      id: project.id || Date.now(),
      name: String(project.name || 'Recap_Project'),
      date: project.date || new Date().toLocaleString(),
      updatedAt: Date.now(),
      dur: Number(project.dur) || 0,
      w: Number(project.w) || 0,
      h: Number(project.h) || 0,
      step: Number(project.step) || 1,
      subs: Array.isArray(project.subs) ? project.subs : [],
      cues: Array.isArray(project.cues) ? project.cues : [],
      plan: Array.isArray(project.plan) ? project.plan : [],
      settings: project.settings || {},
      thumb: project.thumb || '',
      srcBlob: trimBlob(project.srcBlob),
      voBlob: trimBlob(project.voBlob),
      outBlob: trimBlob(project.outBlob)
    };
    await dbRun(STORES.PROJECTS, 'readwrite', s => s.put(record));
    return record;
  }

  async function getProject(id) {
    return dbRun(STORES.PROJECTS, 'readonly', s => s.get(id));
  }

  async function listProjects() {
    const all = await dbRun(STORES.PROJECTS, 'readonly', s => s.getAll());
    return (all || []).sort((a, b) => (b.updatedAt || b.id) - (a.updatedAt || a.id));
  }

  async function deleteProject(id) {
    await dbRun(STORES.PROJECTS, 'readwrite', s => s.delete(id));
  }

  // ---------------- 5. Auto-Save Draft ----------------
  async function saveDraft(draft) {
    const rec = Object.assign({}, draft, { id: 'current_draft', updatedAt: Date.now() });
    await dbRun(STORES.AUTOSAVE, 'readwrite', s => s.put(rec));
    return rec;
  }

  async function loadDraft() {
    return dbRun(STORES.AUTOSAVE, 'readonly', s => s.get('current_draft'));
  }

  async function clearDraft() {
    return dbRun(STORES.AUTOSAVE, 'readwrite', s => s.delete('current_draft'));
  }

  // ---------------- 6. Custom Fonts Storage ----------------
  async function saveFont(id, name, arrayBuffer) {
    await dbRun(STORES.FONTS, 'readwrite', s => s.put({ id, name, buf: arrayBuffer, addedAt: Date.now() }));
  }

  async function listFonts() {
    return (await dbRun(STORES.FONTS, 'readonly', s => s.getAll())) || [];
  }

  async function deleteFont(id) {
    await dbRun(STORES.FONTS, 'readwrite', s => s.delete(id));
  }

  // ---------------- 7. Activity History ----------------
  async function addHistory(action, meta = '') {
    const entry = {
      id: Date.now() + Math.random(),
      action: String(action || ''),
      meta: String(meta || ''),
      time: new Date().toLocaleTimeString(),
      createdAt: Date.now()
    };
    await dbRun(STORES.HISTORY, 'readwrite', s => s.put(entry));
    // Keep latest 60 items
    const all = await listHistory();
    if (all.length > 60) {
      const old = all.slice(60);
      await dbRun(STORES.HISTORY, 'readwrite', s => {
        old.forEach(item => s.delete(item.id));
      });
    }
    return entry;
  }

  async function listHistory() {
    const all = await dbRun(STORES.HISTORY, 'readonly', s => s.getAll());
    return (all || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  async function clearHistory() {
    await dbRun(STORES.HISTORY, 'readwrite', s => s.clear());
  }

  // ---------------- 8. Project Backup Export / Import & Quota ----------------
  function exportProjectJson(project) {
    const clean = {
      app: 'MovieRecapTool',
      version: 1,
      exportedAt: new Date().toISOString(),
      name: project.name || 'Recap_Project',
      dur: project.dur || 0,
      subs: project.subs || [],
      cues: project.cues || [],
      plan: project.plan || [],
      settings: project.settings || {}
    };
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${clean.name.replace(/[^\w.-]+/g, '_')}.recap.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 30000);
  }

  async function importProjectJson(file) {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || (!Array.isArray(data.subs) && !Array.isArray(data.cues))) {
      throw new Error('Invalid .recap.json project file');
    }
    return saveProject({
      id: Date.now(),
      name: data.name || file.name.replace(/\.recap\.json$/i, ''),
      dur: data.dur || 0,
      subs: data.subs || [],
      cues: data.cues || [],
      plan: data.plan || [],
      settings: data.settings || {}
    });
  }

  async function getStorageEstimate() {
    if (!navigator.storage || typeof navigator.storage.estimate !== 'function') {
      return { usedMB: 0, quotaMB: 0, pct: 0 };
    }
    try {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      const usedMB = +(usage / 1048576).toFixed(1);
      const quotaMB = +(quota / 1048576).toFixed(1);
      const pct = quota > 0 ? Math.round((usage / quota) * 100) : 0;
      return { usedMB, quotaMB, pct };
    } catch {
      return { usedMB: 0, quotaMB: 0, pct: 0 };
    }
  }

  // ---------------- Public Export & Compatibility ----------------
  global.safeLsGet = global.safeLsGet || safeLsGet;
  global.safeLsSet = global.safeLsSet || safeLsSet;

  global.RecapStorage = {
    safeLsGet,
    safeLsSet,
    safeLsRemove,
    getJson,
    setJson,
    getApiKeys,
    saveApiKeys,
    clearApiKeys,
    getPrefs,
    savePrefs,
    openDB,
    saveProject,
    getProject,
    listProjects,
    deleteProject,
    saveDraft,
    loadDraft,
    clearDraft,
    saveFont,
    listFonts,
    deleteFont,
    addHistory,
    listHistory,
    clearHistory,
    exportProjectJson,
    importProjectJson,
    getStorageEstimate
  };

  // Optional History2 bridge if host modules look for it
  global.History2 = global.History2 || {
    add: saveProject,
    list: listProjects,
    remove: deleteProject,
    recapDirty: () => {
      if (global.RecapStudio && typeof global.RecapStudio.snapshot === 'function') {
        global.RecapStudio.snapshot().then(rec => { if (rec) saveDraft(rec).catch(() => {}); }).catch(() => {});
      }
    }
  };
})(window);