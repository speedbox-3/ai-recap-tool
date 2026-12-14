// settings-plus.js — extra Settings (Appearance, Nara, Data & Storage). Adds to #view-settings; original code untouched.
(function(){
  'use strict';
  const $=id=>document.getElementById(id), H=document.documentElement;
  const get=(k,d='')=>{try{return localStorage.getItem(k)??d}catch{return d}};
  const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  const toast=m=>window.UI&&UI.toast?UI.toast(m):alert(m);
  const ACC=[['#00d2ff','#7c3aed'],['#00ff88','#0891b2'],['#ff4d6d','#7c3aed'],['#ff9900','#ef4444'],['#b44cff','#2563eb']];

  function apply(){
    H.setAttribute('data-ui-size',get('mrt_ui_size','md'));
    H.setAttribute('data-density',get('mrt_density','cozy'));
    H.setAttribute('data-fx',get('mrt_fx','on'));
    const i=Math.min(+get('mrt_accent','0')||0,ACC.length-1);
    H.style.setProperty('--acc',ACC[i][0]); H.style.setProperty('--acc2',ACC[i][1]);
    H.style.setProperty('--blue',ACC[i][0]); H.style.setProperty('--b1',ACC[i][0]);
  }
  const chips=(key,def,opts)=>`<div class="sp-seg" data-key="${key}">${opts.map(([v,l])=>`<button type="button" class="sp-chip ${get(key,def)===v?'on':''}" data-v="${v}">${l}</button>`).join('')}</div>`;

  function build(){
    const view=$('view-settings'); if(!view||$('spWrap')) return;
    const w=document.createElement('div'); w.id='spWrap'; w.className='sp-wrap';
    w.innerHTML=`
    <div class="sp-sec"><h4>🎨 Appearance</h4><p>ကြည့်ရတာ ပိုကောင်းအောင် ပြောင်းနိုင်ပါတယ်</p>
      <b class="lbl">Theme</b>${chips('mrt_theme','dark',[['dark','🌙 Dark'],['light','☀️ Light']])}
      <b class="lbl">Accent color</b><div class="sp-seg" id="spAcc">${ACC.map((c,i)=>`<span class="sp-sw ${(+get('mrt_accent','0')||0)===i?'on':''}" data-i="${i}" style="background:linear-gradient(135deg,${c[1]},${c[0]})"></span>`).join('')}</div>
      <b class="lbl">Text size</b>${chips('mrt_ui_size','md',[['sm','Small'],['md','Normal'],['lg','Large']])}
      <b class="lbl">Layout density</b>${chips('mrt_density','cozy',[['cozy','Comfortable'],['compact','Compact']])}
      <b class="lbl">Effects (blur / animation)</b>${chips('mrt_fx','on',[['on','On'],['off','Off — ဖုန်းနှေးရင်']])}
    </div>
    <div class="sp-sec"><h4>🎙️ Nara Offline TTS</h4><p>Offline မြန်မာအသံ (ONNX) အတွက် ရွေးချယ်စရာများ</p>
      <div class="grid-2">
        <label class="field"><span>CPU Threads (1–8)</span><input id="spThreads" class="in" type="number" min="1" max="8" value="${get('neoyangon_nara_threads','2')}"></label>
        <label class="field"><span>Nara Cloud API Key (optional)</span><input id="spNaraKey" class="in" type="password" value="${get('neoyangon_nara_api_key','')}" placeholder="optional"></label>
      </div>
      <button type="button" class="btn btn-green btn-sm" id="spSaveNara">Save Nara Settings</button>
    </div>
    <div class="sp-sec"><h4>💾 Data & Storage</h4><p>Backup, restore နဲ့ နေရာရှင်းလင်းခြင်း</p>
      <div id="spQ" style="font-size:12px;color:var(--mute)">checking…</div><div class="sp-bar"><i id="spQb"></i></div>
      <div class="row">
        <button type="button" class="btn btn-soft btn-sm" id="spExp"><i class="fa-solid fa-download"></i> Export Settings</button>
        <button type="button" class="btn btn-soft btn-sm" id="spImp"><i class="fa-solid fa-upload"></i> Import Settings</button>
        <input type="file" id="spImpF" accept=".json" hidden>
        <button type="button" class="btn btn-danger btn-sm" id="spClr"><i class="fa-solid fa-trash"></i> Clear Nara voice cache</button>
        <button type="button" class="btn btn-soft btn-sm" id="spRst">Reset appearance</button>
      </div>
    </div>`;
    view.appendChild(w);

    w.addEventListener('click',e=>{
      const c=e.target.closest('.sp-chip'), s=e.target.closest('.sp-sw');
      if(c){const k=c.parentNode.dataset.key; set(k,c.dataset.v); c.parentNode.querySelectorAll('.sp-chip').forEach(x=>x.classList.toggle('on',x===c));
        if(k==='mrt_theme') H.setAttribute('data-theme',c.dataset.v); apply();}
      if(s){set('mrt_accent',s.dataset.i); w.querySelectorAll('.sp-sw').forEach(x=>x.classList.toggle('on',x===s)); apply();}
    });
    $('spSaveNara').onclick=()=>{set('neoyangon_nara_threads',String(Math.max(1,Math.min(8,+$('spThreads').value||2))));set('neoyangon_nara_api_key',$('spNaraKey').value.trim());toast('Nara settings saved (reload လိုနိုင်ပါတယ်)')};
    $('spExp').onclick=()=>{const d={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^(neoyangon_|mrt_)/.test(k))d[k]=localStorage.getItem(k)}
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));a.download='movie-recap-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3e4)};
    $('spImp').onclick=()=>$('spImpF').click();
    $('spImpF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=JSON.parse(await f.text());Object.entries(d).forEach(([k,v])=>/^(neoyangon_|mrt_)/.test(k)&&set(k,String(v)));toast('Imported — reloading');setTimeout(()=>location.reload(),700)}catch{toast('Invalid settings file')}};
    $('spClr').onclick=async()=>{if(!confirm('Nara voice model cache ဖျက်မလား?'))return;try{await caches.delete('nara-mini-v1-voices');toast('Cache cleared');quota()}catch{toast('Failed')}};
    $('spRst').onclick=()=>{['mrt_ui_size','mrt_density','mrt_fx','mrt_accent'].forEach(k=>{try{localStorage.removeItem(k)}catch{}});apply();toast('Reset — reload ပြီး chips ပြန်ကြည့်ပါ')};
    quota();
  }
  async function quota(){try{const q=await navigator.storage.estimate();const u=(q.usage/1048576).toFixed(1),t=(q.quota/1048576).toFixed(0);$('spQ').textContent=`Used ${u} MB / ${t} MB`;$('spQb').style.width=Math.min(100,q.usage/q.quota*100)+'%'}catch{$('spQ').textContent='Storage info unavailable'}}

  apply(); build();
  const nav=document.querySelector('[data-nav="settings"]'); if(nav) nav.addEventListener('click',()=>setTimeout(()=>{build();quota()},50));
})();
