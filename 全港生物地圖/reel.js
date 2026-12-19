// One continuous strip. Images stay in a small texture cache, independent of catalogue size.
function createWildlifeReel(openAnimal) {
  if (document.documentElement.dataset.embed !== 'atlas' || innerWidth < 761) return null;
  document.documentElement.classList.add('has-reel');
  const panel = document.querySelector('.side-panel');
  const sourceMarkup = '來源：照片<a href="https://www.inaturalist.org/" target="_blank" rel="noopener">iNaturalist</a>&nbsp;&nbsp;數據<a href="https://www.gbif.org/" target="_blank" rel="noopener">GBIF</a>';
  const mapCitation = document.createElement('p');
  mapCitation.className = 'map-citation';
  mapCitation.innerHTML = '來源：數據<a href="https://www.gbif.org/" target="_blank" rel="noopener">GBIF</a>';
  document.querySelector('.map-panel').append(mapCitation);
  const reel = document.createElement('section');
  reel.className = 'reel';
  reel.setAttribute('aria-label', '野生動物相片畫卷');
  const icon = d => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
  const toggle = document.createElement('button');
  toggle.className = 'reel-switch';
  toggle.type = 'button';
  toggle.hidden = true;
  panel.querySelector('.side-head').append(toggle);
  const controls = document.createElement('div');
  controls.className = 'atlas-controls';
  panel.before(controls);
  controls.append(panel.querySelector('.side-head'), panel.querySelector('.filter-row'));
  const searchStatus=document.createElement('p');
  searchStatus.className='reel-search-status';
  searchStatus.setAttribute('role','status');
  searchStatus.hidden=true;
  controls.append(searchStatus);
  reel.innerHTML = `
    <div class="reel-stage" tabindex="0" role="group" aria-label="動物照片。左右鍵瀏覽，按 Enter 查看分布，空白鍵暫停或播放" aria-describedby="reel-help">
      <canvas aria-hidden="true"></canvas>
    </div>
    <div class="reel-bar">
      <p class="reel-help" id="reel-help">拖動或滾動畫卷，點選照片查看分布。</p>
    </div>`;
  panel.querySelector('.animal-list').before(reel);
  const note=document.getElementById('map-observation-card');
  panel.append(note);
  note.setAttribute('aria-labelledby','observation-name');
  const noteContent=note.querySelector('.observation-content');
  const noteMeta=note.querySelector('.observation-eyebrow');
  noteMeta.replaceChildren(document.getElementById('observation-category'),document.getElementById('observation-record-count'));
  noteContent.querySelector('.observation-scientific').after(noteMeta);
  document.getElementById('observation-credit').hidden=true;
  document.getElementById('observation-habitat-text').hidden=true;
  noteMeta.hidden=true;
  note.querySelector('.observation-facts').hidden=true;
  document.getElementById('observation-link').hidden=true;
  note.querySelector('.observation-habitat h5').textContent='出現紀錄較多的地區：';
  const sourceLinks=document.createElement('p');
  sourceLinks.className='observation-source-links';
  sourceLinks.innerHTML=sourceMarkup;
  noteContent.append(sourceLinks);
  const syncNote=()=>panel.classList.toggle('has-observation',!note.hidden);
  new MutationObserver(syncNote).observe(note,{attributes:true,attributeFilter:['hidden']});
  syncNote();
  const stage = reel.querySelector('.reel-stage');
  const canvas = reel.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cache = new Map();
  const frameW = 600, frameH = 462;
  const offset = { value: 0 };
  let items = [], selected = null, listMode = false, inView = false;
  let width = 0, height = 0, mesh = [], hovered = null, focused = 0;
  let playing = !motion.matches, paused = false, drag = null, suppressClick = false;
  let dirty = false, raf = 0, glide = null, engine = null;
  let resumeTimer = 0;
  const wrap = n => ((n % items.length) + items.length) % items.length;
  const label = animal => animal.chineseName || animal.name || '野生動物';
  const isFilm = () => panel.classList.contains('show-film');
  const visible = () => inView && isFilm() && !document.hidden;
  const running = () => playing && !paused && !drag && !resumeTimer && visible() && items.length > 1;

  // One sheet per nearby species, with transparent sprocket holes and a handwritten edge.
  function paint(slot) {
    const {image, sheet, index} = slot;
    const animal = items[index];
    const pen = sheet.getContext('2d');
    const ink = pen.createLinearGradient(0,0,0,frameH);
    ink.addColorStop(0,'#375846'); ink.addColorStop(.5,'#162e26'); ink.addColorStop(1,'#203b30');
    pen.fillStyle = ink;
    pen.fillRect(0,0,frameW,frameH);
    for (let i=0;i<10;i++) {
      for (const y of [36,frameH-39]) {
        pen.beginPath();
        pen.roundRect(14 + 60*i,y,32,24,5);
        pen.save();
        pen.globalCompositeOperation='destination-out';
        pen.fill();
        pen.restore();
      }
    }
    const x=10, y=72, w=580, h=338;
    pen.fillStyle='#dce2c7';
    pen.fillRect(x,y,w,h);
    if (image.naturalWidth && image.naturalHeight) {
      const scale = Math.max(w/image.naturalWidth,h/image.naturalHeight);
      const cropW=w/scale, cropH=h/scale;
      pen.drawImage(image,(image.naturalWidth-cropW)/2,(image.naturalHeight-cropH)/2,cropW,cropH,x,y,w,h);
    } else {
      pen.fillStyle='#34553f'; pen.textAlign='center';
      pen.font='36px ReelHand, sans-serif';
      pen.fillText(label(animal),300,239,520);
      pen.font='21px sans-serif';
      pen.fillText(slot.failed?'暫無照片 · 點選查看分布':'載入中…',300,281);
    }
    pen.textAlign='left';
    pen.font='25px ReelHand,"PingFang TC",sans-serif';
    pen.fillStyle='#fff8db';
    pen.fillText(label(animal),14,26,405);
    pen.font='bold 21px "Arial Rounded MT Bold",sans-serif'; pen.textAlign='right';
    pen.fillStyle='#f8d88e';
    pen.fillText(String(index+1).padStart(3,'0')+'  ▸',580,24);
  }
  function texture(index) {
    if (cache.has(index)) return cache.get(index).sheet;
    const sheet = document.createElement('canvas');
    sheet.width=frameW; sheet.height=frameH;
    const image=new Image();
    const slot={index, sheet, image};
    cache.set(index,slot);
    paint(slot);
    image.decoding='async';
    image.referrerPolicy='no-referrer';
    image.onload=image.onerror=event=>{
      if (cache.get(index)!==slot) return;
      slot.failed=event.type==='error';
      paint(slot);
      invalidate();
    };
    if (items[index].photo) image.src=items[index].photo;
    else { slot.failed=true; paint(slot); }
    return sheet;
  }

  // Project a three-turn roll. Tangent reversals join the front and back of the strip.
  // Each section returns x, centre y, height, horizontal lean and shade at the same seam.
  function section(layer,u) {
    const pi=Math.PI;
    const scale=Math.min(height,width*.75);
    const mid=height*.465;
    let x,cy,h,skew,shade;
    if (layer===0) {
      x=.144+.84*(1-Math.cos(u*1.56));
      cy=-.155-.425*u+.04*Math.sin(u*pi);
      h=.341-.064*u; skew=-.058+.03*u;
      shade=.15+.41*Math.pow(1-u,5);
    } else if (layer===1) {
      x=.144+.834*(1-Math.cos(u*pi))/2;
      cy=-.155+.152*u+.045*Math.sin(u*pi);
      h=.341+.048*u; skew=-.058+.011*u;
      shade=.22+.34*Math.pow(Math.abs(2*u-1),6);
    } else {
      x=.978-1.07*(1-Math.cos(u*1.56));
      cy=-.003+.264*Math.sin(2.55*u)+.023*u;
      h=.389+.109*Math.sin(2.47*u);
      skew=-.047-.018*Math.sin(pi*u);
      shade=.56*Math.pow(1-u,8)+.09*Math.pow(u,6);
    }
    return {x:x*width, y:mid+cy*scale, h:h*scale, skew:skew*scale, shade};
  }
  // Sample vertical strips only when dimensions change. Depth order is rear to front.
  const turns = [[-4.1,-8.6],[-4.1,.15],[.15,3.69]];
  function resize(){
    width=stage.clientWidth; height=stage.clientHeight;
    if (!width || !height) return;
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*ratio); canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    mesh=[];
    for(let k=0;k<3;k++){
      const [start,end]=turns[k];
      const slices=Math.ceil(width/2.3);
      let a=section(k,0);
      for(let j=1;j<=slices;j++){
        const b=section(k,j/slices);
        const left=b.x<a.x?b:a, right=left===a?b:a;
        const dx=right.x-left.x, dy=right.y-left.y;
        const step=(end-start)/slices;
        if(dx>.01) mesh.push({
          x:left.x, y:left.y, dx,dy,
          h:(a.h+b.h)/2, sk:(a.skew+b.skew)/2,
          shade:(a.shade+b.shade)/2,
          from:start+step*(j-.5), span:Math.abs(step), flip:k!==1
        });
        a=b;
      }
    }
    invalidate();
  }
  function invalidate(){
    dirty=true;
    if(visible()&&!raf)raf=requestAnimationFrame(draw);
  }
  function draw(){
    raf=0;
    if(!visible()||!items.length||!width||!height||!dirty)return;
    dirty=false;
    const ratio=canvas.width/width;
    ctx.clearRect(0,0,width,height);
    const used=new Set();
    const pos=offset.value;
    ctx.save();
    for(const part of mesh){
      const t=pos+part.from;
      const index=wrap(Math.floor(t));
      const textureX=(part.flip ? 1-(t-Math.floor(t)) : t-Math.floor(t))*frameW;
      const sw=Math.max(1,part.span*frameW);
      const sx=Math.max(0,Math.min(frameW-sw,textureX-sw/2));
      const {x,y,sk,dx,dy,h}=part;
      const rise=dy/dx;
      const correction=h-sk*rise;
      if(correction<2)continue;
      used.add(index);
      const sheet=texture(index);
      ctx.setTransform(ratio,ratio*rise,ratio*sk/h,ratio,ratio*x,ratio*y);
      ctx.drawImage(sheet,sx,0,sw,frameH,0,-h/2,dx+.68,h);
      if(part.shade>.012){
        ctx.fillStyle='rgba(9,27,20,'+part.shade.toFixed(2)+')';
        ctx.fillRect(0,-h/2,dx+.3,h);
      }
      if(selected===items[index].key || hovered===index){
        ctx.fillStyle=hovered===index?'#ffea93':'#f1c06c';
        ctx.fillRect(0,-h*.35,dx+.8,2);
        ctx.fillRect(0,h*.39,dx+.8,2);
      }
    }
    ctx.restore();
    if(items.length>12){
      for(const delta of [-10,-9,5,6]){
        const n=wrap(Math.floor(pos)+delta);
        used.add(n);
        texture(n);
      }
    }
    for(const [i,slot] of cache)if(!used.has(i)){
      slot.image.onload=slot.image.onerror=null;
      cache.delete(i);
    }
    focused=hovered??wrap(Math.floor(pos+2.4));
  }
  function hit(event){
    const rect=stage.getBoundingClientRect();
    const x=event.clientX-rect.left,y=event.clientY-rect.top;
    for(let i=mesh.length-1;i>=0;i--){
      const p=mesh[i], ry=(y-p.y-p.dy*(x-p.x)/p.dx)/(p.h-p.dy*p.sk/p.dx);
      const rx=x-p.x-ry*p.sk;
      if(rx>=-.35 && rx<=p.dx+.35 && Math.abs(ry)<.5)return wrap(Math.floor(offset.value+p.from));
    }
    return null;
  }
  function redrawTicker(){
    if (!engine) return;
    if(running())engine.ticker.add(tick);
    else engine.ticker.remove(tick);
  }
  function tick(time,delta){
    if(!running())return;
    offset.value+=Math.min(delta,50)/6800;
    invalidate();
  }
  function stop(){
    glide?.kill(); glide=null;
  }
  function cancelResume(){
    clearTimeout(resumeTimer);
    resumeTimer=0;
  }
  function resumeAfterInteraction(){
    cancelResume();
    resumeTimer=setTimeout(()=>{
      resumeTimer=0;
      paused=false;
      hovered=null;
      redrawTicker();
      invalidate();
    },1200);
  }
  function mode(on){
    cancelResume();
    playing=on;
    if(on)paused=false;
    redrawTicker();
  }
  function move(target,seconds=.42){
    stop();
    hovered=null;
    paused=true;
    redrawTicker();
    if(engine&&!motion.matches){
      glide=engine.to(offset,{value:target,duration:seconds,ease:'power3.out',onUpdate:invalidate});
    }else{offset.value=target;invalidate();}
    resumeAfterInteraction();
  }
  function open(index){
    stop();cancelResume();paused=true;redrawTicker();
    if(items[index])openAnimal(items[index].key);
  }
  stage.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','Enter',' '].includes(e.key)){
      e.preventDefault();
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')move(offset.value+(e.key==='ArrowRight'?1:-1));
      else if(e.key===' '){stop();mode(!playing);}
      else open(focused);
    }
  };
  stage.onpointerenter=()=>{paused=true;redrawTicker();};
  stage.onpointerleave=()=>{paused=false;hovered=null;redrawTicker();invalidate();};
  stage.onpointermove=e=>{
    if(drag)return;
    const h=hit(e);
    if(hovered!==h){hovered=h;invalidate();}
  };
  stage.addEventListener('click',e=>{
    if(suppressClick){suppressClick=false;return;}
    const index=hit(e);
    if(index!==null)open(index);
  });
  stage.addEventListener('wheel',e=>{
    if(e.ctrlKey || items.length<2)return;
    e.preventDefault();
    const amount=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    const delta=amount*(e.deltaMode===1?16:e.deltaMode===2?height:1);
    const target=glide?.isActive()?glide.vars.value:offset.value;
    move(target+Math.max(-2,Math.min(2,delta/Math.max(120,width*.31))),.33);
  },{passive:false});
  function startDrag(x){
    stop();cancelResume();paused=true;suppressClick=false;
    drag={x,start:offset.value,prev:x,time:performance.now(),speed:0};
    redrawTicker();
  }
  function dragTo(x){
    if(!drag)return;
    const elapsed=performance.now()-drag.time;
    if(Math.abs(x-drag.x)>4)suppressClick=true;
    if(!suppressClick)return;
    const step=Math.max(width*.33,120);
    drag.speed=(x-drag.prev)/step/Math.max(8,elapsed);
    drag.time=performance.now();drag.prev=x;
    offset.value=drag.start+(x-drag.x)/step;
    hovered=null;
    invalidate();
  }
  function release(){
    if(!drag)return;
    const drift=performance.now()-drag.time<85?Math.max(-2,Math.min(2,drag.speed*175)):0;
    drag=null;
    if(suppressClick)move(offset.value+drift,.6);
    else redrawTicker();
  }
  function nativePress(e){
    if(e.button!==0)return;
    stage.setPointerCapture(e.pointerId);
    startDrag(e.clientX);
  }
  function nativeMove(e){if(drag)dragTo(e.clientX);}
  stage.addEventListener('pointerdown',nativePress);
  stage.addEventListener('pointermove',nativeMove);
  stage.addEventListener('lostpointercapture',release);
  function connect(){
    if(!window.gsap || engine)return;
    engine=window.gsap;
    if(window.Draggable){
      engine.registerPlugin(window.Draggable);
      stage.removeEventListener('pointerdown',nativePress);
      stage.removeEventListener('pointermove',nativeMove);
      stage.removeEventListener('lostpointercapture',release);
      const proxy=document.createElement('div');
      proxy.hidden=true;
      stage.append(proxy);
      window.Draggable.create(proxy,{
        trigger:stage,type:'x',minimumMovement:4,allowEventDefault:true,
        onPress(){startDrag(this.pointerX);},
        onDrag(){dragTo(this.pointerX);},
        onRelease(){release();}
      });
    }
    redrawTicker();
  }
  window.addEventListener('reel-engine-ready',connect);
  connect();
  mode(playing);
  motion.addEventListener('change',e=>{if(e.matches){stop();mode(false);}});
  new ResizeObserver(resize).observe(stage);
  document.fonts.load('25px ReelHand').then(()=>{
    for(const slot of cache.values())paint(slot);
    invalidate();
  });
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    redrawTicker();
    if(inView)invalidate();
  }).observe(stage);
  document.addEventListener('visibilitychange',()=>{redrawTicker();invalidate();});
  function setMode(){
    const show=!listMode && items.length>0;
    panel.classList.toggle('show-film',show);
    toggle.hidden=!items.length;
    toggle.innerHTML=show?icon('M4 6h16M4 12h16M4 18h16')+'清單':icon('M3 5h18v14H3zM7 5v14M17 5v14')+'畫卷';
    redrawTicker();
    if(show){resize();invalidate();}
  }
  let lastList,renderRows;
  toggle.onclick=()=>{
    listMode=!listMode;
    setMode();
    if(listMode)renderRows(lastList);
  };
  function update(animals,key,rows) {
    lastList=animals;renderRows=rows;
    const different=items.length!==animals.length || animals.some((a,i)=>a.key!==items[i].key || a.photo!==items[i].photo);
    selected=key;
    if(different){
      stop();cache.clear();hovered=null;
      items=animals;
      offset.value=-1.9;
      focused=0;
    }
    setMode();
    if(!isFilm())rows(animals);
  }
  update.searchStatus=message=>{
    searchStatus.textContent=message;
    searchStatus.hidden=!message;
  };
  update.seek=key=>{
    const index=items.findIndex(animal=>animal.key===key);
    if(index<0)return;
    listMode=false;
    setMode();
    const base=index-1.9;
    const target=base+Math.round((offset.value-base)/items.length)*items.length;
    const distance=target-offset.value;
    // Keep distant jumps short so seeking does not request hundreds of intermediate photos.
    if(Math.abs(distance)>3.5)offset.value=target-Math.sign(distance)*3.5;
    move(target,.75);
  };
  return update;
}

// Loading the animation library must not hold up the map or the photo catalogue.
if(document.documentElement.dataset.embed==='atlas' && innerWidth>=761){
  const script=(file,ready)=>{
    const tag=document.createElement('script');
    tag.src='https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/'+file+'.min.js';
    tag.onload=tag.onerror=ready;
    document.head.append(tag);
  };
  const ready=()=>window.dispatchEvent(new Event('reel-engine-ready'));
  script('gsap',()=>window.gsap?script('Draggable',ready):ready());
}
