// ============================================================================
// ui.js — Centralized UI Controller, Navigation, Theme, Shortcuts & PWA Install
// Pairs seamlessly with index.html, storage.js, history.js & recap-studio.js
// ============================================================================
(function (global) {
  'use strict';

  const $ = id => document.getElementById(id);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const STEP_NAMES = ['Video Import', 'Transcription', 'Translation', 'Voice Over', 'Render'];

  const I18N = {
    Myanmar: {
      heroSub: 'One Click • Auto Recap • Full Dub — သင့်ဗီဒီယိုကို မြန်မာ Recap ဗီဒီယိုအဖြစ် ဖန်တီးပါ',
      step1: 'Video Import',
      step2: 'Transcription',
      step3: 'Translation',
      step4: 'Voice Over',
      step5: 'Render'
    },
    English: {
      heroSub: 'One Click • Auto Recap • Full Dub — Turn Your Video into a Short & Engaging Recap',
      step1: 'Video Import',
      step2: 'Transcription',
      step3: 'Translation',
      step4: 'Voice Over',
      step5: 'Render'
    }
  };

  // Preserve existing App state if inline script already initialized it
  global.App = Object.assign({
    step: 1,
    file: null,
    url: '',
    dur: 0,
    w: 0,
    h: 0,
    subs: [],
    mixedAudio: null,
    cues: [],
    plan: [],
    txEngine: 'auto',
    tlMode: 'auto',
    promptStyle: 'translate',
    renderSettings: { ratio: '16:9', size: '720', quality: 'balanced', fill: 'blur', look: 'none' }
  }, global.App || {});

  const KEY_STORAGE = {
    neoyangon_groq_keys: 'keyGroq',
    neoyangon_assembly_keys: 'keyAssembly',
    neoyangon_gladia_keys: 'keyGladia',
    neoyangon_gemini_keys: 'keyGemini',
    neoyangon_edge_tts_url: 'keyEdgeUrl'
  };

  let _toastTimer = 0;
  let _pgHideTimer = 0;
  let _deferredPrompt = null;

  const UI = {
    log(msg) {
      const box = $('appLog');
      if (!box) return;
      const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      box.textContent += `\n[${ts}] ${msg}`;
      box.scrollTop = box.scrollHeight;
    },

    clearLog() {
      const box = $('appLog');
      if (box) box.textContent = '🎬 Log cleared.';
    },

    toast(msg, duration = 2600) {
      const t = $('toast');
      if (!t) return;
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(_toastTimer);
      _toastTimer = setTimeout(() => t.classList.remove('show'), duration);
    },

    prog(label, p, detail = '') {
      const card = $('globalPg');
      if (!card) return;
      clearTimeout(_pgHideTimer);
      card.hidden = false;
      card.style.borderColor = 'var(--blue)';
      if (label !== null && label !== undefined) $('pgLabel').textContent = label;
      $('pgDetail').textContent = detail;
      const pct = p == null ? 50 : Math.round(Math.max(0, Math.min(1, p)) * 100);
      $('pgPct').textContent = p == null ? '...' : `${pct}%`;
      $('pgBar').style.width = `${pct}%`;
      if (p >= 1) {
        card.style.borderColor = 'var(--green)';
        _pgHideTimer = setTimeout(() => { card.hidden = true; }, 2200);
      }
    },

    failProg(label, detail) {
      const card = $('globalPg');
      if (!card) return;
      clearTimeout(_pgHideTimer);
      card.hidden = false;
      card.style.borderColor = 'var(--red)';
      $('pgLabel').textContent = label || 'Error';
      $('pgPct').textContent = '!';
      $('pgBar').style.width = '0%';
      $('pgDetail').textContent = detail || '';
      _pgHideTimer = setTimeout(() => { card.hidden = true; }, 4500);
    },

    toggleSidebar(force) {
      const s = $('sidebar'), b = $('backdrop');
      if (!s || !b) return;
      const open = force !== undefined ? force : !s.classList.contains('open');
      s.classList.toggle('open', open);
      b.classList.toggle('show', open);
    },

    switchView(name) {
      ['studio', 'projects', 'history', 'settings'].forEach(v => {
        const el = $('view-' + v);
        if (el) el.hidden = v !== name;
      });
      $$('.nav-item').forEach(el => {
        const active = el.dataset.nav === name || (name === 'studio' && el.dataset.nav === String(global.App.step));
        el.classList.toggle('active', active);
      });
      this.toggleSidebar(false);
      if (name === 'projects' && global.History2?.refresh) global.History2.refresh();
      if (name === 'settings') updateKeyBadges();
    },

    goStep(n) {
      const step = Math.max(1, Math.min(5, Number(n) || 1));
      this.switchView('studio');
      global.App.step = step;

      for (let i = 1; i <= 5; i++) {
        const sec = $('step-' + i);
        if (sec) sec.hidden = i !== step;
        const node = document.querySelector(`.snode[data-s="${i}"]`);
        if (node) {
          node.classList.toggle('active', i === step);
          const st = $('sst-' + i);
          if (st && !node.classList.contains('done')) {
            st.textContent = i === step ? 'Active' : 'Pending';
          }
        }
      }

      $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.nav === String(step)));
      if (step === 5 && typeof global.drawRenderPreview === 'function') global.drawRenderPreview();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    },

    markStep(n, meta, clock) {
      const node = document.querySelector(`.snode[data-s="${n}"]`);
      if (!node) return;
      node.classList.add('done');
      if (meta && $('smeta-' + n)) $('smeta-' + n).textContent = meta;
      if ($('sst-' + n)) $('sst-' + n).textContent = clock ? `⏱ ${clock}` : '✓ Done';
    },

    resetSteps() {
      for (let i = 1; i <= 5; i++) {
        const node = document.querySelector(`.snode[data-s="${i}"]`);
        if (node) node.classList.remove('done');
        if ($('sst-' + i)) $('sst-' + i).textContent = i === global.App.step ? 'Active' : 'Pending';
      }
      this.goStep(1);
    },

    switchSrtView(mode, btn) {
      if (btn && btn.parentElement) {
        btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
      }
      if ($('segs2List')) $('segs2List').hidden = mode !== 'cues';
      if ($('srtRawBox')) $('srtRawBox').hidden = mode !== 'raw';
    },

    setTlMode(mode) {
      global.App.tlMode = mode;
      $$('#tlModeTabs button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
      if ($('tlAutoBox')) $('tlAutoBox').hidden = mode !== 'auto';
      if ($('tlManualBox')) $('tlManualBox').hidden = mode !== 'manual';
    },

    setR5Tab(tab, btn) {
      if (btn && btn.parentElement) {
        btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
      }
      if ($('r5RenderPanel')) $('r5RenderPanel').hidden = tab !== 'render';
      if ($('r5SrtEditPanel')) $('r5SrtEditPanel').hidden = tab !== 'srtedit';
    },

    setLanguage(lang) {
      const dict = I18N[lang] || I18N.Myanmar;
      const heroP = document.querySelector('.hero p');
      if (heroP) heroP.textContent = dict.heroSub;
      try { localStorage.setItem('mrt_ui_lang', lang); } catch {}
      this.toast(`Language: ${lang}`);
    },

    toggleTheme() {
      const html = document.documentElement;
      const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      html.setAttribute('data-theme', next);
      try { localStorage.setItem('mrt_theme', next); } catch {}
      const btn = $('uiThemeBtn');
      if (btn) btn.innerHTML = `<i class="fa-solid fa-${next === 'dark' ? 'moon' : 'sun'}"></i> ${next === 'dark' ? 'Dark' : 'Light'}`;
    },

    openVoiceSheet() {
      if (global.TtsVoicePicker && typeof global.TtsVoicePicker.open === 'function') {
        return global.TtsVoicePicker.open();
      }
      const list = $('vpList'), sel = $('voVoice'), sheet = $('vpSheet');
      if (!list || !sel || !sheet) return;
      list.innerHTML = [...sel.options].map(o => `
        <div class="vp-row ${o.value === sel.value ? 'on' : ''}" onclick="UI.pickVoice('${o.value}','${o.textContent.replace(/'/g, '')}')">
          <b>${o.textContent}</b>
        </div>
      `).join('');
      sheet.hidden = false;
    },

    pickVoice(val, label) {
      if ($('voVoice')) $('voVoice').value = val;
      if ($('vpLabel')) $('vpLabel').textContent = label;
      if ($('vpSheet')) $('vpSheet').hidden = true;
      this.toast('Voice: ' + label);
    },

    closeVoiceSheet() {
      if (global.TtsVoicePicker && typeof global.TtsVoicePicker.close === 'function') {
        return global.TtsVoicePicker.close();
      }
      if ($('vpSheet')) $('vpSheet').hidden = true;
    },

    saveKeys() {
      Object.entries(KEY_STORAGE).forEach(([lsKey, id]) => {
        const el = $(id);
        if (!el) return;
        try { localStorage.setItem(lsKey, el.value.trim()); } catch {}
      });
      updateKeyBadges();
      this.toast('API Keys saved!');
      this.log('✓ API Keys updated.');
    },

    loadKeys() {
      Object.entries(KEY_STORAGE).forEach(([lsKey, id]) => {
        const el = $(id);
        if (!el) return;
        try { el.value = localStorage.getItem(lsKey) || ''; } catch {}
      });
      updateKeyBadges();
    },

    clearKeys() {
      Object.keys(KEY_STORAGE).forEach(k => { try { localStorage.removeItem(k); } catch {} });
      this.loadKeys();
      this.toast('API Keys cleared');
    }
  };

  // Preserve any external methods attached later (e.g., tts-voice-picker)
  global.UI = Object.assign(UI, global.UI || {});
  Object.assign(global.UI, UI);

  // ---------------- Key Count Badges & Topbar Extras ----------------
  function updateKeyBadges() {
    let badge = $('uiKeyCountBadge');
    const view = $('view-settings');
    if (!view) return;
    if (!badge) {
      const hd = view.querySelector('.card-hd');
      if (hd) {
        badge = document.createElement('span');
        badge.id = 'uiKeyCountBadge';
        badge.className = 'st-pill';
        hd.appendChild(badge);
      }
    }
    if (!badge) return;
    const countKeys = id => ($ (id)?.value || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean).length;
    const total = countKeys('keyGroq') + countKeys('keyAssembly') + countKeys('keyGladia') + countKeys('keyGemini');
    badge.textContent = total ? `${total} API Key(s) Ready` : 'No API Keys';
    badge.style.color = total ? 'var(--green)' : 'var(--orange)';
  }

  function injectTopbarExtras() {
    const pills = document.querySelector('.top-pills');
    if (!pills || $('uiThemeBtn')) return;

    const savedTheme = localStorage.getItem('mrt_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);

    const tBtn = document.createElement('button');
    tBtn.type = 'button';
    tBtn.id = 'uiThemeBtn';
    tBtn.className = 'pill-btn';
    tBtn.innerHTML = `<i class="fa-solid fa-${savedTheme === 'dark' ? 'moon' : 'sun'}"></i> ${savedTheme === 'dark' ? 'Dark' : 'Light'}`;
    tBtn.addEventListener('click', () => global.UI.toggleTheme());
    pills.insertBefore(tBtn, pills.firstChild);

    // PWA Install Button (appears automatically when installable)
    const instBtn = document.createElement('button');
    instBtn.type = 'button';
    instBtn.id = 'uiInstallBtn';
    instBtn.className = 'pill-btn';
    instBtn.hidden = true;
    instBtn.style.borderColor = 'var(--green)';
    instBtn.innerHTML = '<i class="fa-solid fa-download"></i> Install App';
    instBtn.addEventListener('click', async () => {
      if (!_deferredPrompt) return;
      _deferredPrompt.prompt();
      const res = await _deferredPrompt.userChoice;
      if (res?.outcome === 'accepted') instBtn.hidden = true;
      _deferredPrompt = null;
    });
    pills.appendChild(instBtn);

    global.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      _deferredPrompt = e;
      instBtn.hidden = false;
    });
  }

  // ---------------- Bind Controls Safely (No Duplicate Listeners) ----------------
  function bindOnce(el, evt, key, fn) {
    if (!el || el.dataset[key]) return;
    el.dataset[key] = '1';
    el.addEventListener(evt, fn);
  }

  function bindAllControls() {
    global.UI.loadKeys();
    injectTopbarExtras();

    const langSel = $('uiLang');
    if (langSel) {
      const savedLang = localStorage.getItem('mrt_ui_lang');
      if (savedLang) langSel.value = savedLang;
      bindOnce(langSel, 'change', 'uiLangBound', e => global.UI.setLanguage(e.target.value));
    }

    $$('#txEngineGrid .ecard').forEach(c => {
      bindOnce(c, 'click', 'uiEngBound', () => {
        $$('#txEngineGrid .ecard').forEach(x => x.classList.remove('on'));
        c.classList.add('on');
        global.App.txEngine = c.dataset.eng;
      });
    });

    $$('#txCuePresets .tile').forEach(t => {
      bindOnce(t, 'click', 'uiCueBound', () => {
        $$('#txCuePresets .tile').forEach(x => x.classList.remove('on'));
        t.classList.add('on');
        if ($('txCueLen')) $('txCueLen').value = t.dataset.v;
      });
    });

    $$('#promptStyleTiles .tile').forEach(t => {
      bindOnce(t, 'click', 'uiPromptBound', () => {
        $$('#promptStyleTiles .tile').forEach(x => x.classList.remove('on'));
        t.classList.add('on');
        global.App.promptStyle = t.dataset.style;
        if ($('tlCustomPrompt')) $('tlCustomPrompt').hidden = global.App.promptStyle !== 'custom';
      });
    });

    bindOnce($('keepLenOn'), 'change', 'uiKeepBound', e => {
      if ($('keepLenOpts')) $('keepLenOpts').hidden = !e.target.checked;
    });
    bindOnce($('smartSpeedOn'), 'change', 'uiSmartBound', e => {
      if ($('smartOpts')) $('smartOpts').hidden = !e.target.checked;
    });
    bindOnce($('keepBgVol'), 'input', 'uiBgVolBound', e => {
      if ($('kBgVal')) $('kBgVal').textContent = e.target.value + '%';
    });
    bindOnce($('voSpeed'), 'input', 'uiSpdBound', e => {
      if ($('voSpdVal')) $('voSpdVal').textContent = (+e.target.value).toFixed(1) + 'x';
    });
    bindOnce($('voPitch'), 'input', 'uiPitBound', e => {
      if ($('voPitchVal')) $('voPitchVal').textContent = e.target.value + 'Hz';
    });

    $$('#renderTabs .itab').forEach(t => {
      bindOnce(t, 'click', 'uiRtBound', () => {
        $$('#renderTabs .itab').forEach(x => x.classList.remove('on'));
        t.classList.add('on');
        $$('[id^="rtPanel-"]').forEach(p => { p.hidden = p.id !== 'rtPanel-' + t.dataset.rt; });
      });
    });

    $$('[data-setting] .tile').forEach(t => {
      bindOnce(t, 'click', 'uiSetBound', () => {
        const box = t.parentElement, key = box.dataset.setting;
        box.querySelectorAll('.tile').forEach(x => x.classList.remove('on'));
        t.classList.add('on');
        global.App.renderSettings[key] = t.dataset.v;
        if (typeof global.drawRenderPreview === 'function') global.drawRenderPreview();
      });
    });

    // Global Keyboard Shortcuts (Escape, Alt+1..5, Ctrl+S)
    if (!document.body.dataset.uiKeysBound) {
      document.body.dataset.uiKeysBound = '1';
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          global.UI.closeVoiceSheet();
          global.UI.toggleSidebar(false);
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          return;
        }
        if (e.altKey && /^[1-5]$/.test(e.key)) {
          e.preventDefault();
          global.UI.goStep(Number(e.key));
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          $('btnSaveProject')?.click();
        }
      });
    }
  }

  global.addEventListener('DOMContentLoaded', bindAllControls);
})(window);