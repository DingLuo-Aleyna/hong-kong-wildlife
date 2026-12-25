// Hand-cut paper clues, kept from the neighbourhood edition.
const drawings = [
  '<path fill="#ffda70" d="M21 19H7Q7 39 26 39L25 33Q15 34 13 25H22ZM43 19H57Q57 39 38 39L39 33Q49 34 51 25H42Z"/><path fill="#eaa13d" d="M29 37H35L37 48H44L45 54H19L20 48H27Z"/><path fill="#ffd45d" d="M16 13L48 12Q48 38 32 42Q18 40 16 13Z"/><path d="M20 17L44 16" stroke="#fff9ca"/><path d="M26 32Q24 21 39 20Q39 34 28 32L25 36L34 25" fill="#fffbea" stroke-width="1.7"/>',
  '<path fill="#7cdbe0" d="M6 27L16 14H43L55 27L31 54Z"/><path fill="#3cafd3" d="M6 27H55L31 54Z"/><path fill="#a2e7ed" d="M19 27L30 14L42 27L31 54Z"/><path d="M16 14L19 27M43 14L42 27"/><path fill="#fff9bf" d="M50 5L53 13L61 16L53 19L50 27L47 19L39 16L47 13Z"/>',
  '<path d="M31 58Q12 38 12 25C12 1 53 1 53 25Q53 37 31 58Z" fill="#f17e6c"/><path d="M32 37C8 23 27 14 32 22C39 13 55 24 32 37Z" fill="#fffcdd" stroke-width="2"/><path d="M18 19Q21 14 27 13" stroke="#ffd1a2"/>',
  '<path d="M10 14L54 13L55 54H9Z" fill="#fffbe0"/><path d="M10 14L54 13V26L10 27Z" fill="#80c7e1"/><path d="M21 9V19M43 9V19" stroke-width="5"/><path d="M30 45Q18 32 44 30Q42 50 30 45L25 49L38 36" fill="#f49b4d" stroke-width="2"/>',
  '<path fill="#6cb493" d="M9 10H53V54H9Z"/><path fill="#31584b" d="M15 16H47V48H15Z"/><path d="M9 10L24 17V58L9 53Z" fill="#8ed7ae"/><path d="M9 30L23 33M16 14V54M5 54H57"/><path stroke="#ffdc63" stroke-width="5.5" d="M31 24C31 14 48 14 46 25Q45 29 39 30L38 35M38 42V43"/>'
];
function sticker(i) {
  const art=drawings[i];
  return '<svg viewBox="0 0 64 64" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round" fill="none"><g stroke="#fffdf1" stroke-width="10">'+art.replace(/stroke(-width)?="[^"]+"/g,'')+'</g><g stroke="#34463b" stroke-width="2.6">'+art+'</g></svg>';
}

