/* oneclick.js — Subtitles mode One Click: Step 2 စာထုတ် → Step 3 ဘာသာပြန် → Step 5 (Render) ကို ဖွင့်ပေးမယ်။
   ရှိပြီးသား ခလုတ်တွေကိုပဲ အစဉ်လိုက် နှိပ်ပေးတာပါ။ recap-studio.js ကို မပြင်ပါဘူး။ */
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
    css.textContent = '#rsOne,#rsOneMsg{display:none}.rs-subs #rsOne{display:block;width:100%;margin:10px 0}' +
      '.rs-subs #rsOneMsg:not(:empty){display:block;text-align:center;margin:0 0 10px}';
    document.head.appendChild(css);

    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'rsOne'; btn.className = 'rs-btn';
    const msg = document.createElement('p');
    msg.id = 'rsOneMsg'; msg.className = 'rs-note';
    note.after(btn, msg);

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
      try {
        if (!done(2)) {
          say('၁/၂ · စာသား ထုတ်နေသည်...');
          await press('#rsTr');
          if (stop) return say('ရပ်လိုက်ပါပြီ');
          if (!done(2)) throw new Error('စာသား မထုတ်နိုင်ပါ။ Step 2 နဲ့ API KEYS ကို စစ်ပါ');
        }
        if (!done(3) || !info(3).trim()) {
          say('၂/၂ · မြန်မာလို ဘာသာပြန်နေသည်...');
          await press('#rsTl');
          if (stop) return say('ရပ်လိုက်ပါပြီ');
          if (!done(3) || !info(3).trim()) throw new Error('ဘာသာမပြန်နိုင်ပါ။ API KEYS မှာ Gemini key ကို စစ်ပါ');
        }
        say('ပြီးပါပြီ။ စာတန်းစစ်ပြီး Render လုပ်ပါ');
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
        ['#rsTrStop', '#rsTlStop'].forEach(s => { const b = $(s); if (b) b.click(); });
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
