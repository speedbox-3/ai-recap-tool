// fab-menu.js — phone popup menu (reference style). Uses existing UI.* functions; original code untouched.
(function(){
  'use strict';
  const $=id=>document.getElementById(id), mq=window.matchMedia('(max-width:900px)');
  const lsn=k=>{try{return (localStorage.getItem(k)||'').split(/[\n,]+/).filter(s=>s.trim()).length}catch{return 0}};
  const ITEMS=[
    ['fa-microphone','ဗီဒီယို → SRT',()=>UI.goStep(2)],
    ['fa-closed-captioning','SRT ဘာသာပြန်',()=>UI.goStep(3)],
    ['fa-wave-square','စာသား → အသံ',()=>UI.goStep(4)],
    ['fa-wand-magic-sparkles','AI Recap',()=>UI.goStep(1)],
    ['fa-scissors','Episode / Render',()=>UI.goStep(5)],
    '-',
    ['fa-key','API KEYS',()=>UI.switchView('settings')],
    ['fa-clock-rotate-left','HISTORY',()=>UI.switchView('history')],
    ['fa-database','STORAGE',()=>{UI.switchView('settings');setTimeout(()=>{const e=$('spWrap');e&&e.lastElementChild.scrollIntoView({behavior:'smooth'})},120)}],
    ['theme','',()=>UI.toggleTheme()]
  ];
  let pop,cur='';
  function build(){
    if(pop) return; pop=document.createElement('div'); pop.id='fabPop'; pop.hidden=true;
    document.body.appendChild(pop);
    pop.addEventListener('click',e=>{const b=e.target.closest('[data-i]'); if(!b) return; close(); ITEMS[+b.dataset.i][2]();});
    document.addEventListener('click',e=>{if(!pop.hidden&&!e.target.closest('#fabPop,.menu-btn')) close()});
  }
  function render(){
    const keys=['neoyangon_groq_keys','neoyangon_assembly_keys','neoyangon_gladia_keys','neoyangon_gemini_keys'].reduce((n,k)=>n+lsn(k),0);
    const m=$('tlModel'), model=m?m.value.replace(/^gemini-/,''):'—';
    const dark=document.documentElement.getAttribute('data-theme')!=='light';
    pop.innerHTML=`<div class="fp-chips"><span><i class="fa-solid fa-key"></i> KEYS: <b>${keys}</b></span><span><i class="fa-solid fa-microchip"></i> MODEL: <b>${model}</b></span></div>`+
      ITEMS.map((it,i)=>it==='-'?'<hr>':it[0]==='theme'
        ?`<button type="button" data-i="${i}"><i class="fa-solid fa-${dark?'sun':'moon'}"></i>${dark?'LIGHT':'DARK'}</button>`
        :`<button type="button" data-i="${i}"><i class="fa-solid ${it[0]}"></i>${it[1]}</button>`).join('');
  }
  function open(){build();render();pop.hidden=false}
  function close(){if(pop)pop.hidden=true}
  document.addEventListener('click',e=>{
    const b=e.target.closest('.menu-btn'); if(!b||!mq.matches) return;
    e.stopImmediatePropagation(); e.preventDefault(); (pop&&!pop.hidden)?close():open();
  },true);
})();
