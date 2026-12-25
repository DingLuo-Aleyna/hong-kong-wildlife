    const DISTRICTS = ['中西區','東區','南區','灣仔區','九龍城區','觀塘區','深水埗區','黃大仙區','油尖旺區','離島區','葵青區','北區','西貢區','沙田區','大埔區','荃灣區','屯門區','元朗區'];
    const DISTRICT_CENTERS = {
      '中西區':[22.286,114.145],'東區':[22.285,114.224],'南區':[22.247,114.168],'灣仔區':[22.277,114.175],
      '九龍城區':[22.329,114.192],'觀塘區':[22.313,114.226],'深水埗區':[22.331,114.159],'黃大仙區':[22.342,114.195],
      '油尖旺區':[22.309,114.170],'離島區':[22.255,113.950],'葵青區':[22.359,114.116],'北區':[22.500,114.125],
      '西貢區':[22.382,114.278],'沙田區':[22.382,114.195],'大埔區':[22.451,114.170],'荃灣區':[22.371,114.112],
      '屯門區':[22.391,113.975],'元朗區':[22.445,114.035]
    };
    const embedMode = document.documentElement.dataset.embed;
    const map = L.map('map', {zoomControl:false, scrollWheelZoom:embedMode!=='atlas'}).setView([22.34,114.16],10);
    new ResizeObserver(()=>map.invalidateSize({pan:false})).observe(document.getElementById('map'));
    L.control.zoom({position:'bottomright'}).addTo(map);
    const coastlineHalo = L.geoJSON(null, {style:()=>({color:'#f8f6e9',weight:8,opacity:.95,fillColor:'#f8f6e9',fillOpacity:.25})}).addTo(map);
    const boundaryLayer = L.geoJSON(null, {style:()=>({color:'#84996c',weight:1.8,opacity:.9,fillColor:'#c7d8a5',fillOpacity:.88})}).addTo(map);
    const occurrenceLayer = L.layerGroup().addTo(map);
    const animalStickerLayer = L.layerGroup().addTo(map);
    const natureLayer = L.layerGroup().addTo(map);
    let stickerMarkerEntries=[];
    const regionLabels = L.layerGroup().addTo(map);
    const districtLabels = L.layerGroup().addTo(map);
    const districtLabelEntries = [];
    const distributionPane=map.createPane('wildlifeDistribution');
    distributionPane.style.zIndex='450';
    const occurrenceRenderer = L.canvas({padding:.5,pane:'wildlifeDistribution'});
    L.control.scale({position:'bottomleft',imperial:false,metric:true,maxWidth:120}).addTo(map);
    let data, selectedDistrict='', selectedGroup='全部', selectedAnimal=null;
    const cellDistricts = new Map();
    const observationRequests = new Map();
    const $ = id => document.getElementById(id);
    for(const name of DISTRICTS){const option=document.createElement('option');option.value=name;option.textContent=name;$('district-select').append(option);}
    for(const name of DISTRICTS){const option=document.createElement('option');option.value=name;option.textContent=name;$('observed-district').append(option);}
    const groupOrder = ['全部','蝴蝶','蜻蜓','鳥類','淡水魚','爬行類','哺乳類','兩棲類'];
    const groupLabels = {'鳥類':'鳥類','鸟类':'鳥類','淡水魚':'淡水魚','淡水鱼':'淡水魚','爬行類':'爬行類','爬行类':'爬行類','哺乳類':'哺乳類','哺乳类':'哺乳類','兩棲類':'兩棲類','两栖类':'兩棲類','蝴蝶':'蝴蝶','蜻蜓':'蜻蜓'};
    const format = value => new Intl.NumberFormat('zh-HK').format(value || 0);
    const compactCount = value => value>=10000?`${Math.round(value/1000)}k`:value>=1000?`${(value/1000).toFixed(1)}k`:format(value);
    const regionNames = [
      ['新界',[22.43,114.12]],['九龍',[22.32,114.18]],['香港島',[22.27,114.17]],['大嶼山',[22.27,113.92]]
    ];
    for(const [name,position] of regionNames){
      const icon=L.divIcon({className:'region-label',html:`<span data-region="${name}">${name}</span>`,iconSize:[72,22],iconAnchor:[36,11]});
      L.marker(position,{icon,interactive:false,keyboard:false}).addTo(regionLabels);
    }
    for(const name of DISTRICTS){
      const position=DISTRICT_CENTERS[name];
      const icon=L.divIcon({className:'region-label district-region-label',html:`<span>${name}</span>`,iconSize:[88,26],iconAnchor:[44,13]});
      const marker=L.marker(position,{icon,interactive:false,keyboard:false}).addTo(districtLabels);
      districtLabelEntries.push({name,position,marker});
    }
    const natureMarks=[
      [22.411,114.123,'hill'],[22.256,113.936,'hill'],[22.271,114.145,'hill'],
      [22.403,114.249,'hill'],[22.476,114.229,'hill'],[22.431,114.329,'hill'],
      [22.378,114.117,'tree'],[22.45,114.068,'tree'],[22.345,114.154,'tree']
    ];
    for(const [lat,lng,kind] of natureMarks){
      const art=kind==='hill'
        ? '<svg viewBox="0 0 52 48" aria-hidden="true"><path d="M3 41 17 19l8 11 8-19 16 30Z" fill="#91a879"/><path d="m17 19 4 6m12-14 4 8m-29 18 8-1m12 1 12-1" fill="none" stroke="#728d61" stroke-width="1.5" stroke-linecap="round"/><path d="M4 43h44" stroke="#748c62" stroke-width="1.5" stroke-linecap="round"/></svg>'
        : '<svg viewBox="0 0 52 48" aria-hidden="true"><path d="M25 45V24" stroke="#788b5e" stroke-width="2.3" stroke-linecap="round"/><path d="M25 5 11 24h9L8 34h34L30 24h9L25 5Z" fill="#829b69"/><path d="M21 23h9m-12 8h14" stroke="#a7b98b" stroke-width="1.5" stroke-linecap="round"/></svg>';
      const icon=L.divIcon({className:'nature-symbol',html:art,iconSize:[48,46],iconAnchor:[24,23]});
      L.marker([lat,lng],{icon,interactive:false,keyboard:false}).addTo(natureLayer);
    }

    function renderMapLabels(){
      const showDistricts=map.getZoom()>=11;
      if(showDistricts){
        if(map.hasLayer(regionLabels))map.removeLayer(regionLabels);
        if(!map.hasLayer(districtLabels))map.addLayer(districtLabels);
        const bounds=map.getBounds().pad(.04);
        const placed=[];
        const ordered=[...districtLabelEntries].sort((a,b)=>Number(b.name===selectedDistrict)-Number(a.name===selectedDistrict));
        for(const entry of ordered){
          if(!bounds.contains(entry.position)){
            entry.marker.setOpacity(0);
            continue;
          }
          const point=map.latLngToContainerPoint(entry.position);
          const overlaps=placed.some(other=>Math.abs(point.x-other.x)<82&&Math.abs(point.y-other.y)<25);
          entry.marker.setOpacity(overlaps?0:1);
          if(!overlaps)placed.push(point);
        }
      }else{
        if(map.hasLayer(districtLabels))map.removeLayer(districtLabels);
        if(!map.hasLayer(regionLabels))map.addLayer(regionLabels);
      }
      refreshAnimalStickerVisibility();
    }
    map.on('zoomend moveend',renderMapLabels);

    function districtFor(lat,lng){
      return Object.entries(DISTRICT_CENTERS).reduce((closest,[name,center])=>{
        const distance=(lat-center[0])**2+((lng-center[1])*Math.cos(lat*Math.PI/180))**2;
        return distance<closest.distance?{name,distance}:closest;
      },{name:'',distance:Infinity}).name;
    }
    function cacheCellDistricts(){
      cellDistricts.clear();
      if(!data.grid)return;
      for(const [south,west] of data.grid)cellDistricts.set(`${south},${west}`,districtFor(south+data.gridSize/2,west+data.gridSize/2));
    }
    function displayGroup(group){return groupLabels[group]||group||'其他動物';}
    const favoriteStoreKey='wild-hong-kong-v2-neighbour-favorites';
    function favoriteKeys(){
      try{return new Set(JSON.parse(localStorage.getItem(favoriteStoreKey)||'[]').map(item=>item?.key).filter(Boolean));}
      catch{return new Set();}
    }
    function updateObservationFavorite(){
      const button=$('observation-save');
      if(!button||!selectedAnimal)return;
      const saved=(()=>{try{return parent.getWildHKFavoriteKeys?.().has(selectedAnimal)||favoriteKeys().has(selectedAnimal);}catch{return favoriteKeys().has(selectedAnimal);}})();
      button.textContent=saved?'✓ 已收藏':'＋ 加入收藏';
      button.setAttribute('aria-pressed',String(saved));
    }
    $('observation-save').addEventListener('click',()=>{
      const animal=data?.animals?.find(item=>item.key===selectedAnimal);
      if(!animal)return;
      const saved=(()=>{try{return parent.getWildHKFavoriteKeys?.().has(animal.key)||favoriteKeys().has(animal.key);}catch{return favoriteKeys().has(animal.key);}})();
      const shouldSave=!saved;
      let handled=false;
      try{if(parent!==window&&typeof parent.setWildHKFavorite==='function'){parent.setWildHKFavorite(animal,shouldSave);handled=true;}}
      catch{/* Standalone maps can still use their own local list. */}
      if(!handled){
        const items=[...(()=>{try{return JSON.parse(localStorage.getItem(favoriteStoreKey)||'[]')}catch{return []}})()].filter(item=>item?.key!==animal.key);
        if(shouldSave)items.unshift({key:animal.key,zh:animal.chineseName||animal.name,latin:animal.name,photoUrl:animal.photo||''});
        try{localStorage.setItem(favoriteStoreKey,JSON.stringify(items));}catch{/* Keep the current card responsive without storage. */}
      }
      updateObservationFavorite();
    });
    window.addEventListener('storage',event=>{if(event.key===favoriteStoreKey||event.key===null)updateObservationFavorite();});
    function visibleAnimals({ignoreSearch=false,ignoreGroup=false}={}){
      const query=ignoreSearch?'':$('search').value.trim().toLocaleLowerCase();
      return data.animals.map(animal=>{
        let records=0;
        if(animal.districtRecordCounts){
          records=selectedDistrict?Number(animal.districtRecordCounts[selectedDistrict]||0):Number(animal.mapRecords||0);
        }else{
          for(const [south,west,year,count] of animal.observations||[]){
            const cellKey=`${south},${west}`;
            if(!selectedDistrict || (cellDistricts.get(cellKey)||districtFor(south+data.gridSize/2,west+data.gridSize/2))===selectedDistrict) records+=count;
          }
        }
        return {...animal,districtRecords:records};
      }).filter(animal=>animal.districtRecords>0)
        .filter(animal=>ignoreGroup||selectedGroup==='全部'||displayGroup(animal.group)===selectedGroup)
        .filter(animal=>!query||`${animal.chineseName||''} ${animal.name||''} ${animal.group||''}`.toLocaleLowerCase().includes(query))
        .sort((a,b)=>b.districtRecords-a.districtRecords);
    }
    const photoReel = createWildlifeReel(showAnimal);
    function renderList(navigateSearch=false){
      if(!data)return;
      const query=$('search').value.trim().toLocaleLowerCase();
      let searchTarget=null;
      if(photoReel&&navigateSearch&&query){
        const rank=animal=>{
          const names=[animal.chineseName||'',animal.name||''].map(value=>value.toLocaleLowerCase());
          if(names.includes(query))return 0;
          if(names.some(value=>value.startsWith(query)))return 1;
          if(names.some(value=>value.includes(query)))return 2;
          if(displayGroup(animal.group).toLocaleLowerCase().includes(query))return 3;
          return 4;
        };
        searchTarget=visibleAnimals({ignoreSearch:true,ignoreGroup:true}).filter(animal=>rank(animal)<4).sort((a,b)=>rank(a)-rank(b))[0];
        if(searchTarget&&selectedGroup!=='全部'&&displayGroup(searchTarget.group)!==selectedGroup){
          selectedGroup='全部';
          $('filters').querySelectorAll('.filter').forEach(item=>{
            const active=item.dataset.group==='全部';
            item.classList.toggle('active',active);
            item.setAttribute('aria-pressed',String(active));
          });
        }
      }
      const animals=visibleAnimals({ignoreSearch:!!photoReel});
      $('list-title').textContent=selectedDistrict?`${selectedDistrict}動物`:'附近的牠們';
      $('list-sub').textContent=selectedDistrict?'按網格中心到地區定位點的距離估算並由多至少排列。':'選擇地區後，動物會按該區出現紀錄由多至少排列。';
      $('result-count').textContent=`${format(animals.length)} 種`;
      if(photoReel) photoReel(animals,selectedAnimal,renderRows);
      else renderRows(animals);
      if(photoReel&&navigateSearch){
        photoReel.searchStatus(query&&!searchTarget?'找不到符合的動物，試試其他名稱或關鍵詞。':'');
        if(searchTarget)photoReel.seek(searchTarget.key);
      }
    }
    function renderRows(animals){
      $('animal-list').innerHTML=animals.length?animals.map(animal=>`<article class="animal ${selectedAnimal===animal.key?'selected':''}" data-key="${animal.key}"><img loading="lazy" src="${escapeHtml(animal.photo)}" alt="${escapeHtml(animal.chineseName||animal.name)}" onerror="this.style.visibility='hidden'"><div><div class="common">${escapeHtml(animal.chineseName||animal.name)}</div><div class="latin">${escapeHtml(animal.name)}</div><div class="meta">${escapeHtml(displayGroup(animal.group))} · IUCN ${escapeHtml(animal.iucn||'未評估')}</div></div><div class="records">${format(animal.districtRecords)}<br><small>筆紀錄</small></div></article>`).join(''):`<div class="empty">這個篩選條件下暫時沒有可顯示的物種。</div>`;
      $('animal-list').querySelectorAll('.animal').forEach(card=>card.addEventListener('click',()=>showAnimal(card.dataset.key)));
    }
    function aggregateObservationCells(animal){
      const cells=new Map();
      for(const row of animal.observations){
        const [south,west,year,records,lastYear,unknownYearRecords]=row;
        const key=`${south},${west}`;
        const cell=cells.get(key)||{south,west,records:0,years:[],unknownYearRecords:0};
        cell.records+=records;
        if(row.length>=6){
          if(year!==null)cell.years.push(year);
          if(lastYear!==null&&lastYear!==year)cell.years.push(lastYear);
          cell.unknownYearRecords+=unknownYearRecords||0;
        }else if(year===null)cell.unknownYearRecords+=records;
        else cell.years.push(year);
        cells.set(key,cell);
      }
      return [...cells.values()];
    }
    function districtHotspots(cells){
      const hotspots=new Map();
      for(const cell of cells){
        const key=`${cell.south},${cell.west}`;
        const district=cellDistricts.get(key)||districtFor(cell.south+data.gridSize/2,cell.west+data.gridSize/2);
        const hotspot=hotspots.get(district)||{district,records:0,peakRecords:0,position:[cell.south+data.gridSize/2,cell.west+data.gridSize/2]};
        hotspot.records+=cell.records;
        if(cell.records>hotspot.peakRecords){
          hotspot.peakRecords=cell.records;
          hotspot.position=[cell.south+data.gridSize/2,cell.west+data.gridSize/2];
        }
        hotspots.set(district,hotspot);
      }
      return [...hotspots.values()].sort((a,b)=>b.records-a.records);
    }
    function createAnimalSticker(animal,hotspot,isFeatured=false,isPrimary=false){
      const label=animal.chineseName||animal.name;
      const photo=escapeHtml(animal.photo||'');
      const stickerClass=`animal-sticker${isFeatured?' is-featured':''}${isPrimary?' is-primary arrive':''}`;
      const html=`<span class="${stickerClass}"><img src="${photo}" alt="${escapeHtml(label)}" onerror="this.style.visibility='hidden'"><span class="animal-sticker-count">${compactCount(hotspot.records)}</span></span>`;
      const icon=L.divIcon({className:'animal-sticker-icon',html,iconSize:[64,68],iconAnchor:[32,34]});
      const marker=L.marker(hotspot.position,{icon,title:label,keyboard:true}).addTo(animalStickerLayer);
      marker.on('click',()=>{
        if(selectedAnimal!==animal.key){showAnimal(animal.key);return;}
        const cells=aggregateObservationCells(animal);
        const records=cells.reduce((sum,cell)=>sum+cell.records,0);
        renderObservationCard(animal,cells,records);
        map.flyTo(marker.getLatLng(),Math.max(map.getZoom(),12),{duration:.45});
      });
      stickerMarkerEntries.push({marker,records:hotspot.records,isFeatured});
      return marker;
    }
    function refreshAnimalStickerVisibility(){
      if(!stickerMarkerEntries.length||!data)return;
      const bounds=map.getBounds().pad(.02);
      const placed=[];
      const ordered=[...stickerMarkerEntries].sort((a,b)=>Number(b.isFeatured)-Number(a.isFeatured)||b.records-a.records);
      for(const entry of ordered){
        const position=entry.marker.getLatLng();
        if(!bounds.contains(position)){
          entry.marker.setOpacity(0);
          continue;
        }
        const point=map.latLngToContainerPoint(position);
        const overlaps=placed.some(other=>Math.abs(point.x-other.x)<50&&Math.abs(point.y-other.y)<48);
        entry.marker.setOpacity(overlaps?0:1);
        if(!overlaps)placed.push(point);
      }
    }
    async function showFeaturedAnimalStickers(){
      if(!data||embedMode==='atlas')return;
      animalStickerLayer.clearLayers();
      stickerMarkerEntries=[];
      const featuredTaxa=['Aethopyga christinae','Callosciurus erythraeus','Calotes wangi'];
      const featuredAnimals=featuredTaxa.map(prefix=>data.animals.find(item=>item.name.startsWith(prefix))).filter(Boolean);
      await Promise.allSettled(featuredAnimals.map(loadAnimalObservations));
      if(selectedDistrict||selectedAnimal)return;
      const loadedFeaturedAnimals=featuredAnimals.filter(animal=>Array.isArray(animal.observations));
      const usedDistricts=new Set();
      for(const animal of loadedFeaturedAnimals){
        const hotspots=districtHotspots(aggregateObservationCells(animal));
        const hotspot=hotspots.find(item=>!usedDistricts.has(item.district))||hotspots[0];
        if(!hotspot)continue;
        usedDistricts.add(hotspot.district);
        createAnimalSticker(animal,hotspot,true,false);
      }
      refreshAnimalStickerVisibility();
    }
    function showSelectedAnimalStickers(animal,cells){
      if(embedMode==='atlas')return;
      animalStickerLayer.clearLayers();
      stickerMarkerEntries=[];
      let hotspots=districtHotspots(cells);
      if(selectedDistrict)hotspots=hotspots.filter(item=>item.district===selectedDistrict);
      hotspots.slice(0,12).forEach((hotspot,index)=>createAnimalSticker(animal,hotspot,false,index===0));
      refreshAnimalStickerVisibility();
    }
    function renderObservationCard(animal,cells,recordTotal){
      const hotspots=districtHotspots(cells);
      const displayedRecords=selectedDistrict
        ?hotspots.find(item=>item.district===selectedDistrict)?.records||0
        :recordTotal;
      const photo=$('observation-photo');
      photo.alt=animal.chineseName||animal.name;
      photo.onerror=()=>{photo.style.visibility='hidden';};
      photo.style.visibility='visible';
      if(animal.photo)photo.src=animal.photo;
      else photo.removeAttribute('src');
      $('observation-category').textContent=displayGroup(animal.group);
      $('observation-record-count').textContent=`${format(displayedRecords)} 筆觀察`;
      $('observation-name').textContent=animal.chineseName||animal.name;
      $('observation-scientific').textContent=animal.name;
      selectedAnimal=animal.key;
      updateObservationFavorite();
      $('observation-iucn').textContent=`IUCN ${animal.iucn||'未評估'}`;
      $('observation-cell-count').textContent=`${format(cells.length)} 個網格`;
      $('observation-habitat-text').textContent='現有 CSV 未提供細分棲地描述，地圖以觀察網格及地區記錄呈現。';
      const visibleHotspots=selectedDistrict?hotspots.filter(item=>item.district===selectedDistrict):hotspots;
      $('observation-districts').innerHTML=visibleHotspots.slice(0,3).map(item=>`<span>${escapeHtml(item.district)} · ${format(item.records)}${embedMode==='atlas'?'例':''}</span>`).join('');
      $('observation-link').href=`https://www.inaturalist.org/taxa/${encodeURIComponent(animal.inatId||animal.key)}`;
      $('observation-credit').textContent=`照片：${animal.photoCredit||'iNaturalist 社群'}${animal.photoLicense?` · ${animal.photoLicense}`:''}`;
      $('map-observation-card').hidden=false;
    }
    function showOccurrences(animal){
      occurrenceLayer.clearLayers();
      const cells=aggregateObservationCells(animal);
      const recordTotal=cells.reduce((sum,cell)=>sum+cell.records,0);
      const maximumRecords=Math.max(...cells.map(cell=>cell.records),1);
      const locations=[];
      for(const cell of cells){
        const south=cell.south,west=cell.west,north=south+data.gridSize,east=west+data.gridSize;
        const years=cell.years.length?`${Math.min(...cell.years)}–${Math.max(...cell.years)}`:'年份不詳';
        const popup=`<b>${escapeHtml(animal.chineseName||animal.name)}</b><br>${format(cell.records)} 筆彙總紀錄<br>${years}${cell.unknownYearRecords?`<br>${format(cell.unknownYearRecords)} 筆沒有年份`:''}<br><small>位置為 0.01° 網格範圍</small>`;
        const intensity=Math.log1p(cell.records)/Math.log1p(maximumRecords);
        const fillColor=gridColor(.16+intensity*.78);
        L.rectangle([[south,west],[north,east]],{pane:'wildlifeDistribution',renderer:occurrenceRenderer,color:embedMode==='atlas'?'#245fa5':'#f5f1dc',weight:embedMode==='atlas'?.8:.6,opacity:embedMode==='atlas'?.85:.68,fillColor,fillOpacity:embedMode==='atlas'?.76:.34}).bindPopup(popup).addTo(occurrenceLayer);
        locations.push([south+data.gridSize/2,west+data.gridSize/2]);
      }
      showSelectedAnimalStickers(animal,cells);
      boundaryLayer.bringToFront();
      // Labels are markers in Leaflet's marker pane, already above vector paths.
      if(embedMode!=='atlas'){
        if(locations.length===1)map.flyTo(locations[0],Math.max(map.getZoom(),13),{duration:.65});
        else if(locations.length>1)map.flyToBounds(L.latLngBounds(locations),{padding:[38,38],maxZoom:12,duration:.7});
      }
      $('map-title').textContent=`${animal.chineseName||animal.name}全港分布`;
      $('map-scientific').textContent=animal.name;
      $('map-summary').textContent=`${format(recordTotal)} 筆觀察 · ${format(cells.length)} 個分布網格`;
      $('cell-total').textContent=format(cells.length);
      $('cell-total-label').textContent='所選物種網格';
      const speciesPhoto=$('map-species-photo');
      speciesPhoto.alt=animal.chineseName||animal.name;
      speciesPhoto.onerror=()=>{$('map-species-thumb').classList.remove('has-photo');speciesPhoto.removeAttribute('src');};
      if(animal.photo){speciesPhoto.src=animal.photo;$('map-species-thumb').classList.add('has-photo');}
      else{$('map-species-thumb').classList.remove('has-photo');speciesPhoto.removeAttribute('src');}
      $('map-wrap').classList.add('has-observations');
      $('map-legend-mark').classList.add('active');
      $('map-legend-text').textContent='出現紀錄密度';
      renderObservationCard(animal,cells,recordTotal);
    }
    function gridColor(amount){
      const stops=embedMode==='atlas'?[[120,185,239],[52,127,210],[23,65,139]]:[[239,211,138],[155,183,124],[66,119,78]];
      const position=Math.max(0,Math.min(1,amount))*2;
      const start=stops[Math.floor(position)],end=stops[Math.min(2,Math.ceil(position))];
      const progress=position-Math.floor(position);
      const color=start.map((value,index)=>Math.round(value+(end[index]-value)*progress));
      return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
    }
    function escapeHtml(value){return String(value||'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
    let previewPhotoUrl='';
    let pendingSubmissionId='';
    let uploadedPhotoFingerprint='';
    function setLocalDateTime(){
      const now=new Date();
      const local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
      $('observed-at').value=local;
    }
    function createSubmissionId(){
      if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,char=>{
        const random=Math.floor(Math.random()*16);
        return (char==='x'?random:(random&3)|8).toString(16);
      });
    }
    function renderSpeciesOptions(){
      const options=data.animals.map(animal=>{
        const label=`${animal.chineseName||animal.name} · ${animal.name}`;
        return `<option value="${escapeHtml(label)}"></option>`;
      });
      $('species-options').innerHTML=options.join('');
    }
    function handlePhotoSelection(){
      const file=$('citizen-photo').files[0];
      $('form-error').textContent='';
      $('submission-status').classList.remove('visible');
      if(!file)return;
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){
        clearSelectedPhoto({preventDefault(){},stopPropagation(){}});
        $('form-error').textContent='請選擇 JPG、PNG 或 WebP 圖片，檔案不可超過 10 MB。';
        return;
      }
      if(previewPhotoUrl)URL.revokeObjectURL(previewPhotoUrl);
      previewPhotoUrl=URL.createObjectURL(file);
      $('photo-preview').src=previewPhotoUrl;
      $('photo-uploader').classList.add('has-photo');
      if(pendingSubmissionId)pendingSubmissionId=createSubmissionId();
      uploadedPhotoFingerprint='';
    }
    function updateSpeciesCertainty(){
      const unknown=$('species-unknown').checked;
      $('species-search').disabled=unknown;
      $('species-field').classList.toggle('disabled',unknown);
      if(unknown)$('species-search').value='';
    }
    function previewObservation(event){
      event.preventDefault();
      $('form-error').textContent='';
      if(!$('citizen-form').reportValidity())return;
      const config=cloudConfig();
      if(config){submitObservationToCloud(config);return;}
      const selectedLabel=$('species-search').value.trim();
      const selectedAnimal=data?.animals?.find(animal=>`${animal.chineseName||animal.name} · ${animal.name}`===selectedLabel);
      const file=$('citizen-photo').files[0];
      const record={
        id:createSubmissionId(),
        observed_at:new Date($('observed-at').value).toISOString(),
        district:$('observed-district').value,
        species_key:selectedAnimal?.key||null,
        species_name_proposed:selectedAnimal?.name||selectedLabel||null,
        species_uncertain:$('species-unknown').checked||!selectedAnimal,
        notes:$('observation-notes').value.trim(),
        photo_name:file.name,
        moderation_status:'pending',
        publication_consent:$('publication-consent').checked,
      };
      $('submission-status').innerHTML=`<strong>提交預覽已建立</strong>物種：${escapeHtml(selectedAnimal?.chineseName||selectedLabel||'不確定')} · 地區：${escapeHtml(record.district)}<br>拍攝時間：${escapeHtml(new Date(record.observed_at).toLocaleString('zh-HK'))} · 審核狀態預設為「待審核」<br><small>原型記錄編號 ${escapeHtml(record.id)}。資料目前只存在於此頁面，尚未上傳。</small>`;
      $('submission-status').classList.add('visible');
      $('submission-status').dataset.record = JSON.stringify(record);
      $('submission-status').scrollIntoView({behavior:'smooth',block:'nearest'});
    }
    async function submitObservationToCloud(config){
      const button=$('submit-observation');
      const file=$('citizen-photo').files[0];
      const selectedLabel=$('species-search').value.trim();
      const selectedAnimal=data?.animals?.find(animal=>`${animal.chineseName||animal.name} · ${animal.name}`===selectedLabel);
      const speciesUncertain=$('species-unknown').checked||!selectedAnimal;
      if(!pendingSubmissionId)pendingSubmissionId=createSubmissionId();
      const extension=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      const photoPath=`${pendingSubmissionId}/observation.${extension}`;
      const photoFingerprint=`${file.name}:${file.size}:${file.lastModified}`;
      const baseUrl=config.url.replace(/\/$/,'');
      const headers=supabaseHeaders(config);
      button.disabled=true;button.textContent='正在安全提交…';
      $('submission-status').classList.remove('visible');
      try{
        if(uploadedPhotoFingerprint!==photoFingerprint){
          const photoResponse=await fetch(`${baseUrl}/storage/v1/object/citizen-submissions/${photoPath.split('/').map(encodeURIComponent).join('/')}`,{
            method:'POST',headers:{...headers,'Content-Type':file.type},body:file,
          });
          if(!photoResponse.ok)throw new Error(`照片上傳失敗（${photoResponse.status}）。請確認 Supabase 照片桶與上傳政策已建立。`);
          uploadedPhotoFingerprint=photoFingerprint;
        }
        const record={
          id:pendingSubmissionId,
          photo_path:photoPath,
          observed_at:new Date($('observed-at').value).toISOString(),
          district:$('observed-district').value,
          species_key:selectedAnimal?.key||null,
          species_name_proposed:selectedAnimal?.name||selectedLabel||null,
          species_uncertain:speciesUncertain,
          notes:$('observation-notes').value.trim(),
          moderation_status:'pending',
          consent_publication:$('publication-consent').checked,
        };
        const recordResponse=await fetch(`${baseUrl}/rest/v1/citizen_submissions`,{
          method:'POST',headers:{...headers,'Content-Type':'application/json','Content-Profile':'public','Prefer':'return=minimal'},body:JSON.stringify(record),
        });
        if(!recordResponse.ok)throw new Error(`照片已私密上傳，但待審核記錄寫入失敗（${recordResponse.status}）。修正資料表權限後可用相同編號重試。`);
        $('submission-status').innerHTML=`<strong>觀察已送出，等待審核</strong>物種：${escapeHtml(selectedAnimal?.chineseName||selectedLabel||'不確定')} · 地區：${escapeHtml(record.district)}<br>拍攝時間：${escapeHtml(new Date(record.observed_at).toLocaleString('zh-HK'))}<br><small>提交編號 ${escapeHtml(record.id)}。通過審核後才會出現在公開資料中。</small>`;
        $('submission-status').classList.add('visible');
        $('submission-status').scrollIntoView({behavior:'smooth',block:'nearest'});
        pendingSubmissionId='';
        uploadedPhotoFingerprint='';
        $('citizen-form').reset();
        clearSelectedPhoto({preventDefault(){},stopPropagation(){}});
        setLocalDateTime();updateSpeciesCertainty();
      }catch(error){
        $('form-error').textContent=error.message||'提交失敗，請稍後再試。';
      }finally{
        button.disabled=false;button.textContent='提交觀察';
      }
    }
    function clearSelectedPhoto(event){
      event.preventDefault();
      event.stopPropagation();
      $('citizen-photo').value='';
      $('photo-preview').removeAttribute('src');
      $('photo-uploader').classList.remove('has-photo');
      $('form-error').textContent='';
      if(previewPhotoUrl)URL.revokeObjectURL(previewPhotoUrl);
      previewPhotoUrl='';
      pendingSubmissionId='';
      uploadedPhotoFingerprint='';
    }
    async function showAnimal(key){
      const animal=data?.animals?.find(item=>item.key===key);if(!animal)return;
      selectedAnimal=key;
      renderList();
      occurrenceLayer.clearLayers();
      animalStickerLayer.clearLayers();
      stickerMarkerEntries=[];
      $('map-observation-card').hidden=true;
      $('map-title').textContent=`${animal.chineseName||animal.name}觀察分布`;
      $('map-scientific').textContent=animal.name;
      $('map-summary').textContent='正在讀取這個物種的分布資料…';
      try{
        await loadAnimalObservations(animal);
      }catch(error){
        if(selectedAnimal===key)$('map-summary').textContent='分布資料暫時無法讀取，請稍後重試。';
        console.warn('Unable to load the selected species distribution from Supabase.',error);
        return;
      }
      if(selectedAnimal!==key)return;
      showOccurrences(animal);
    }
    function selectDistrict(name){
      if(!data||embedMode==='atlas')return;
      selectedDistrict=name||'';$('district-select').value=selectedDistrict;
      if(selectedDistrict)map.setView(DISTRICT_CENTERS[selectedDistrict],12);
      else map.fitBounds(boundaryLayer.getBounds(),{padding:[28,28],maxZoom:10});
      $('map-observation-card').hidden=true;
      selectedAnimal=null;renderList();
      occurrenceLayer.clearLayers();
      animalStickerLayer.clearLayers();
      stickerMarkerEntries=[];
      $('map-title').textContent=selectedDistrict?`${selectedDistrict}野生生物分布`:'香港野生生物分布';
      $('map-scientific').textContent='';
      $('map-summary').textContent=selectedDistrict?'選取左側動物，查看牠在此區的觀察紀錄。':'點選地圖上的小鄰居，展開觀察筆記。';
      $('map-wrap').classList.remove('has-observations');
      $('map-species-thumb').classList.remove('has-photo');
      $('map-species-photo').removeAttribute('src');
      $('map-legend-mark').classList.remove('active');
      $('map-legend-text').textContent='觀察記錄';
      $('cell-total').textContent=data?.source==='supabase'?'按需':format(data?.summary?.gridCells||0);
      $('cell-total-label').textContent=data?.source==='supabase'?'物種網格':'分布網格';
      if(!selectedDistrict)showFeaturedAnimalStickers();
    }
    let mapGeometryLoaded=false;
    function loadMapGeometry(geometry){
      if(mapGeometryLoaded||!geometry)return;
      coastlineHalo.addData(geometry);
      boundaryLayer.addData(geometry);
      mapGeometryLoaded=true;
      map.invalidateSize({pan:false});
      if(embedMode==='atlas')map.setView(boundaryLayer.getBounds().getCenter(),10,{animate:false});
      else map.fitBounds(boundaryLayer.getBounds(),{padding:[28,28],maxZoom:10});
      renderMapLabels();
    }
    async function ensureMapOutline(){
      if(mapGeometryLoaded)return;
      if(window.HK_TERRITORY_GEOJSON){loadMapGeometry(window.HK_TERRITORY_GEOJSON);return;}
      const response=await fetch('../共用/hong-kong.geojson');
      if(!response.ok)throw new Error('本地香港邊界資料無法讀取');
      loadMapGeometry(await response.json());
    }
    function loadLocalMap(){loadMapGeometry(data.geometry);}
    function cloudConfig(){
      const config=window.SUPABASE_CONFIG;
      const apiKey=config?.publicKey||config?.anonKey;
      if(!config?.url||!apiKey||apiKey==='YOUR_SUPABASE_ANON_KEY')return null;
      return {...config,apiKey,authorization:apiKey.startsWith('sb_publishable_')?'':`Bearer ${apiKey}`};
    }
    function supabaseHeaders(config){
      const headers={'apikey':config.apiKey};
      if(config.authorization)headers.Authorization=config.authorization;
      return headers;
    }
    async function loadCloudDataset(config){
      const select='species_key,chinese_name,scientific_name,category,iucn_code,map_records,grid_cell_count,photo_url,photo_credit,photo_license,inat_taxon_url,district_record_counts_json';
      const headers=supabaseHeaders(config);
      const [speciesResponse,geometryResponse]=await Promise.all([
        fetch(`${config.url.replace(/\/$/,'')}/rest/v1/gacha_species?select=${select}&order=species_key.asc`,{headers}),
        window.HK_TERRITORY_GEOJSON ? Response.json(window.HK_TERRITORY_GEOJSON) : fetch('../共用/hong-kong.geojson')
      ]);
      if(!speciesResponse.ok)throw new Error(`物種資料讀取失敗（${speciesResponse.status}）`);
      if(!geometryResponse.ok)throw new Error('本地香港邊界資料無法讀取');
      const [rows,geometry]=await Promise.all([speciesResponse.json(),geometryResponse.json()]);
      const animals=rows.map(row=>({
        key:row.species_key,
        name:row.scientific_name,
        chineseName:row.chinese_name,
        group:row.category,
        class:'',
        iucn:row.iucn_code,
        photo:row.photo_url,
        photoCredit:row.photo_credit,
        photoLicense:row.photo_license,
        inatId:(row.inat_taxon_url||'').split('/').filter(Boolean).at(-1)||'',
        sourceRecords:row.map_records,
        mapRecords:Number(row.map_records)||0,
        districtRecordCounts:typeof row.district_record_counts_json==='string'?JSON.parse(row.district_record_counts_json):row.district_record_counts_json||{},
        observations:null,
      }));
      return {
        source:'supabase',
        supabaseConfig:config,
        geometry,
        animals,
        gridSize:0.01,
        bounds:[22.1,22.6,113.8,114.5],
        grid:null,
        summary:{mappedCuratedSpecies:animals.length,gridCells:null},
      };
    }
    async function loadAnimalObservations(animal){
      if(Array.isArray(animal.observations))return animal.observations;
      const config=data?.supabaseConfig;
      if(!config)throw new Error('物種分布尚未載入');
      const existingRequest=observationRequests.get(animal.key);
      if(existingRequest)return existingRequest;
      const request=(async()=>{
        const query=new URLSearchParams({select:'distribution_grid_records_json',species_key:`eq.${animal.key}`,limit:'1'});
        const url=`${config.url.replace(/\/$/,'')}/rest/v1/gacha_species?${query}`;
        const response=await fetch(url,{headers:supabaseHeaders(config)});
        if(!response.ok)throw new Error(`物種分布讀取失敗（${response.status}）`);
        const rows=await response.json();
        const records=rows[0]?.distribution_grid_records_json;
        if(!Array.isArray(records))throw new Error('Supabase 未回傳此物種的分布網格');
        animal.observations=records.map(([south,west,firstYear,lastYear,count,unknownYearRecords])=>[
          south,west,firstYear,count,lastYear,unknownYearRecords
        ]);
        return animal.observations;
      })();
      observationRequests.set(animal.key,request);
      try{return await request;}
      finally{observationRequests.delete(animal.key);}
    }
    let pendingAtlasNavigation=null;
    function handleAtlasNavigation(message){
      if(!data){pendingAtlasNavigation=message;return;}
      selectedGroup='全部';
      selectedDistrict='';
      $('district-select').value='';
      $('filters').querySelectorAll('.filter').forEach(button=>{
        const active=button.dataset.group==='全部';
        button.classList.toggle('active',active);
        button.setAttribute('aria-pressed',String(active));
      });
      if(message.type==='wildhk-show-animal'){
        $('search').value='';
        showAnimal(message.key);
        photoReel?.seek(message.key);
      }else{
        $('search').value=message.query;
        renderList(true);
      }
    }
    if(parent!==window&&embedMode==='atlas'){
      window.addEventListener('message',event=>{
        if(event.source!==parent||event.origin!==location.origin)return;
        const message=event.data;
        if(message?.type==='wildhk-favorites-update'){updateObservationFavorite();return;}
        if(message?.type==='wildhk-show-animal'&&typeof message.key==='string')handleAtlasNavigation(message);
        if(message?.type==='wildhk-search-animal'&&typeof message.query==='string')handleAtlasNavigation(message);
      });
    }
    function applyLoadedDataset(){
      loadLocalMap();
      cacheCellDistricts();
      $('species-total').textContent=format(data.summary.mappedCuratedSpecies);
      $('cell-total').textContent=data.source==='supabase'?'按需':format(data.summary.gridCells);
      $('cell-total-label').textContent=data.source==='supabase'?'物種網格':'分布網格';
      $('district-select').disabled=embedMode==='atlas';
      $('search').disabled=false;
      renderSpeciesOptions();
      const availableGroups=new Set(data.animals.map(animal=>displayGroup(animal.group)));
      const filters=groupOrder.filter(group=>group==='全部'||availableGroups.has(group));
      $('filters').innerHTML=filters.map(group=>`<button type="button" class="filter ${group==='全部'?'active':''}" aria-pressed="${group==='全部'}" data-group="${escapeHtml(group)}">${escapeHtml(group)}</button>`).join('');
      $('filters').querySelectorAll('.filter').forEach(button=>button.addEventListener('click',()=>{selectedGroup=button.dataset.group;$('filters').querySelectorAll('.filter').forEach(item=>{item.classList.toggle('active',item===button);item.setAttribute('aria-pressed',String(item===button));});renderList();}));
      renderList();
      showFeaturedAnimalStickers();
      if(parent!==window&&embedMode==='atlas'){
        parent.postMessage({type:'wildhk-experience-ready'},location.origin);
        if(pendingAtlasNavigation){
          const message=pendingAtlasNavigation;
          pendingAtlasNavigation=null;
          handleAtlasNavigation(message);
        }
      }
    }
    function showDatasetUnavailable(message){
      $('prototype-label').textContent='Supabase 尚未連線';
      $('map-summary').textContent=message;
      $('district-select').disabled=true;
      $('search').disabled=true;
      $('animal-list').innerHTML=`<div class="empty">${escapeHtml(message)}<br><small>本機示範資料包含完整分布網格，下載量較大。</small><div class="dataset-actions"><button id="retry-supabase" class="dataset-action" type="button">重試 Supabase</button><button id="load-local-demo" class="dataset-action" type="button">下載本機完整示範資料</button></div></div>`;
      $('retry-supabase').addEventListener('click',init);
      $('load-local-demo').addEventListener('click',loadLocalDataset);
    }
    async function loadLocalDataset(){
      $('map-summary').textContent='正在載入本機示範資料…';
      try{
        const response=await fetch('./curated-species.json.gz');
        if(!response.ok)throw new Error('找不到本機示範資料');
        const decompressed=response.body.pipeThrough(new DecompressionStream('gzip'));
        data=await new Response(decompressed).json();
        data.source='local';
        data.supabaseConfig=null;
        $('prototype-label').textContent='正在使用本機示範資料';
        applyLoadedDataset();
      }catch(error){
        showDatasetUnavailable(error.message||'本機示範資料載入失敗。');
      }
    }
    async function init(){
      const config=cloudConfig();
      if(!config){
        await ensureMapOutline().catch(error=>console.warn('Unable to load the local Hong Kong outline.',error));
        showDatasetUnavailable('請在 map/supabase-config.js 設定公開 anon/publishable key。物種清單和選中物種的分布資料會從 Supabase 按需讀取。');
        return;
      }
      $('map-summary').textContent='正在從 Supabase 載入物種清單…';
      try{
        data=await loadCloudDataset(config);
        $('prototype-label').textContent='物種清單已連接 Supabase';
        $('submit-observation').textContent='提交觀察';
        $('citizen-footnote').textContent='照片會先存入私有空間，觀察資料送交審核。只有審核通過的記錄會出現在公開資料中。';
        $('map-summary').textContent='點選照片，查看牠們在香港的分布。';
        applyLoadedDataset();
      }catch(error){
        console.warn('Supabase data unavailable.',error);
        await ensureMapOutline().catch(outlineError=>console.warn('Unable to load the local Hong Kong outline.',outlineError));
        showDatasetUnavailable(`Supabase 資料讀取失敗（${error.message||'連線錯誤'}）。請確認公開 key 與資料表讀取權限。`);
      }
    }
    let searchTimer;
    function scheduleAnimalSearch(event){
      clearTimeout(searchTimer);
      if(event.isComposing)return;
      searchTimer=setTimeout(()=>renderList(true),250);
    }
    $('search').addEventListener('input',scheduleAnimalSearch);
    $('search').addEventListener('compositionstart',()=>clearTimeout(searchTimer));
    $('search').addEventListener('compositionend',scheduleAnimalSearch);
    if(embedMode!=='atlas')$('district-select').addEventListener('change',event=>selectDistrict(event.target.value));
    $('close-observation-card').addEventListener('click',()=>{$('map-observation-card').hidden=true;});
    $('citizen-photo').addEventListener('change',handlePhotoSelection);
    $('clear-photo').addEventListener('click',clearSelectedPhoto);
    $('species-unknown').addEventListener('change',updateSpeciesCertainty);
    $('citizen-form').addEventListener('submit',previewObservation);
    setLocalDateTime();
    // The notebook form uses the local catalogue and IndexedDB. It remains
    // available without downloading the atlas dataset a second time.
    if(embedMode!=='my-map')init();
    if(window.parent!==window&&embedMode){
      window.addEventListener('wheel',event=>{
        if(event.ctrlKey||document.querySelector('dialog[open]'))return;
        if(event.target.closest('button,a,input,select,textarea,.animal-list,.detail,.reel-stage,.map-observation-card'))return;
        const deltaY=event.deltaMode===1?event.deltaY*16:event.deltaMode===2?event.deltaY*innerHeight:event.deltaY;
        parent.postMessage({type:'wildhk-journey-scroll',deltaY},location.origin);
        event.preventDefault();
      },{capture:true,passive:false});
    }
  
