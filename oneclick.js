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

    // ခလုတ်သေး ၃ ခု — Step 4 ထဲက switch တွေကိုပဲ ဒီကနေ ဖွင့်/ပိတ် (AI Recap mode မှာပဲ ပြ)
    const style2 = document.createElement('style');
    style2.textContent = '#rsOpts{display:flex;gap:6px;margin:10px 0 0}.rs-subs #rsOpts{display:none}' +
      '#rsOpts button{flex:1;font-size:12px;line-height:1.5;padding:8px 4px;border-radius:999px;border:1px solid rgba(139,92,246,.65);background:transparent;color:inherit}' +
      '#rsOpts button[aria-pressed="true"]{background:linear-gradient(90deg,#3b82f6,#a855f7,#ec4899);color:#fff;border-color:transparent}' +
      '#rsOpts button:disabled{opacity:.6}';
    document.head.appendChild(style2);
    const opts = document.createElement('div'); opts.id = 'rsOpts';
    note.after(opts);
    const on = id => !!($(id) && $(id).checked);
    const flip = (id, v) => { const c = $(id); if (!c || c.checked === v) return; c.checked = v; c.dispatchEvent(new Event('change', { bubbles: true })); };
    let voiceDirty = false; // ကျား/မ ပြောင်းရင် အသံ ပြန်ထုတ်ရမယ်
    const chips = [
      ['♂♀ အသံခွဲ', () => on('#rsRolesOn'), v => { flip('#rsRolesOn', v); voiceDirty = true; }],
      ['မူရင်းအရှည်', () => on('#rsKeepOn'), v => flip('#rsKeepOn', v)],
      ['Smart Speed', () => on('#rsKeepOn') && on('#rsSmartOn'), v => { if (v) flip('#rsKeepOn', true); if (!v || on('#rsKeepOn')) flip('#rsSmartOn', v); }]
    ].map(([label, get, set]) => {
      const c = document.createElement('button'); c.type = 'button'; c.textContent = label; opts.appendChild(c);
      c.addEventListener('click', () => { set(!get()); paintChips(); });
      return [c, get];
    });
    function paintChips() { chips.forEach(([c, get]) => { c.setAttribute('aria-pressed', String(get())); c.disabled = running; }); }
    setInterval(paintChips, 800); // Step 4 ထဲကနေ ပြောင်းရင်လည်း လိုက်ပြောင်းအောင်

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
      const subs = !!$('.rs-subs'), split = !subs && on('#rsRolesOn'), total = subs ? 2 : split ? 4 : 3;
      let redone = false; // အရှေ့အဆင့် ပြန်လုပ်ရင် အသံကိုလည်း ပြန်ထုတ်ရမယ်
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
        // ကျား/မ ခွဲခြင်း (စာအသစ်ဖြစ်ရင် သို့ မခွဲရသေးရင်)
        const noRoles = () => !/[♂♀][^·]*[1-9]/.test((($('#rsRoleCnt') || {}).textContent) || '');
        if (split && (redone || noRoles())) {
          say('3/4 · ကျား/မ ခွဲနေသည်...');
          await press('#rsRoleAi');
          if (stop) return say('ရပ်လိုက်ပါပြီ');
          const label = (($('#rsPgL') || {}).textContent) || '';
          if (!label.includes('ခွဲပြီး')) throw new Error('ကျား/မ မခွဲနိုင်ပါ။ Gemini key ကို စစ်ပါ');
          voiceDirty = true;
        }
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