const $=id=>document.getElementById(id);
const embeddedJourney=document.documentElement.dataset.embed==='journey';
const explorerMain=document.querySelector('main.explorer');
const topics=['街坊常客','足跡較廣','近年紀錄','較少紀錄','再認識一位'];
const map=L.map('map',{center:[22.32,114.16],zoom:8,zoomControl:false,attributionControl:false,scrollWheelZoom:!embeddedJourney,zoomSnap:.1,zoomDelta:1,minZoom:8,maxZoom:13.5,maxBoundsViscosity:.86});
const tileLayer=L.tileLayer('../basemap/{z}/{x}/{y}.webp',{minZoom:8,maxNativeZoom:12,maxZoom:13.5,noWrap:true,updateWhenIdle:true,keepBuffer:3,attribution:'© OpenStreetMap contributors'}).addTo(map);
const heatLayer=L.layerGroup().addTo(map),focusLayer=L.layerGroup().addTo(map),boundaryLayer=L.layerGroup().addTo(map);
const savedKey='wild-hong-kong-v2-neighbour-favorites';
let saved=[];
try{const parsed=JSON.parse(localStorage.getItem(savedKey)||'[]');if(Array.isArray(parsed))saved=parsed;}catch{}
const dialog=$('detail');
let animals={},stationIndex={},lines=[],stations=[],territoryGeoJSON=null,territoryBounds=null,current=null,round=null,selectedRadiusLayer=null;
const roundByStation={},stationStatsCache={};
let totalObservationRecords=0,allGridData=[];
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
// The main page and the embedded map may have separate storage under file://.
function sendFavorites(){
  if (parent === window) return;
  const items = saved.map(item => {
    const animal = animals[item.key];
    return {
      key: item.key, station: item.station,
      zh: animal?.zh || item.zh, latin: animal?.latin || item.latin,
      photoUrl: animal?.photoUrl || item.photoUrl
    };
  });
  parent.postMessage({type:'wildhk-favorites',items}, location.protocol === 'file:' ? '*' : location.origin);
}
window.addEventListener('message', event => {
  if (event.source === parent && event.origin === location.origin && event.data?.type === 'wildhk-favorites-update' && Array.isArray(event.data.items)) {
    saved = event.data.items;
    $('total').textContent = saved.length;
    const button = $('save');
    if (button?.dataset.speciesKey) {
      const active = saved.some(item => item.key === button.dataset.speciesKey);
      button.textContent = active ? '✓ 已收藏　·　移除' : '＋ 加入收藏';
      button.setAttribute('aria-pressed', String(active));
    }
    return;
  }
  if (event.source === parent && event.origin === location.origin &&
      event.data?.type === 'wildhk-remove-favorite' && typeof event.data.key === 'string') {
    saved = saved.filter(item => item.key !== event.data.key);
    persist();
    const saveButton = $('save');
    if (saveButton?.dataset.speciesKey === event.data.key) {
      saveButton.textContent = '＋ 加入收藏';
      saveButton.setAttribute('aria-pressed', 'false');
    }
    return;
  }
  if (event.source === parent && event.origin === location.origin &&
      event.data?.type === 'wildhk-request-favorites') sendFavorites();
});
window.addEventListener('storage', event => {
  if (event.key !== savedKey && event.key !== null) return;
  try {
    const next = JSON.parse(event.newValue || '[]');
    if (Array.isArray(next)) { saved = next; updateTotal(); }
  } catch {}
});
function updateTotal(){$('total').textContent=saved.filter(item=>animals[item.key]).length;sendFavorites();}
function persist(){
  try {
    if (parent !== window && typeof parent.replaceWildHKFavorites === 'function') parent.replaceWildHKFavorites(saved);
    else localStorage.setItem(savedKey,JSON.stringify(saved));
  } catch {}
  updateTotal();
}
function supabaseHeaders(config){
  const key=config?.publicKey||config?.anonKey;
  if(!config?.url||!key)throw new Error('找不到 Supabase 公開連線設定。');
  const headers={apikey:key};if(!key.startsWith('sb_publishable_'))headers.Authorization='Bearer '+key;return headers;
}
async function readJson(url,options){const response=await fetch(url,options);if(!response.ok)throw new Error('資料讀取失敗（HTTP '+response.status+'）：'+url.split('/').pop());return response.json();}
async function loadDataset(){
  const config=window.SUPABASE_CONFIG;
  const select='species_key,chinese_name,scientific_name,category,map_records,distribution_grid_records_json,photo_url,photo_source_url,photo_credit,photo_license';
  const apiUrl=config.url.replace(/\/$/,'')+'/rest/v1/gacha_species?select='+encodeURIComponent(select)+'&order=species_key.asc&limit=1000';
  const [rows]=await Promise.all([readJson(apiUrl,{headers:supabaseHeaders(config)})]);
  const mtr=window.MTR_STATION_DATA,geojson=window.HK_TERRITORY_GEOJSON;
  if(!mtr?.stations?.length||!geojson)throw new Error('全港車站或香港輪廓資料未能載入。');
  if(!Array.isArray(rows)||rows.length!==649)throw new Error('Supabase 回傳 '+(rows?.length??0)+' 個物種，預期為 649 個。請確認 gacha_species 已載入完整資料。');
  for(const row of rows){
    const grids=typeof row.distribution_grid_records_json==='string'?JSON.parse(row.distribution_grid_records_json):row.distribution_grid_records_json;
    animals[row.species_key]={key:row.species_key,zh:row.chinese_name||'',latin:row.scientific_name||'',category:row.category||'',mapRecords:Number(row.map_records)||0,grids:Array.isArray(grids)?grids:[],photoUrl:row.photo_url||'',photoSource:row.photo_source_url||'',credit:row.photo_credit||'',license:row.photo_license||''};
  }
  stations=mtr.stations.map(s=>({id:String(s.id),name:s.name,englishName:s.englishName,center:[Number(s.latitude),Number(s.longitude)],lines:s.lines||[]}));
  stationIndex=Object.fromEntries(stations.map(s=>[s.id,s]));lines=mtr.lines||[];territoryGeoJSON=geojson;
  buildFullTerritoryMap();buildOverviewHeat();populateLineSelect();updateTotal();showOverview(false);
}
function buildFullTerritoryMap(){
  boundaryLayer.clearLayers();
  const border=L.geoJSON(territoryGeoJSON,{interactive:false,style:{color:'#6d8468',weight:1.25,opacity:.78,fillColor:'#dce7cb',fillOpacity:.06}}).addTo(boundaryLayer);
  territoryBounds=border.getBounds();
  const allowed=territoryBounds.pad(.18);map.setMaxBounds(allowed);
}
function pointInRing(lon,lat,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];
    const intersects=((yi>lat)!==(yj>lat))&&(lon<(xj-xi)*(lat-yi)/(yj-yi+1e-14)+xi);
    if(intersects)inside=!inside;
  }
  return inside;
}
function pointInPolygon(lon,lat,rings){return !!rings?.length&&pointInRing(lon,lat,rings[0])&&!rings.slice(1).some(ring=>pointInRing(lon,lat,ring));}
function pointInTerritory(lon,lat){
  const features=territoryGeoJSON?.type==='FeatureCollection'?territoryGeoJSON.features:[territoryGeoJSON?.type==='Feature'?territoryGeoJSON:{type:'Feature',geometry:territoryGeoJSON}];
  return features.some(feature=>{const g=feature?.geometry;if(!g)return false;if(g.type==='Polygon')return pointInPolygon(lon,lat,g.coordinates);if(g.type==='MultiPolygon')return g.coordinates.some(p=>pointInPolygon(lon,lat,p));return false;});
}
function buildOverviewHeat(){
  const cells=new Map();totalObservationRecords=0;
  for(const animal of Object.values(animals))for(const cell of animal.grids){
    if(!Array.isArray(cell)||cell.length<5)continue;
    const south=Number(cell[0]),west=Number(cell[1]),count=Number(cell[4])||0;
    if(!Number.isFinite(south)||!Number.isFinite(west)||!count||!pointInTerritory(west+.005,south+.005))continue;
    const key=south.toFixed(2)+','+west.toFixed(2),entry=cells.get(key)||{south,west,count:0,species:0};
    entry.count+=count;entry.species++;cells.set(key,entry);totalObservationRecords+=count;
  }
  allGridData=[...cells.values()];
  const maximum=Math.max(1,...allGridData.map(cell=>cell.count));heatLayer.clearLayers();
  for(const cell of allGridData){
    const strength=Math.log1p(cell.count)/Math.log1p(maximum),opacity=.085+.38*strength;
    L.rectangle([[cell.south,cell.west],[cell.south+.01,cell.west+.01]],{interactive:false,stroke:false,fillColor:'#b8694b',fillOpacity:opacity}).addTo(heatLayer);
  }
}
function shadeTerritory(){
  if(!territoryGeoJSON)return;
  const maskCoordinates=territoryGeoJSON.features?.map(feature=>feature.geometry?.coordinates).filter(Boolean)||[];
  if(!maskCoordinates.length)return;
  const pathFor=ring=>ring.map(([lng,lat],i)=>(i?'L':'M')+' '+map.latLngToLayerPoint([lat,lng]).x.toFixed(1)+' '+map.latLngToLayerPoint([lat,lng]).y.toFixed(1)).join(' ')+' Z';
  const bounds=map.getBounds(),nw=map.latLngToLayerPoint(bounds.getNorthWest()),se=map.latLngToLayerPoint(bounds.getSouthEast());
  const path=map.getPanes().overlayPane.querySelector('.territory-shade');
  const d='M '+nw.x+' '+nw.y+' L '+se.x+' '+nw.y+' L '+se.x+' '+se.y+' L '+nw.x+' '+se.y+' Z '+maskCoordinates.flatMap(multi=>multi.map(polygon=>polygon.map(pathFor).join(' '))).join(' ');
  let shade=map.getPanes().overlayPane.querySelector('svg.territory-shade');
  if(!shade){shade=document.createElementNS('http://www.w3.org/2000/svg','svg');shade.setAttribute('class','territory-shade leaflet-zoom-animated');shade.style.cssText='position:absolute;left:0;top:0;overflow:visible;width:100%;height:100%;pointer-events:none;z-index:300;';const group=document.createElementNS('http://www.w3.org/2000/svg','g');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('class','territory-shade-path');p.setAttribute('fill','#728765');p.setAttribute('fill-opacity','.24');p.setAttribute('fill-rule','evenodd');p.setAttribute('stroke','#637a5f');p.setAttribute('stroke-width','1.6');p.setAttribute('vector-effect','non-scaling-stroke');group.append(p);shade.append(group);map.getPanes().overlayPane.append(shade);}
  shade.setAttribute('width',Math.max(map.getSize().x,se.x));shade.setAttribute('height',Math.max(map.getSize().y,se.y));shade.querySelector('.territory-shade-path').setAttribute('d',d);
}
function populateLineSelect(){
  const select=$('line-select');select.replaceChildren(new Option('選擇港鐵綫',''));
  for(const line of lines)select.add(new Option(line.name,line.id));
  select.disabled=false;
}
function syncExploreButton(){
  const id=$('station-select').value;
  const viewing=current && current.id===id;
  $('overview').textContent=viewing?'全港總覽':'開始探索';
  $('overview').disabled=!stationIndex[id];
}
function populateStationSelect(lineId){
  const select=$('station-select'),line=lines.find(item=>item.id===lineId);
  select.replaceChildren(new Option(line?'選擇車站':'先選港鐵綫',''));
  if(!line){select.disabled=true;return;}
  const seen=new Set();
  for(const id of line.stations){const station=stationIndex[String(id)];if(!station||seen.has(station.id))continue;seen.add(station.id);select.add(new Option(station.name,station.id));}
  select.disabled=false;select.value='';
}
function distanceMeters(a,b){
  const rad=Math.PI/180,dLat=(b[0]-a[0])*rad,dLng=(b[1]-a[1])*rad;
  const h=Math.sin(dLat/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(dLng/2)**2;
  return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
function statsForStation(station){
  if(stationStatsCache[station.id])return stationStatsCache[station.id];
  const stats={},records=0;
  let total=0;
  for(const animal of Object.values(animals)){
    const cells=[];let n=0,latestYear=0;
    for(const cell of animal.grids){
      if(!Array.isArray(cell)||cell.length<5)continue;
      const lat=Number(cell[0])+.005,lng=Number(cell[1])+.005;
      if(distanceMeters(station.center,[lat,lng])>3000)continue;
      const count=Number(cell[4])||0;if(count<=0)continue;
      n+=count;cells.push([lat,lng]);latestYear=Math.max(latestYear,Number(cell[3])||Number(cell[2])||0);
    }
    if(n){stats[animal.key]={n,cells,latestYear};total+=n;}
  }
  const data={...station,stats,records:total,speciesCount:Object.keys(stats).length};stationStatsCache[station.id]=data;return data;
}
function home(){
  if(!current)return;
  const bounds=selectedRadiusLayer?.getBounds();if(!bounds)return;
  map.flyToBounds(bounds,{paddingTopLeft:[100,116],paddingBottomRight:[100,76],maxZoom:13.5,duration:.8});
}
function chooseKeys(station,last){
  const available=Object.entries(station.stats).map(([key,s])=>({key,...s}));if(!available.length)return [];
  const lists=[
    [...available].sort((a,b)=>b.n-a.n),
    [...available].sort((a,b)=>b.cells.length-a.cells.length||b.n-a.n),
    // Keep the third clue available even when the nearby records have no year.
    // explain() supplies an honest fallback message for that case.
    [...available].sort((a,b)=>b.latestYear-a.latestYear||b.n-a.n),
    [...available].sort((a,b)=>a.n-b.n),
    [...available].sort(()=>Math.random()-.5)
  ];
  const keys=Array(5).fill(null);
  // Reserve a dated species first, keeping each category at its original index.
  for(const index of [2,0,1,3,4]){
    const list=lists[index];
    const fresh=list.filter(item=>!keys.includes(item.key)&&(!last||!last.keys.includes(item.key)));
    const fallback=list.filter(item=>!keys.includes(item.key));
    const candidates=fresh.length?fresh:fallback;
    if(candidates.length)keys[index]=candidates[0].key;
  }
  return keys;
}
function randomCluePoints(station,count){
  // Clue icons are game positions, never precise observation coordinates.
  // Reserve at least 1.2 km inside the 3 km boundary for the full icon and hover effect.
  const rad=Math.PI/180,lat=station.center[0]*rad,lng=station.center[1]*rad;
  const rotation=Math.random()*Math.PI*2;
  return Array.from({length:count},(_,i)=>{
    const bearing=rotation+(i+(Math.random()-.5)*.35)*Math.PI*2/count;
    const distance=Math.sqrt(1000**2+Math.random()*(1800**2-1000**2))/6371000;
    const targetLat=Math.asin(Math.sin(lat)*Math.cos(distance)+Math.cos(lat)*Math.sin(distance)*Math.cos(bearing));
    const targetLng=lng+Math.atan2(Math.sin(bearing)*Math.sin(distance)*Math.cos(lat),Math.cos(distance)-Math.sin(lat)*Math.sin(targetLat));
    return L.latLng(targetLat/rad,targetLng/rad);
  });
}
function roundFor(station,last){
  const keys=chooseKeys(station,last);
  return {keys,points:[],seen:new Set()};
}
function showOverview(animate=true,clearLine=false){
  current=null;round=null;selectedRadiusLayer=null;focusLayer.clearLayers();heatLayer.addTo(map);
  if(clearLine){$('line-select').value='';populateStationSelect('');}
  explorerMain.classList.replace('explorer--active','explorer--intro');
  syncExploreButton();
  $('section-title').textContent='全港野生足跡';$('count').textContent=stations.length+'站';
  $('section-title').parentElement.hidden=true;$('again').hidden=true;
  $('page-title').textContent='全港尋寶圖';$('toolbar-title').textContent='從一站開始';
  $('lead').hidden=true;
  $('list').innerHTML='<div class="overview-copy"><p>選擇一個熟悉的港鐵站，從 3 公里內的生物紀錄開始探索。</p></div>';
  
  if(territoryBounds){if(animate)map.flyToBounds(territoryBounds,{padding:[68,70],duration:.8,maxZoom:10});else map.fitBounds(territoryBounds,{padding:[65,70],maxZoom:10});}
}
function selectStation(id,refresh=false){
  const source=stationIndex[String(id)];if(!source)return;
  current=statsForStation(source);
  const station=current;
  syncExploreButton();
  if(refresh||!roundByStation[id])roundByStation[id]=roundFor(station,roundByStation[id]);round=roundByStation[id];
  round.points=randomCluePoints(station,round.keys.filter(Boolean).length);
  $('list').replaceChildren();
  heatLayer.remove();focusLayer.clearLayers();
  $('section-title').parentElement.hidden=false;$('again').hidden=false;
  $('page-title').textContent='尋寶成就';$('toolbar-title').textContent=station.name+'站的野生動物';
  $('section-title').textContent=station.name+'站線索';$('count').textContent='0 / '+round.keys.filter(Boolean).length;
  $('lead').textContent=station.name+'站周邊約 3 公里範圍內，共有 '+station.speciesCount+' 種生物紀錄（共統計 649 種物種），收錄約 '+station.records.toLocaleString('en')+' 筆出沒記錄。';
  $('lead').hidden=false;
  
  selectedRadiusLayer=L.circle(station.center,{radius:3000,color:'#465d45',dashArray:'8 9',weight:3,opacity:.88,fill:false,interactive:false}).addTo(focusLayer);
  L.marker(station.center,{icon:L.divIcon({className:'origin-icon',html:'<span><i></i>'+escapeHTML(station.name)+'站</span>',iconSize:[94,34],iconAnchor:[47,17]}),title:station.name+'站',interactive:false}).addTo(focusLayer);
  let pointIndex=0;
  round.keys.forEach((key,i)=>{
    if(!key)return;
    const animal=animals[key],row=document.createElement('button');row.innerHTML=sticker(i)+'<span class="topic">'+topics[i]+'</span><span class="status"></span>';$('list').append(row);
    const point=L.marker(round.points[pointIndex++],{icon:L.divIcon({className:'pin',iconSize:[66,66],html:sticker(i)}),title:topics[i],riseOnHover:true}).addTo(focusLayer),el=point.getElement();
    el.style.setProperty('--tilt',[-8,6,3,-5,6][i]+'deg');el.style.setProperty('--delay',(-i*.48)+'s');el.setAttribute('aria-label',topics[i]);point.bindTooltip(topics[i],{direction:'top',offset:[0,-34],className:'clue-tip'});
    function mark(){row.classList.add('seen');row.querySelector('.status').textContent=animal.zh||animal.latin;el.setAttribute('aria-label',topics[i]+'　'+(animal.zh||animal.latin));}
    function show(){point.closeTooltip();round.seen.add(i);mark();updateProgress();card(key,i);}
    if(round.seen.has(i))mark();point.on('click',show);el.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();show();}});row.onclick=show;
    row.onmouseenter=()=>el.classList.add('hot');row.onmouseleave=()=>el.classList.remove('hot');point.on('mouseover',()=>row.classList.add('hot'));point.on('mouseout',()=>row.classList.remove('hot'));
  });
  updateProgress();home();
}
function updateProgress(){if(round)$('count').textContent=round.seen.size+' / '+round.keys.filter(Boolean).length;}
function explain(key,index){
  const animal=animals[key],stats=current.stats[key],name=animal.zh||animal.latin,station=current.name+'站';
  if(index===0)return '在統計的所有物種中，'+name+'於'+station+'附近統計到 '+stats.n.toLocaleString('en')+' 筆紀錄。說不定你曾經見過牠好多次！';
  if(index===1)return station+'周邊有 '+stats.cells.length+' 個區域曾錄得'+name+'，原來牠的足跡遍布附近不少地方！';
  if(index===2)return stats.latestYear>0?name+'的紀錄年份最新到 '+stats.latestYear+' 年，牠近期很活躍喔！':name+'在附近也有紀錄哦！';
  if(index===3)return '在附近的物種紀錄中，關於'+name+'的紀錄相對較少（'+stats.n.toLocaleString('en')+' 筆）。注意，這不能代表牠的正式保育等級或生態稀有度。';
  return '這是從附近有紀錄的物種中隨機抽出的一位鄰居。很高興認識你！';
}
function popup(html,kind=''){dialog.classList.toggle('animal-detail',kind==='animal');$('content').innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
function card(key,index){
  const animal=animals[key],name=escapeHTML(animal.zh||animal.latin),latin=escapeHTML(animal.latin);
  const image=animal.photoUrl?'<img class="hero-photo" src="'+escapeHTML(animal.photoUrl)+'" alt="'+name+'照片" referrerpolicy="no-referrer">':'<div class="hero-photo photo-empty">此物種尚未提供照片</div>';
  popup(image+'<div class="note"><div class="subject">'+sticker(index)+topics[index]+'　·　'+current.name+'站</div><h2 id="title">'+name+'</h2><em>'+latin+'</em><p>'+explain(key,index)+'</p><small class="clue-disclaimer">圖示為圈內隨機安排的位置，不代表實際目擊點。<br>來源：照片<a href="https://www.inaturalist.org/" target="_blank" rel="noopener noreferrer">iNaturalist</a>&nbsp;&nbsp;數據<a href="https://www.gbif.org/" target="_blank" rel="noopener noreferrer">GBIF</a></small><button class="action" id="save"></button></div>','animal');
  const hero=$('content').querySelector('.hero-photo');if(hero?.tagName==='IMG')hero.addEventListener('error',()=>{const fallback=document.createElement('div');fallback.className='hero-photo photo-empty';fallback.textContent='照片暫時無法載入';hero.replaceWith(fallback);},{once:true});
  function update(){const isSaved=saved.some(item=>item.key===key);$('save').dataset.speciesKey=key;$('save').textContent=isSaved?'✓ 已收藏　·　移除':'＋ 加入收藏';$('save').setAttribute('aria-pressed',isSaved);}
  $('save').onclick=()=>{if(saved.some(item=>item.key===key))saved=saved.filter(item=>item.key!==key);else saved.unshift({key,zh:animal.zh||animal.latin,latin:animal.latin,station:current.name,photoUrl:animal.photoUrl});persist();update();};update();
}
function library(){
  popup('<div class="note"><h2 id="title">我的收藏</h2><div id="items"></div></div>');const currentSaved=saved.filter(item=>animals[item.key]);
  if(!currentSaved.length)$('items').textContent='在地圖上發現鄰居後，就可以把牠加入收藏。';
  for(const item of currentSaved){const animal=animals[item.key],row=document.createElement('div');row.className='book-row';if(animal.photoUrl){const image=new Image();image.src=animal.photoUrl;image.alt='';image.referrerPolicy='no-referrer';row.append(image);}const desc=document.createElement('span');desc.textContent=animal.zh||animal.latin;const sub=document.createElement('small');sub.textContent=animal.latin;desc.append(sub);const remove=document.createElement('button');remove.textContent='移除';remove.onclick=()=>{saved=saved.filter(savedItem=>savedItem.key!==item.key);persist();library();};row.append(desc,remove);$('items').append(row);}
}
function showAbout(){popup('<div class="note"><h2 id="title">這張全港尋寶圖</h2><p>物種、分布網格與照片網址來自 Supabase 的 public.gacha_species，本頁只分析 649 個物種。淡棕網格以物種紀錄彙整。港鐵綫與車站只可透過地圖上方選單選擇，並不推斷動物出現位置。</p><p>站點線索依站中心 3 公里內的 0.01° 分布網格估算，約公里級。邊界附近可能有偏差。觀察資料代表過往記錄，不表示物種目前仍在該處。較少紀錄不等於生態學稀有或正式保育狀態。</p><p>街道、綠地與水系底圖以 OpenStreetMap 資料轉繪，按 ODbL 提供。照片網址由 Supabase photo_url 欄位提供，實際圖片由欄位來源服務託管。</p></div>');}
$('line-select').addEventListener('change',event=>{
  populateStationSelect(event.target.value);
  syncExploreButton();
});
$('station-select').addEventListener('change',syncExploreButton);
$('overview').addEventListener('click',()=>{
  const id=$('station-select').value;
  if(!stationIndex[id])return;
  if(current?.id===id){
    showOverview(true,true);
    $('line-select').focus({preventScroll:true});
    return;
  }
  explorerMain.classList.replace('explorer--intro','explorer--active');
  selectStation(id);
});
$('again').addEventListener('click',()=>{if(current)selectStation(current.id,true);});
$('home').addEventListener('click',()=>current?home():showOverview(true));
$('plus').addEventListener('click',()=>map.zoomIn());$('minus').addEventListener('click',()=>map.zoomOut());
$('library').addEventListener('click',library);$('about').addEventListener('click',showAbout);
dialog.querySelector('.close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
map.on('resize',()=>current?home():showOverview(false));map.on('zoomend',shadeTerritory);map.on('moveend',shadeTerritory);
async function start(){
  $('lead').textContent='正在連接 Supabase，整理香港全境資料…';$('list').innerHTML='<p class="loading">正在載入 649 個物種、港鐵站和香港輪廓…</p>';
  try{await loadDataset();}
  catch(error){$('lead').textContent='暫時無法載入全港地圖資料。';$('list').innerHTML='<p class="loading error">'+escapeHTML(error.message)+'<br>請確認網絡、Supabase 公開讀取政策和本機靜態檔案。</p>';}
}
start();
if(embeddedJourney&&window.parent!==window){window.addEventListener('wheel',event=>{if(event.ctrlKey||document.querySelector('dialog[open]'))return;if(!event.target.closest('.canvas')||event.target.closest('button,a,select'))return;const deltaY=event.deltaMode===1?event.deltaY*16:event.deltaMode===2?event.deltaY*innerHeight:event.deltaY;parent.postMessage({type:'wildhk-journey-scroll',deltaY},location.origin);event.preventDefault();},{capture:true,passive:false});}
