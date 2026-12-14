// ============================================================================
// tts-voice-picker.js — Pro Voice Picker Bottom Sheet & Sample Audio Preview
// Supports Edge TTS (Worker), 30 Gemini Neural Voices, NaraTTS (if loaded) & System TTS
// ============================================================================
(function (global) {
  'use strict';

  const SAMPLE_TEXT = 'မင်္ဂလာပါ။ ဒီအသံနဲ့ ဇာတ်လမ်းအကျဉ်းကို ပြောပြပါမယ်။';
  const LS_VOICE_KEY = 'mrt_selected_voice';

  const EDGE_VOICES = [
    { id: 'edge:my-MM-ThihaNeural', name: 'သီဟ (Thiha)', g: 'm', engine: 'Edge', style: 'သဘာဝကျ ကြည်လင် · Pitch/Speed ညှိနိုင်', native: true },
    { id: 'edge:my-MM-NilarNeural', name: 'နီလာ (Nilar)', g: 'f', engine: 'Edge', style: 'ချိုသာ ပြတ်သား · Pitch/Speed ညှိနိုင်', native: true }
  ];

  const GEMINI_VOICES = [
    ['Puck', 'm', 'ပတ်ခ်', 'သွက်လက်ရွှင်လန်း'],
    ['Charon', 'm', 'ချာရွန်', 'သတင်းဖတ်သံ'],
    ['Fenrir', 'm', 'ဖန်ရီးရ်', 'စိတ်လှုပ်ရှားသံ'],
    ['Orus', 'm', 'အိုးရပ်စ်', 'ခိုင်မာပြတ်သား'],
    ['Enceladus', 'm', 'အင်ဆလေဒတ်စ်', 'လေသံပါ'],
    ['Iapetus', 'm', 'အိုင်အပီတပ်စ်', 'ကြည်လင်'],
    ['Umbriel', 'm', 'အမ်ဘရီအယ်လ်', 'ပေါ့ပါးသက်သာ'],
    ['Algieba', 'm', 'အယ်လ်ဂျီဘာ', 'ချောမွေ့နက်ရှိုင်း'],
    ['Algenib', 'm', 'အယ်လ်ဂျီနစ်', 'ကြမ်းသံပါ'],
    ['Rasalgethi', 'm', 'ရာဆယ်လ်ဂျီသီ', 'သတင်းအချက်အလက်ပြ'],
    ['Alnilam', 'm', 'အယ်လ်နီလမ်', 'ခိုင်မာပြတ်သား'],
    ['Schedar', 'm', 'ရှီဒါ', 'တည်ငြိမ်'],
    ['Achird', 'm', 'အေချဒ်', 'ဖော်ရွေ'],
    ['Zubenelgenubi', 'm', 'ဇူဘီနယ်ဂျီနူဘီ', 'ပေါ့ပေါ့ပါးပါး'],
    ['Sadachbia', 'm', 'ဆာဒက်ချ်ဘီယာ', 'သက်ဝင်လှုပ်ရှား'],
    ['Sadaltager', 'm', 'ဆာဒယ်လ်တေဂျာ', 'ဗဟုသုတရှိသံ'],
    ['Zephyr', 'f', 'ဇက်ဖာ', 'တောက်ပလင်း'],
    ['Kore', 'f', 'ကိုရီ', 'ခိုင်မာပြတ်သား'],
    ['Leda', 'f', 'လီဒါ', 'ငယ်ရွယ်သံ'],
    ['Aoede', 'f', 'အိုအီဒီ', 'လေပြေသလို နွေးထွေး'],
    ['Callirrhoe', 'f', 'ကယ်လီရိုအီ', 'ပေါ့ပါးသက်သာ'],
    ['Autonoe', 'f', 'အော်တိုနိုအီ', 'တောက်ပလင်း'],
    ['Despina', 'f', 'ဒက်စ်ပီးနာ', 'ချောမွေ့'],
    ['Erinome', 'f', 'အယ်ရီနိုမီ', 'ကြည်လင်'],
    ['Laomedeia', 'f', 'လာအိုမီဒီယာ', 'သွက်လက်ရွှင်လန်း'],
    ['Achernar', 'f', 'အေချာနာ', 'နူးညံ့'],
    ['Gacrux', 'f', 'ဂါခရက်စ်', 'ရင့်ကျက်'],
    ['Pulcherrima', 'f', 'ပါလ်ချယ်ရီမာ', 'ရှေ့တိုးပြတ်သား'],
    ['Vindemiatrix', 'f', 'ဗင်ဒီမီယက်ထရစ်', 'ယဉ်ကျေးသိမ်မွေ့'],
    ['Sulafat', 'f', 'စူလာဖတ်', 'နွေးထွေး']
  ].map(([id, g, mmName, style]) => ({
    id,
    name: `${g === 'm' ? '♂' : '♀'} ${mmName} (${id})`,
    g,
    engine: 'Gemini',
    style,
    native: false
  }));

  const SYSTEM_VOICE = [
    { id: 'system', name: '🖥️ Device / Browser TTS', g: '', engine: 'System', style: 'Offline Browser SpeechSynthesis', native: false }
  ];

  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lsGet = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };

  function getCatalog() {
    const naraList = (global.NaraTTS && Array.isArray(global.NaraTTS.voices))
      ? global.NaraTTS.voices.map(([nid, nname]) => ({
          id: 'nara:' + nid,
          name: nname,
          g: nid === 'ko-banyar' ? 'm' : nid === 'thazin' ? 'f' : '',
          engine: 'Nara',
          style: 'Offline Browser Voice (Free)',
          native: false
        }))
      : [];
    return [...EDGE_VOICES, ...GEMINI_VOICES, ...naraList, ...SYSTEM_VOICE];
  }

  function getVoiceMeta(id) {
    return getCatalog().find(v => v.id === id) || null;
  }

  function injectStyles() {
    if ($('tvpStyles')) return;
    const st = document.createElement('style');
    st.id = 'tvpStyles';
    st.textContent = `
#vpSheet .sheet-box { max-width: 540px; max-height: 90vh; display: flex; flex-direction: column; gap: 10px; }
.tvp-head { display: flex; justify-content: space-between; align-items: baseline; }
.tvp-head small { color: var(--mute); font-size: 12px; }
.tvp-filters { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.tvp-chip {
  padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700;
  background: rgba(255,255,255,0.06); border: 1px solid var(--line-soft);
  color: #cbd5e1; cursor: pointer;
}
.tvp-chip.on { background: var(--grad-grn); color: #050816; border-color: transparent; }
.tvp-list { max-height: 35vh; overflow-y: auto; display: flex; flex-direction: column; gap: 7px; padding-right: 4px; }
.tvp-row {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px;
  background: rgba(20, 30, 62, 0.72); border: 1px solid var(--line-soft); cursor: pointer; transition: 0.18s;
}
.tvp-row.on { border-color: var(--green); background: rgba(0, 255, 136, 0.12); }
.tvp-rad {
  width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--mute);
  display: grid; place-items: center; flex: none; font-size: 10px; color: #050816;
}
.tvp-row.on .tvp-rad { background: var(--green); border-color: var(--green); }
.tvp-info { flex: 1; min-width: 0; }
.tvp-info b { display: block; font-size: 14px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tvp-meta { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; margin-top: 3px; font-size: 11.5px; color: var(--mute); }
.tvp-tag { padding: 1px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 700; background: rgba(0, 210, 255, 0.16); color: var(--blue); }
.tvp-tag.native { background: rgba(0, 255, 136, 0.18); color: var(--green); }
.tvp-play {
  width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--line);
  background: rgba(5, 9, 24, 0.85); color: var(--blue); cursor: pointer;
  display: grid; place-items: center; flex: none;
}
.tvp-play:hover { border-color: var(--green); color: var(--green); }
.tvp-ctl { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--mute); }
.tvp-ctl span { width: 48px; flex: none; }
.tvp-ctl input[type=range] { flex: 1; }
.tvp-ctl b { width: 52px; text-align: right; color: var(--green); font-size: 12.5px; }
.tvp-msg { min-height: 18px; font-size: 12px; color: var(--blue); }
    `;
    document.head.appendChild(st);
  }

  function populateVoiceSelect() {
    const sel = $('voVoice');
    if (!sel) return;
    const prev = sel.value || lsGet(LS_VOICE_KEY, 'edge:my-MM-ThihaNeural');
    const all = getCatalog();

    sel.innerHTML = '';
    const groups = [
      { label: '⚡ Edge Neural (Myanmar)', items: all.filter(v => v.engine === 'Edge') },
      { label: '♂ ယောက်ျား အသံများ (Gemini)', items: all.filter(v => v.engine === 'Gemini' && v.g === 'm') },
      { label: '♀ မိန်းမ အသံများ (Gemini)', items: all.filter(v => v.engine === 'Gemini' && v.g === 'f') },
      { label: '📱 Offline / System', items: all.filter(v => v.engine === 'Nara' || v.engine === 'System') }
    ];

    groups.forEach(g => {
      if (!g.items.length) return;
      const og = document.createElement('optgroup');
      og.label = g.label;
      g.items.forEach(v => {
        const o = document.createElement('option');
        o.value = v.id;
        o.textContent = `${v.name} · ${v.style}`;
        og.appendChild(o);
      });
      sel.appendChild(og);
    });

    if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
    syncSummaryCard();
  }

  function syncSummaryCard() {
    const sel = $('voVoice'), lbl = $('vpLabel'), sub = $('vpSub');
    if (!sel || !lbl || !sub) return;
    const meta = getVoiceMeta(sel.value);
    const spd = +($('voSpeed')?.value || 1);
    const pitch = +($('voPitch')?.value || 0);
    lbl.textContent = meta ? meta.name : 'Select Voice';
    const gTxt = meta?.g === 'm' ? 'ယောက်ျား' : meta?.g === 'f' ? 'မိန်းမ' : '';
    const pitchTxt = meta?.engine === 'Edge' ? `Pitch ${pitch >= 0 ? '+' : ''}${pitch}Hz` : '';
    sub.textContent = [gTxt, meta?.engine, `Speed ${spd.toFixed(1)}x`, pitchTxt].filter(Boolean).join(' · ');
  }

  // ---------------- Sample Playback Engine ----------------
  let _activeAudio = null;
  let _busy = false;

  function stopSample() {
    if (_activeAudio) {
      try { _activeAudio.src?.stop?.(); } catch {}
      try { _activeAudio.ctx?.close?.(); } catch {}
      try { _activeAudio.el?.pause?.(); } catch {}
      _activeAudio = null;
    }
    if ('speechSynthesis' in global) {
      try { global.speechSynthesis.cancel(); } catch {}
    }
  }

  async function playSample(voiceId, speed, pitch, statusCb, btn) {
    if (_busy) return;
    stopSample();

    const setMsg = m => { if (statusCb) statusCb(m); };
    const setIcon = cls => { if (btn) btn.innerHTML = `<i class="fa-solid ${cls}"></i>`; };

    if (voiceId === 'system') {
      if (!('speechSynthesis' in global)) return setMsg('⚠️ Browser SpeechSynthesis မရှိပါ');
      const u = new SpeechSynthesisUtterance(SAMPLE_TEXT);
      u.rate = speed;
      setMsg('▶ Device TTS နမူနာ ဖွင့်နေသည်...');
      u.onend = () => setMsg('');
      global.speechSynthesis.speak(u);
      return;
    }

    if (voiceId.startsWith('nara:')) {
      if (!global.NaraTTS) return setMsg('⚠️ nara.js မရှိပါ');
      _busy = true; setIcon('fa-spinner fa-spin');
      try {
        const r = await global.NaraTTS.preview(voiceId.slice(5), setMsg);
        playPcm16(r.pcmBuffer, r.sampleRate, speed, () => setMsg(''));
        setMsg('▶ Nara နမူနာ ဖွင့်နေသည်');
      } catch (e) { setMsg('✗ ' + e.message); }
      finally { _busy = false; setIcon('fa-play'); }
      return;
    }

    if (voiceId.startsWith('edge:')) {
      const workerUrl = lsGet('neoyangon_edge_tts_url').trim();
      if (!workerUrl) return setMsg('⚠️ API Settings ထဲမှာ Edge TTS Worker URL အရင်ထည့်ပါ');
      _busy = true; setIcon('fa-spinner fa-spin'); setMsg('⏳ Edge TTS နမူနာ ထုတ်နေသည်...');
      try {
        const ratePct = clamp(Math.round((speed - 1) * 100), -50, 100);
        const res = await fetch(workerUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: SAMPLE_TEXT,
            voice: voiceId.slice(5),
            rate: `${ratePct >= 0 ? '+' : ''}${ratePct}%`,
            pitch: `${pitch >= 0 ? '+' : ''}${pitch}Hz`
          })
        });
        if (!res.ok) throw new Error(`Edge Worker HTTP ${res.status}`);
        const blobUrl = URL.createObjectURL(await res.blob());
        const audio = new Audio(blobUrl);
        _activeAudio = { el: audio };
        audio.onended = () => { URL.revokeObjectURL(blobUrl); setMsg(''); };
        await audio.play();
        setMsg('▶ Edge TTS နမူနာ ဖွင့်နေသည်');
      } catch (e) { setMsg('✗ Edge TTS: ' + e.message); }
      finally { _busy = false; setIcon('fa-play'); }
      return;
    }

    // Gemini TTS
    const keys = lsGet('neoyangon_gemini_keys').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    if (!keys.length) return setMsg('⚠️ API Settings ထဲမှာ Gemini API Key အရင်ထည့်ပါ');
    _busy = true; setIcon('fa-spinner fa-spin'); setMsg('⏳ Gemini TTS နမူနာ ထုတ်နေသည်...');
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': keys[0] },
        body: JSON.stringify({
          contents: [{ parts: [{ text: SAMPLE_TEXT }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceId } } }
          }
        })
      });
      if (!res.ok) throw new Error(`Gemini TTS HTTP ${res.status}`);
      const data = await res.json();
      const b64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!b64) throw new Error('Empty audio from Gemini TTS');
      const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      playPcm16(raw.buffer, 24000, speed, () => setMsg(''));
      setMsg(`▶ ${voiceId} နမူနာ ဖွင့်နေသည်`);
    } catch (e) { setMsg('✗ Gemini TTS: ' + e.message); }
    finally { _busy = false; setIcon('fa-play'); }
  }

  function playPcm16(pcmBuf, sampleRate, playbackRate, onEnd) {
    const i16 = new Int16Array(pcmBuf, 0, pcmBuf.byteLength >> 1);
    const f32 = new Float32Array(i16.length);
    for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 32768;
    const ctx = new (global.AudioContext || global.webkitAudioContext)();
    const buf = ctx.createBuffer(1, f32.length, sampleRate);
    buf.copyToChannel(f32, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate || 1;
    src.connect(ctx.destination);
    src.onended = () => { try { ctx.close(); } catch {} if (onEnd) onEnd(); };
    src.start();
    _activeAudio = { src, ctx };
  }

  // ---------------- Bottom Sheet UI ----------------
  function buildSheet() {
    const sheet = $('vpSheet');
    if (!sheet) return null;
    injectStyles();

    const box = sheet.querySelector('.sheet-box');
    box.innerHTML = `
      <div class="tvp-head">
        <h3>🎙️ အသံ ရွေးပါ</h3>
        <small id="tvpCount"></small>
      </div>
      <div class="tvp-filters" id="tvpFilters">
        <button type="button" class="tvp-chip on" data-f="all">အားလုံး</button>
        <button type="button" class="tvp-chip" data-f="m">♂ ယောက်ျား</button>
        <button type="button" class="tvp-chip" data-f="f">♀ မိန်းမ</button>
        <button type="button" class="tvp-chip" data-f="Edge">Edge</button>
        <button type="button" class="tvp-chip" data-f="Gemini">Gemini</button>
      </div>
      <input type="search" id="tvpSearch" class="in" placeholder="🔍 အသံနာမည် / Style ရှာပါ..." />
      <div class="tvp-list" id="tvpList"></div>
      <div class="tvp-ctl">
        <span>Speed</span>
        <input type="range" id="tvpSpd" min="0.5" max="2" step="0.1" value="1" />
        <b id="tvpSpdV">1.0x</b>
      </div>
      <div class="tvp-ctl">
        <span>Pitch</span>
        <input type="range" id="tvpPit" min="-30" max="30" step="1" value="0" />
        <b id="tvpPitV">0Hz</b>
      </div>
      <div class="sw-row" style="font-size:13px;">
        <span>မူရင်း video အရှည်အတိုင်း ထုတ်မယ် (Keep Length)</span>
        <label class="sw"><input type="checkbox" id="tvpKeep" /><i></i></label>
      </div>
      <div class="tvp-msg" id="tvpMsg"></div>
      <div class="row" style="margin:4px 0 0;">
        <button type="button" class="btn btn-soft" style="flex:1;" id="tvpClose">ပိတ်မယ်</button>
        <button type="button" class="btn btn-green" style="flex:1;" id="tvpApply">ရွေးမယ်</button>
      </div>
    `;

    let filter = 'all';
    let selectedId = $('voVoice')?.value || 'edge:my-MM-ThihaNeural';
    let tempSpd = +($('voSpeed')?.value || 1);
    let tempPit = +($('voPitch')?.value || 0);
    let tempKeep = !!($('keepLenOn')?.checked);

    const setMsg = m => { const el = $('tvpMsg'); if (el) el.textContent = m || ''; };

    function renderList() {
      const q = ($('tvpSearch').value || '').trim().toLowerCase();
      const all = getCatalog();
      const list = all.filter(v => {
        if (filter === 'm' && v.g !== 'm') return false;
        if (filter === 'f' && v.g !== 'f') return false;
        if ((filter === 'Edge' || filter === 'Gemini') && v.engine !== filter) return false;
        if (q && !(v.name + ' ' + v.style + ' ' + v.engine).toLowerCase().includes(q)) return false;
        return true;
      });

      $('tvpCount').textContent = `${list.length} အသံ`;
      const container = $('tvpList');
      container.innerHTML = list.map(v => `
        <div class="tvp-row ${v.id === selectedId ? 'on' : ''}" data-vid="${esc(v.id)}">
          <div class="tvp-rad">${v.id === selectedId ? '<i class="fa-solid fa-check"></i>' : ''}</div>
          <div class="tvp-info">
            <b>${esc(v.name)}</b>
            <div class="tvp-meta">
              <span class="tvp-tag ${v.native ? 'native' : ''}">${v.native ? 'Native · ' : ''}${esc(v.engine)}</span>
              <span>${esc(v.style)}</span>
            </div>
          </div>
          <button type="button" class="tvp-play" data-play="${esc(v.id)}" aria-label="Sample">
            <i class="fa-solid fa-play"></i>
          </button>
        </div>
      `).join('') || '<p style="color:var(--mute);font-size:13px;">ရှာလို့မတွေ့ပါ</p>';
    }

    $('tvpFilters').addEventListener('click', e => {
      const chip = e.target.closest('.tvp-chip');
      if (!chip) return;
      filter = chip.dataset.f;
      $('tvpFilters').querySelectorAll('.tvp-chip').forEach(c => c.classList.toggle('on', c === chip));
      renderList();
    });

    $('tvpSearch').addEventListener('input', renderList);

    $('tvpList').addEventListener('click', e => {
      const playBtn = e.target.closest('[data-play]');
      if (playBtn) {
        e.stopPropagation();
        selectedId = playBtn.dataset.play;
        renderList();
        const liveBtn = $('tvpList').querySelector(`.tvp-play[data-play="${CSS.escape(selectedId)}"]`);
        playSample(selectedId, tempSpd, tempPit, setMsg, liveBtn);
        return;
      }
      const row = e.target.closest('.tvp-row');
      if (row) {
        selectedId = row.dataset.vid;
        renderList();
      }
    });

    $('tvpSpd').addEventListener('input', e => {
      tempSpd = +e.target.value;
      $('tvpSpdV').textContent = tempSpd.toFixed(1) + 'x';
    });

    $('tvpPit').addEventListener('input', e => {
      tempPit = +e.target.value;
      $('tvpPitV').textContent = (tempPit >= 0 ? '+' : '') + tempPit + 'Hz';
    });

    $('tvpKeep').addEventListener('change', e => { tempKeep = e.target.checked; });

    function close() {
      stopSample();
      sheet.hidden = true;
    }

    $('tvpClose').addEventListener('click', close);
    $('tvpApply').addEventListener('click', () => {
      const sel = $('voVoice');
      if (sel) { sel.value = selectedId; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      lsSet(LS_VOICE_KEY, selectedId);

      const spdEl = $('voSpeed');
      if (spdEl) { spdEl.value = String(tempSpd); spdEl.dispatchEvent(new Event('input', { bubbles: true })); }

      const pitEl = $('voPitch');
      if (pitEl) { pitEl.value = String(tempPit); pitEl.dispatchEvent(new Event('input', { bubbles: true })); }

      const keepEl = $('keepLenOn');
      if (keepEl && keepEl.checked !== tempKeep) {
        keepEl.checked = tempKeep;
        keepEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      syncSummaryCard();
      close();
      if (global.UI) global.UI.toast('Voice updated!');
    });

    return {
      open() {
        selectedId = $('voVoice')?.value || lsGet(LS_VOICE_KEY, 'edge:my-MM-ThihaNeural');
        tempSpd = +($('voSpeed')?.value || 1);
        tempPit = +($('voPitch')?.value || 0);
        tempKeep = !!($('keepLenOn')?.checked);
        $('tvpSpd').value = tempSpd; $('tvpSpdV').textContent = tempSpd.toFixed(1) + 'x';
        $('tvpPit').value = tempPit; $('tvpPitV').textContent = (tempPit >= 0 ? '+' : '') + tempPit + 'Hz';
        $('tvpKeep').checked = tempKeep;
        $('tvpSearch').value = '';
        setMsg('');
        renderList();
        sheet.hidden = false;
        const activeRow = $('tvpList').querySelector('.tvp-row.on');
        if (activeRow) activeRow.scrollIntoView({ block: 'center' });
      },
      close
    };
  }

  // ---------------- Boot & UI Hook ----------------
  let _sheetCtrl = null;

  function boot() {
    populateVoiceSelect();
    _sheetCtrl = buildSheet();

    const sel = $('voVoice'), spd = $('voSpeed'), pit = $('voPitch');
    if (sel) sel.addEventListener('change', () => { lsSet(LS_VOICE_KEY, sel.value); syncSummaryCard(); });
    if (spd) spd.addEventListener('input', syncSummaryCard);
    if (pit) pit.addEventListener('input', syncSummaryCard);

    if (global.UI && _sheetCtrl) {
      global.UI.openVoiceSheet = () => _sheetCtrl.open();
      global.UI.closeVoiceSheet = () => _sheetCtrl.close();
    }
  }

  global.TtsVoicePicker = {
    getCatalog,
    getVoiceMeta,
    playSample,
    stopSample,
    open: () => _sheetCtrl && _sheetCtrl.open(),
    close: () => _sheetCtrl && _sheetCtrl.close()
  };

  window.addEventListener('DOMContentLoaded', boot);
})(window);