(() => {
  'use strict';
  const stage = document.getElementById('gacha');
  const find = selector => stage.querySelector(selector);
  const dial = find('#gacha-dial');
  const draw = find('#gacha-draw');
  const ball = find('#gacha-ball');
  const modes = stage.querySelectorAll('.gacha-modes button');
  const emptyMessage = find('#gacha-empty');
  const housing = find('.housing');
  const shadow = find('.ball-shadow');
  const glow = find('.tunnel-glow');
  const dialog = find('#gacha-journal');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const entry = document.getElementById('visit-gacha');
  const menu = document.querySelector('.menu-toggle');
  const onScreen = el => el.scrollIntoView({ block: 'start', behavior: motion.matches ? 'instant' : 'smooth' });
  entry.addEventListener('click', () => {
    if (menu.getAttribute('aria-expanded') === 'true') menu.click();
    onScreen(stage);
    find('#gacha-name').focus({preventScroll:true});
  });
  const species = window.GACHA_SPECIES || [];
  const key = 'wild-hong-kong.gacha.species.v2';
  const speciesKeys = new Set(species.map(animal => animal.key));
  const collected = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) saved.forEach(id => {
      if (speciesKeys.has(id)) collected.add(id);
    });
  } catch { /* Drawing also works without local storage. */ }
  let current = -1;
  let mode = 'random';
  const all = species.map((_, i) => i);
  function drawPool() {
    if (mode === 'random') return all;
    const favorites = window.getWildHKFavoriteKeys();
    return all.filter(i => favorites.has(species[i].key));
  }
  function choose() {
    const pool = drawPool();
    if (!pool.length) return -1;
    const unseen = pool.filter(i => !collected.has(species[i].key));
    const choices = unseen.length ? unseen : pool.filter(i => pool.length === 1 || i !== current);
    return choices[Math.floor(Math.random() * choices.length)];
  }
  function frame(el, i) {
    el.style.setProperty('--frame-x', (i%4*100/3) + '%');
    el.style.setProperty('--frame-y', Math.floor(i/4)*100 + '%');
  }
  const status = {
    ready:'扭一顆',
    mixing:'轉動中',
    dropping:'出蛋中',
    landed:'打開扭蛋',
    opening:'開蛋中'
  };
  const is = s => stage.dataset.state === s;
  function state(s) {
    stage.dataset.state = s;
    const ready = is('ready');
    const count = ready ? drawPool().length : 0;
    const empty = ready && !count;
    draw.querySelector('span').textContent = status[s];
    for (const button of modes) {
      button.disabled = !ready;
      button.setAttribute('aria-pressed', String(mode === button.dataset.mode));
    }
    dial.disabled = !ready || empty;
    ball.disabled = !is('landed');
    draw.disabled = empty || (!ready && !is('landed'));
    draw.hidden = empty && species.length > 0;
    emptyMessage.hidden = !empty;
    emptyMessage.textContent = mode === 'favorites'
      ? '收藏中暫時沒有可扭出的物種。'
      : '物種資料暫時未能載入。';
  }
  for (const button of modes) {
    button.onclick = () => {
      if (!is('ready') || drag) return;
      mode = button.dataset.mode;
      state('ready');
    };
  }
  window.addEventListener('wildhk-favorites-change', () => {
    if (mode === 'favorites' && is('ready')) state('ready');
  });
  state('ready');

  // Match the reference's resting stack. Foreground capsules cover the rear row.
  const pile = [
    [177,278,46,3],[313,266,47,4],[139,320,48,6],
    [128,376,46,2],[392,377,46,0],[232,382,46,6],
    [248,249,55,0],[353,270,52,2],[164,321,54,1],
    [379,344,53,4],[272,334,55,3],[161,410,54,5],
    [365,412,49,7],[264,416,55,6]
  ].map(([x,y,r,i])=>({x,y,r,i}));
  const atlas = new Image();
  atlas.src = './扭蛋機/capsules.webp';
  const bowl = find('.bowl');
  const ctx = bowl.getContext('2d');
  const inside = new Path2D('M138 192 Q243 168 375 191 C460 243 472 357 424 426 Q289 454 93 428 C36 338 76 224 138 192Z');
  const clamp = a => Math.min(1,Math.max(0,a));
  function mix(positions, elapsed) {
    if (!atlas.naturalWidth || !ctx) return;
    ctx.setTransform(2,0,0,2,0,-320);
    ctx.clearRect(0,160,512,295);
    ctx.save();
    ctx.clip(inside);
    const tint=ctx.createRadialGradient(229,292,18,254,321,206);
    tint.addColorStop(0,'#ffffef');
    tint.addColorStop(.72,'#d9eee5');
    tint.addColorStop(1,'#95b2ad');
    ctx.fillStyle=tint;
    ctx.fillRect(50,160,410,295);
    positions.forEach(({x,y,angle},k) => {
      const {i,r} = pile[k];
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle*Math.PI/180);
      ctx.globalAlpha = k<6 ? .8 : 1;
      ctx.drawImage(atlas,i%4*190,Math.floor(i/4)*190,190,190,-r,-r,r*2,r*2);
      ctx.restore();
    });
    // The reflections stay fixed to the bowl as the capsule pile moves.
    ctx.fillStyle='rgba(249,255,252,.13)';
    ctx.fillRect(50,160,410,295);
    for (const [x,y,w,h,angle] of [[126,241,45,12,-.89],[95,294,18,6,-1.16],[403,255,65,7,1.02],[415,259,40,3,1.12]]) {
      ctx.beginPath();
      ctx.ellipse(x,y,w,h,angle,0,Math.PI*2);
      ctx.fillStyle='rgba(255,255,255,.85)';
      ctx.fill();
    }
    ctx.restore();
    bowl.style.opacity=clamp(Math.min(elapsed/100,(1550-elapsed)/170));
  }

  function tween(duration, paint) {
    return new Promise(done => {
      const start = performance.now();
      function tick(now) {
        const t=motion.matches ? 1 : clamp((now-start)/duration);
        paint(t);
        if (t<1) requestAnimationFrame(tick);
        else done();
      }
      tick(start);
    });
  }

  const turn = deg => { dial.style.transform='rotate('+deg+'deg)'; };
  const wantsFocus = () => document.activeElement === document.body || document.activeElement === draw || document.activeElement === dial;
  async function crank(deg=0) {
    if (!is('ready')) return;
    const chosen = choose();
    if (chosen < 0) {
      turn(0);
      state('ready');
      return;
    }
    stage.classList.add('tried');
    state('mixing');
    current=chosen;
    frame(ball,Math.floor(Math.random()*8));
    const sample = window.createCapsuleMixer(pile);
    await tween(1750,t => {
      const ms=t*1750;
      const u=clamp(ms/820);
      const progress=u*u*(3-2*u);
      turn(deg+(360-deg)*progress);
      const elapsed=Math.max(0,ms-200);
      if (elapsed>0 && t<1) {
        mix(sample(elapsed),elapsed);
        const force=clamp(elapsed/220)*clamp((1440-elapsed)/480);
        housing.style.transform='rotate('+(force*1.5*Math.sin(elapsed/34))+'deg) translateX('+(force*.7*Math.sin(elapsed/19))+'%)';
        glow.style.opacity=clamp((elapsed-910)/550);
      }
    });
    bowl.style.opacity=0;
    housing.style.transform='';
    turn(0);
    state('dropping');
    ball.hidden=false;

    // Start behind the chute, roll over the lip, then make two ballistic bounces.
    await tween(930,t => {
      const leave=clamp(t/.28);
      const fall=clamp((t-.28)/.29);
      const bounce=clamp((t-.57)/.25);
      const hop=clamp((t-.82)/.18);
      const x=270+80*(t<.28 ? .10*leave : .1+.9*(1-((1-t)/.72)**1.65));
      const y=642+43*leave*leave+76*fall*fall-110*bounce*(1-bounce)-30*hop*(1-hop);
      const size=.39+.29*leave+.32*fall;
      const squash=.09*clamp(1-Math.abs(t-.57)*26)+.04*clamp(1-Math.abs(t-.82)*33);
      ball.style.transform='translate('+((x-350)/1.536)+'%,'+((y-761)/1.536)+'%) scale('+(size+squash)+','+(size-squash)+') rotate('+((t-1)*138)+'deg)';
      ball.style.opacity=clamp(t*7);
      ball.style.filter='brightness('+(.33+.67*leave)+')';
      shadow.style.transform='translateX('+((x-350)/1.792)+'%) scale('+(.6+.4*fall-.19*Math.sin(bounce*Math.PI))+')';
      shadow.style.opacity=clamp((t-.18)*3);
      glow.style.opacity=1-leave;

    });
    ball.style.transform=ball.style.opacity=ball.style.filter='';
    shadow.style.opacity=shadow.style.transform='';
    state('landed');
    if (wantsFocus()) ball.focus({preventScroll:true});
  }

  // Click, keyboard, and pointer-captured rotation share one transaction.
  let drag=null;
  function polar(e) {
    const b=dial.getBoundingClientRect();
    return Math.atan2(e.clientY-b.top-b.height/2,e.clientX-b.left-b.width/2)*180/Math.PI;
  }
  dial.onpointerdown=e=>{
    if (!is('ready') || !e.isPrimary || e.button!==0) return;
    dial.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,last:polar(e),deg:0,x:e.clientX,y:e.clientY,moved:false};
    stage.classList.add('tried');
  };
  dial.onpointermove=e=>{
    if (!drag || e.pointerId!==drag.id) return;
    const next=polar(e);
    const delta=(next-drag.last+540)%360-180;
    drag.last=next;
    if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5) drag.moved=true;
    if (!drag.moved) return;
    const a=drag.deg;
    drag.deg=Math.max(0,Math.min(300,a+delta));
    turn(drag.deg);
  };
  function release(e) {
    if (!drag || e.pointerId!==drag.id) return;
    const {deg,moved}=drag;
    drag=null;
    if (e.type==='pointerup' && (!moved || deg>=45)) crank(deg);
    else {
      turn(0);
      if (!motion.matches) dial.animate([{transform:'rotate('+deg+'deg)'},{transform:'rotate(0deg)'}],{duration:220,easing:'ease-out'});
    }
  }
  dial.onpointerup=dial.onpointercancel=dial.onlostpointercapture=release;
  dial.onclick=e=>{ if (!e.detail && !drag) crank(); };
  draw.onclick=()=>{ if (!drag) is('landed') ? openBall() : crank(); };
  ball.onclick=()=>openBall();

  function burst() {
    if (motion.matches) return;
    const host=find('.burst');
    for(let i=0;i<19;i++) {
      const particle=document.createElement('i');
      const a=Math.PI*2*i/19;
      const r=58+Math.random()*83;
      particle.style.background=['#ffba38','#ff9983','#94cb98','#fff2af'][i%4];
      host.append(particle);
      particle.animate([
        {transform:'translate(-4px,0) scale(.4)'},
        {transform:'translate('+Math.cos(a)*r+'px,'+(Math.sin(a)*r-44)+'px) rotate(180deg)',opacity:1,offset:.58},
        {transform:'translate('+Math.cos(a)*r*1.17+'px,'+(Math.sin(a)*r+24)+'px) rotate(260deg)',opacity:0}
      ],{duration:620+Math.random()*160,easing:'ease-out'}).onfinish=()=>particle.remove();
    }
  }
  async function openBall() {
    if (!is('landed')) return;
    state('opening');
    const halves=ball.querySelectorAll('.shell');
    burst();
    await tween(540,t=>{
      const u=1-(1-t)**3;
      halves[0].style.transform='translate(-'+(u*28)+'%,-'+(u*69)+'%) rotate(-'+u*29+'deg)';
      halves[1].style.transform='translate('+(u*13)+'%,'+(u*16)+'%) rotate('+u*17+'deg)';
      ball.style.opacity=clamp((1-t)*2);
      shadow.style.opacity=1-t;
    });
    ball.hidden=true;
    ball.style.opacity=shadow.style.opacity='';
    halves.forEach(el=>el.style.transform='');
    const speciesKey=species[current].key;
    const isNew=!collected.has(speciesKey);
    collected.add(speciesKey);
    try { localStorage.setItem(key,JSON.stringify([...collected])); }
    catch { /* Keep this session's discoveries when storage is unavailable. */ }
    state('ready');
    showCard(current,isNew ? '新發現' : '再次遇見');
  }

  const closeButton=find('.close-paper');
  const number=find('#journal-index');
  const picture=find('#journal-picture');
  const title=find('#journal-title');
  const fact=find('#journal-fact');
  const scientific=find('#journal-scientific');
  const attribution=find('#journal-attribution');
  const photo=find('#journal-photo');
  const photoStatus=find('#journal-photo-status');
  const again=find('#another');
  const favorite=find('#journal-favorite');
  let returnTo=draw;
  function showPaper() {
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    closeButton.focus({preventScroll:true});
    if (!motion.matches) dialog.animate([
      {opacity:0,transform:'translateY(24px) scale(.87) rotate(-4deg)'},
      {opacity:1,transform:'translateY(-4px) scale(1.012) rotate(1deg)',offset:.72},
      {opacity:1,transform:'none'}
    ],{duration:320,easing:'ease-out'});
  }
  function renderAttribution(sourceText) {
    attribution.replaceChildren();
    attribution.hidden=!sourceText;
    if (!sourceText) return;
    const wikipediaUrl=sourceText.match(/https?:\/\/(?:[a-z0-9-]+\.)?wikipedia\.org\/[^\s；;。]+/i)?.[0];
    if (sourceText.includes('文字摘錄自維基百科貢獻者') && wikipediaUrl) {
      const link=document.createElement('a');
      link.textContent='維基百科貢獻者';
      link.href=wikipediaUrl;
      link.target='_blank';
      link.rel='noopener noreferrer';
      if (sourceText.includes('CC BY-SA')) link.title='原文採用 CC BY-SA 授權';
      attribution.append('【資料來源】文字摘錄自',link,'（經 iNaturalist 並轉為繁體）');
    } else {
      attribution.textContent=sourceText.replace(/[；;]\s*物種資料[：:][\s\S]*$/,'。');
    }
  }
  function showCard(i,label) {
    const animal=species[i];
    if (label) returnTo=draw;
    number.textContent=(label || '野生圖鑑')+'  ·  No. '+String(i+1).padStart(3,'0');
    picture.hidden=false;
    title.textContent=animal.name;
    scientific.textContent=animal.scientificName;
    scientific.hidden=animal.name===animal.scientificName;
    const sourceStart=animal.introduction.indexOf('【資料來源】');
    fact.textContent=sourceStart<0 ? animal.introduction : animal.introduction.slice(0,sourceStart);
    renderAttribution(sourceStart<0 ? '' : animal.introduction.slice(sourceStart));
    photo.hidden=true;
    photo.removeAttribute('src');
    photo.alt=animal.name;
    photoStatus.hidden=false;
    photoStatus.textContent=animal.photo ? '照片載入中…' : '此物種暫無照片';
    picture.classList.remove('has-photo');
    photo.onload=()=>{
      photo.hidden=false;
      photoStatus.hidden=true;
      picture.classList.add('has-photo');
    };
    photo.onerror=()=>{
      photo.hidden=true;
      photoStatus.hidden=false;
      photoStatus.textContent='照片暫時無法載入，可前往 iNaturalist 查看。';
      picture.classList.remove('has-photo');
    };
    if (animal.photo) photo.src=animal.photo;
    updateFavoriteButton();
    again.textContent=is('landed')?'打開扭蛋':'再扭一顆';
    showPaper();
  }
  function updateFavoriteButton(){
    const animal=species[current];
    if(!animal||!favorite)return;
    const saved=window.getWildHKFavoriteKeys?.().has(animal.key)||false;
    favorite.textContent=saved?'✓ 已收藏':'＋ 加入收藏';
    favorite.setAttribute('aria-pressed',String(saved));
  }
  favorite.onclick=()=>{
    const animal=species[current];
    if(!animal)return;
    const saved=window.getWildHKFavoriteKeys?.().has(animal.key)||false;
    window.setWildHKFavorite?.(animal,!saved);
    updateFavoriteButton();
  };
  window.addEventListener('wildhk-favorites-change',updateFavoriteButton);
  closeButton.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog) dialog.close();};
  dialog.onclose=()=>{
    if (!dialog.open && is('ready')) returnTo.focus({preventScroll:true});
  };
  again.onclick=()=>{
    dialog.close();
    if(is('landed')) openBall();
    else crank();
  };
})();
