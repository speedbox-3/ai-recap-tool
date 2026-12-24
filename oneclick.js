/* oneclick.js — One Click (ရှိပြီးသား ခလုတ်တွေကို အစဉ်လိုက် နှိပ်ပေးတာပါ၊ recap-studio.js ကို မပြင်ပါဘူး)
   AI Recap mode : Step 2 → 3 → 4 (Voice Over) → Step 5 ကို ဖွင့်
   Subtitles mode: Step 2 → 3 → Step 5 ကို ဖွင့် */
(function () {
  'use strict';
  function init() {
    const note = document.getElementById('rsModeNote');
    if (!note || document.getElementById('rsOne')) return;
    const $ = s => document.querySelector(s);
    const step = n => $('.rs-step[data-s="' + n + '"]');
    const done = n => !!step(n) && step(n).classList.contains('ok');
    const info = n => ((step(n) && step(n).querySelector('small')) || {}).textContent || '';
    const sleep = ms => new Promise(r => setTimeout(r, ms));

    const css = document.createElement('style');
    css.textContent = '#rsOne{display:block;width:100%;margin:10px 0}#rsOneMsg:empty{display:none}#rsOneMsg{text-align:center;margin:0 0 10px}';
    document.head.appendChild(css);

    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'rsOne'; btn.className = 'rs-btn';
    const msg = document.createElement('p');
    msg.id = 'rsOneMsg'; msg.className = 'rs-note';
    note.after(btn, msg);

    // ခလုတ်သေး ၆ ခု — Step 3 / Step 4 ထဲက switch တွေကိုပဲ ဒီကနေ ဖွင့်/ပိတ် (AI Recap mode မှာပဲ ပြ)
    const style2 = document.createElement('style');
    style2.textContent = '#rsOpts{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0 0}.rs-subs #rsOpts{display:none}' +
      '#rsOpts button{display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0;text-align:left;font-size:12px;line-height:1.7;padding:7px 8px 7px 12px;border-radius:999px;border:1px solid rgba(139,92,246,.65)!important;background:transparent!important;box-shadow:none!important;color:inherit!important}' +
      '#rsOpts button::before{content:none!important}' +
      '#rsOpts button::after{content:"OFF";flex:none;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(127,127,127,.3)}' +
      '#rsOpts button[aria-pressed="true"]{background:linear-gradient(90deg,#3b82f6,#a855f7,#ec4899)!important;color:#fff!important;border-color:transparent!important}' +
      '#rsOpts button[aria-pressed="true"]::after{content:"ON";background:#fff;color:#7c3aed}' +
      '#rsOpts button:disabled{opacity:.6}';
    document.head.appendChild(style2);
    const opts = document.createElement('div'); opts.id = 'rsOpts';
    note.after(opts);
    const on = id => !!($(id) && $(id).checked);
    const flip = (id, v) => { const c = $(id); if (!c || c.checked === v) return; c.checked = v; c.dispatchEvent(new Event('change', { bubbles: true })); };
    let voiceDirty = false; // အသံခွဲ setting ပြောင်းရင် အသံ ပြန်ထုတ်ရမယ်
    // ကျား/မ နဲ့ ၈ မျိုး က တစ်ခုပဲ သုံးလို့ရတာမို့ တစ်ဖက်ဖွင့်ရင် ကျန်တစ်ဖက်ကို ပိတ်
    const PAIR = { Role: ['#rsRoleOpen', '#rsRolesOn'], Cast: ['#rsCastOpen', '#rsCastOn'] };
    const off = k => PAIR[k].forEach(id => flip(id, false));
    const split = (k, other) => v => {
      const [open, voice] = PAIR[k];
      if (v) off(other);
      flip(open, v); flip(voice, v); voiceDirty = true;
    };
    const speak = (k, other) => v => {
      const [open, voice] = PAIR[k];
      if (v) { off(other); flip(open, true); }
      flip(voice, v); voiceDirty = true;
    };
    const chips = [
      ['AI ♂♀ ခွဲရန်', 'ယောက်ျား / မိန်းမ အသံ ခွဲရန်', () => on('#rsRoleOpen'), split('Role', 'Cast')],
      ['♂♀ အသံခွဲမယ်', 'ယောက်ျား / မိန်းမ အသံ ခွဲမယ်', () => on('#rsRolesOn'), speak('Role', 'Cast')],
      ['AI ၈ မျိုး ခွဲရန်', 'ဇာတ်ကောင် ၈ မျိုး ခွဲရန်', () => on('#rsCastOpen'), split('Cast', 'Role')],
      ['၈ မျိုး အသံခွဲ', 'ဇာတ်ကောင် ၈ မျိုး အသံခွဲမယ်', () => on('#rsCastOn'), speak('Cast', 'Role')],
      ['မူရင်းအရှည်', 'မူရင်း video အရှည်အတိုင်း ထုတ်မယ်', () => on('#rsKeepOn'), v => flip('#rsKeepOn', v)],
      ['Smart Speed', 'SMART SPEED RECAP', () => on('#rsKeepOn') && on('#rsSmartOn'), v => { if (v) flip('#rsKeepOn', true); if (!v || on('#rsKeepOn')) flip('#rsSmartOn', v); }]
    ].map(([label, full, get, set]) => {
      const c = document.createElement('button'); c.type = 'button'; c.textContent = label; c.title = full; c.setAttribute('aria-label', full); opts.appendChild(c);
      c.addEventListener('click', () => { set(!get()); paintChips(); });
      return [c, get];
    });
    function paintChips() { chips.forEach(([c, get]) => { c.setAttribute('aria-pressed', String(get())); c.disabled = running; }); }
    setInterval(paintChips, 800); // Step 3 / 4 ထဲကနေ ပြောင်းရင်လည်း လိုက်ပြောင်းအောင်

    let running = false, stop = false, waiting = false;
    const paint = () => { btn.textContent = running ? '■ One Click ရပ်မည်' : '⚡ One Click'; };
    const say = t => { msg.textContent = t; };
    paint();

    // ခလုတ်ကို နှိပ်ပြီး အလုပ်ပြီးတဲ့အထိ (ခလုတ် ပြန်ဖွင့်တဲ့အထိ) စောင့်
    async function press(sel) {
      const b = $(sel);
      if (!b || b.disabled) throw new Error('အလုပ်တစ်ခု လုပ်နေဆဲပါ။ ပြီးမှ ပြန်နှိပ်ပါ');
      b.click();
      await sleep(100);
      while (b.disabled) await sleep(300);
    }

    async function runAll() {
      running = true; stop = false; paint();
      const subs = !!$('.rs-subs');
      const role = !subs && (on('#rsRoleOpen') || on('#rsRolesOn')), cast = !subs && (on('#rsCastOpen') || on('#rsCastOn'));
      const total = subs ? 2 : 3 + role + cast;
      let redone = false; // အရှေ့အဆင့် ပြန်လုပ်ရင် အသံကိုလည်း ပြန်ထုတ်ရမယ်
      // AI နဲ့ ခွဲခြင်း (စာအသစ်ဖြစ်ရင် သို့ မခွဲရသေးရင်)
      const splitAI = async (btnSel, cntSel, voiceSel, what) => {
        if (!redone && /[♂♀][^·]*[1-9]/.test((($(cntSel) || {}).textContent) || '')) return;
        say(what + ' ခွဲနေသည်...');
        const keepVoice = on(voiceSel), pg = $('#rsPgL'); // ခွဲပြီးရင် app က အသံခွဲ switch ကို အလိုလို ဖွင့်လို့ ရွေးထားတာကို ပြန်ထား
        if (pg) pg.textContent = '';
        await press(btnSel);
        if (stop) return;
        if (!(((pg || {}).textContent) || '').includes('ခွဲပြီး')) throw new Error(what + ' မခွဲနိုင်ပါ။ Gemini key ကို စစ်ပါ');
        flip(voiceSel, keepVoice);
        voiceDirty = true;
      };
      try {
        if (!done(2)) {
          redone = true; say('1/' + total + ' · စာသား ထုတ်နေသည်...');
          await press('#rsTr');
          if (stop) return say('ရပ်လိုက်ပါပြီ');
          if (!done(2)) throw new Error('စာသား မထုတ်နိုင်ပါ။ Step 2 နဲ့ API KEYS ကို စစ်ပါ');
        }
        if (!done(3) || !info(3).trim()) {
          redone = true; say('2/' + total + ' · မြန်မာလို ဘာသာပြန်နေသည်...');
          await press('#rsTl');
          if (stop) return say('ရပ်လိုက်ပါပြီ');
          if (!done(3) || !info(3).trim()) throw new Error('ဘာသာမပြန်နိုင်ပါ။ API KEYS မှာ Gemini key ကို စစ်ပါ');
        }
        if (role) await splitAI('#rsRoleAi', '#rsRoleCnt', '#rsRolesOn', 'ကျား/မ');
        if (stop) return say('ရပ်လိုက်ပါပြီ');
        if (cast) await splitAI('#rsCastAi', '#rsCastCnt', '#rsCastOn', 'ဇာတ်ကောင် ၈ မျိုး');
        if (stop) return say('ရပ်လိုက်ပါပြီ');
        if (!subs && (redone || voiceDirty || !done(4))) {
          say(total + '/' + total + ' · အသံ ထုတ်နေသည်...');
          await press('#rsVo');
          if (stop) return say('ရပ်လိုက်ပါပြီ');
          if (!done(4)) throw new Error('အသံ မထုတ်နိုင်ပါ။ Step 4 မှာ အသံရွေးထားတာနဲ့ key ကို စစ်ပါ');
          voiceDirty = false;
          const retry = $('#rsVoRetry');
          if (retry && !retry.hidden) { step(4).click(); throw new Error('အသံ တချို့ မထွက်ပါ။ Step 4 မှာ RETRY နှိပ်ပါ'); }
        }
        say(subs ? 'ပြီးပါပြီ။ စာတန်းစစ်ပြီး Render လုပ်ပါ' : 'ပြီးပါပြီ။ Setting စစ်ပြီး Render လုပ်ပါ');
        step(5).click();
      } catch (e) {
        say('✗ ' + ((e && e.message) || e));
      } finally {
        running = false; paint();
      }
    }

    btn.addEventListener('click', () => {
      if (running) {
        stop = true; say('ရပ်နေသည်...');
        ['#rsTrStop', '#rsTlStop', '#rsStop'].forEach(s => { const b = $(s); if (b) b.click(); });
        return;
      }
      if (done(1)) return runAll();
      waiting = true; say('ဗီဒီယို ရွေးပါ');
      $('#rsFile').click();
    });

    // ဗီဒီယို ရွေးပြီးတာနဲ့ အလိုအလျောက် စမယ်
    $('#rsFile').addEventListener('change', async () => {
      if (!waiting) return;
      waiting = false; say('ဗီဒီယို ဖွင့်နေသည်...');
      await sleep(500);
      for (let i = 0; i < 200 && !done(1); i++) await sleep(300);
      if (done(1) && !running) runAll(); else say('✗ ဗီဒီယို ဖွင့်မရပါ');
    });
    document.querySelectorAll('.rs-step').forEach(s => s.addEventListener('click', () => { waiting = false; }));
  }
  if (document.getElementById('rsModeNote')) init(); else window.addEventListener('load', init);
})();
