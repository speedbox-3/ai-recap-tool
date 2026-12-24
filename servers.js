/* servers.js: ≡ menu > Servers > Render Server URL (Colab / Kaggle + ngrok).
   The saved address is kept on this phone under "recap_render_server". Step 5 still renders on this device. */
(function () {
    var menu = document.getElementById('appMenu');
    if (!menu) return;
    var KEY = 'recap_render_server';
    function load() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
    function store(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); return true; } catch (e) { return false; } }

    var css = document.createElement('style');
    css.textContent =
        '#svPage{position:fixed;inset:0;z-index:2147482000;background:#0b0b0d;color:#f2efec;overflow-y:auto;padding:calc(16px + env(safe-area-inset-top)) 16px 24px;box-sizing:border-box}' +
        '#svPage[hidden],#svDlg[hidden]{display:none}' +
        '#svPage .sv-wrap{max-width:480px;margin:0 auto}' +
        '#svPage .sv-head{display:flex;align-items:center;gap:14px;margin-bottom:18px}' +
        '#svPage h2{margin:0;font-size:26px;font-weight:800;color:#f2efec}' +
        '#svPage .sv-back{width:46px;height:46px;border-radius:50%;border:1px solid #29292d;background:#141416;color:#f2efec;font-size:22px;cursor:pointer}' +
        '#svPage .sv-card{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;padding:16px;border-radius:24px;border:1px solid #29292d;background:#141416;color:#f2efec;text-align:left;cursor:pointer}' +
        '#svPage .sv-ic{flex:none;width:48px;height:48px;border-radius:16px;background:#1f1f23;color:#ff8a65;display:grid;place-items:center;font-size:20px}' +
        '#svPage .sv-tx{flex:1;min-width:0}' +
        '#svPage .sv-tx b{display:block;font-size:17px}' +
        '#svPage .sv-tx span{display:block;font-size:13px;color:#a4a4ad;overflow-wrap:anywhere}' +
        '#svPage .sv-note{margin:14px 4px;font-size:13px;line-height:1.7;color:#a4a4ad}' +
        '#svDlg{position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:20px}' +
        '#svDlg .sv-box{width:100%;max-width:380px;max-height:100%;overflow-y:auto;background:#17161b;border-radius:28px;padding:24px;box-sizing:border-box}' +
        '#svDlg h3{margin:0 0 12px;font-size:20px;font-weight:800;color:#fff}' +
        '#svDlg p{margin:0 0 16px;font-size:14px;line-height:1.6;color:#a4a9b6}' +
        '#svUrl{width:100%;box-sizing:border-box;padding:16px;border-radius:8px;border:1px solid #3a3a42;background:transparent;color:#fff;font-size:16px}' +
        '#svDlg .sv-test{margin-top:16px;padding:12px 22px;border-radius:999px;border:1px solid #3a3a42;background:transparent;color:#f2efec;font-weight:700;cursor:pointer}' +
        '#svMsg{min-height:1.6em;margin:10px 0 0;font-size:13px;line-height:1.6;color:#a4a9b6;overflow-wrap:anywhere}' +
        '#svMsg.ok{color:#00e5a8}#svMsg.bad{color:#ff6b6b}' +
        '#svDlg .sv-act{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}' +
        '#svDlg .sv-act button{background:none;border:0;padding:10px 16px;color:#c9ccd6;font-weight:700;font-size:15px;cursor:pointer}' +
        '#svDlg button:disabled{opacity:.4}';
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.id = 'nmServersBtn'; btn.type = 'button';
    btn.className = 'px-3 py-2 rounded-md bg-black/50 border border-cyan-500/30 text-cyan-300 font-mono text-xs';
    btn.style.gridColumn = '1/-1';
    btn.innerHTML = '<i class="fa-solid fa-server"></i> SERVERS';
    menu.insertBefore(btn, document.getElementById('nmCombineBtn'));

    var page = document.createElement('div');
    page.id = 'svPage'; page.hidden = true;
    page.innerHTML =
        '<div class="sv-wrap"><div class="sv-head"><button type="button" class="sv-back" aria-label="Back">←</button><h2>Servers</h2></div>' +
        '<button type="button" class="sv-card"><span class="sv-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg></span><span class="sv-tx"><b>Render Server URL</b><span id="svState"></span></span><span aria-hidden="true">›</span></button>' +
        '<p class="sv-note">အခု version မှာ URL သိမ်းတာနဲ့ ချိတ်ဆက်မှု စမ်းတာပဲ ရပါသေးတယ်။ Step 5 render ကို ဖုန်းထဲမှာပဲ လုပ်ပါတယ်။</p></div>' +
        '<div id="svDlg" hidden><div class="sv-box" role="dialog" aria-modal="true" aria-label="Set Render Server URL">' +
        '<h3>Set Render Server URL</h3><p>Colab / Kaggle notebook က ထုတ်ပေးတဲ့ URL ကို ထည့်ပါ (ဥပမာ https://xxx.ngrok-free.dev)။ အလွတ်ထားပြီး Save = ဖျက်မယ်။</p>' +
        '<input id="svUrl" type="url" inputmode="url" placeholder="Server URL" aria-label="Server URL" autocomplete="off" autocapitalize="off" spellcheck="false">' +
        '<button type="button" class="sv-test">Test Connection</button><div id="svMsg" role="status"></div>' +
        '<div class="sv-act"><button type="button" class="sv-cancel">Cancel</button><button type="button" class="sv-save">Save</button></div></div></div>';
    document.body.appendChild(page);

    function q(s) { return page.querySelector(s); }
    var dlg = q('#svDlg'), url = q('#svUrl'), msg = q('#svMsg'), test = q('.sv-test'), run = 0;

    function clean(v) { return String(v || '').trim().replace(/\/+$/, ''); }
    // https only (a https page cannot call http); http is allowed for the same machine
    function valid(v) { return /^https:\/\/[^\s\/]+\.[^\s]+$/i.test(v) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(v); }
    function say(text, kind) { msg.textContent = text; msg.className = kind || ''; }
    function paint() { var v = load(); q('#svState').textContent = v ? v : 'Not set · Step 5 renders on this device'; }
    function closeDlg() { run++; dlg.hidden = true; test.disabled = false; }
    function show() { paint(); closeDlg(); page.hidden = false; try { history.pushState({ sv: 1 }, ''); } catch (e) { /* ignore */ } }
    function hide() { closeDlg(); page.hidden = true; }

    btn.addEventListener('click', show);
    q('.sv-back').addEventListener('click', function () { hide(); if (history.state && history.state.sv) history.back(); });
    window.addEventListener('popstate', function () { if (!page.hidden) hide(); });
    q('.sv-card').addEventListener('click', function () { url.value = load(); say(''); dlg.hidden = false; });
    q('.sv-cancel').addEventListener('click', closeDlg);
    url.addEventListener('input', function () { run++; test.disabled = false; say(''); });

    q('.sv-save').addEventListener('click', function () {
        var v = clean(url.value);
        if (v && !valid(v)) return say('https:// နဲ့ စတဲ့ URL ထည့်ပါ', 'bad');
        if (!store(v)) return say('ဒီ browser မှာ သိမ်းလို့ မရပါ', 'bad');
        paint(); closeDlg();
    });

    test.addEventListener('click', function () {
        var v = clean(url.value);
        if (!valid(v)) return say('https:// နဲ့ စတဲ့ URL ထည့်ပါ', 'bad');
        var mine = ++run, stop = window.AbortController ? new AbortController() : null;
        var timer = setTimeout(function () { if (stop) stop.abort(); }, 10000);
        test.disabled = true; say('ချိတ်နေသည်…');
        fetch(v + '/health', { headers: { 'ngrok-skip-browser-warning': '1' }, cache: 'no-store', signal: stop ? stop.signal : undefined })
            .then(function (r) {
                if (mine !== run) return;
                if (r.ok) say('✓ Server နဲ့ ချိတ်လို့ ရပါတယ်', 'ok');
                else say('✗ Server က error ' + r.status + ' ပြန်ပါတယ်', 'bad');
            })
            .catch(function () { if (mine === run) say('✗ ချိတ်မရပါ။ notebook run နေသေးလား၊ URL မှန်လား စစ်ပါ', 'bad'); })
            .then(function () { clearTimeout(timer); if (mine === run) test.disabled = false; });
    });
})();
