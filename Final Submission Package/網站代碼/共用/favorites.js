(() => {
  const tab = document.getElementById('saved-tab');
  const book = document.getElementById('saved-book');
  const list = document.getElementById('saved-animals');
  const treasure = document.querySelector('.neighborhood-frame');
  const key = 'wild-hong-kong-v2-neighbour-favorites';
  const target = location.protocol === 'file:' ? '*' : location.origin;
  let entries = [];
  let received = false;

  function readLocal() {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '[]');
      entries = Array.isArray(data) ? data : [];
    } catch { /* A file-based page can still receive the list from its embedded map. */ }
  }

  // Share the map's latest list, including in-memory changes when storage is unavailable.
  readLocal();
  window.getWildHKFavoriteKeys = () => new Set(entries.map(item => item?.key).filter(Boolean));
  window.getWildHKFavorites = () => entries.map(item => ({ ...item }));
  function notifyChange() {
    document.getElementById('saved-size').textContent = new Set(entries.map(item => item.key)).size + ' 種';
    tab.setAttribute('aria-label', '我的收藏，共 ' + new Set(entries.map(item => item.key)).size + ' 種動物');
    if (book.open) render();
    for (const frame of document.querySelectorAll('.journey-frame')) frame.contentWindow?.postMessage({ type: 'wildhk-favorites-update', items: entries }, target);
    window.dispatchEvent(new Event('wildhk-favorites-change'));
  }
  window.replaceWildHKFavorites = items => {
    if (!Array.isArray(items)) return;
    entries = [...new Map(items.filter(item => item?.key).map(item => [item.key, item])).values()];
    try { localStorage.setItem(key, JSON.stringify(entries)); } catch {}
    notifyChange();
  };

  // Keep all site sections on the same notebook list.
  window.setWildHKFavorite = (animal, shouldSave = true) => {
    const keyValue = animal?.key;
    if (!keyValue) return false;
    const index = entries.findIndex(item => item?.key === keyValue);
    if (shouldSave) {
      const item = {
        key: keyValue,
        zh: animal.zh || animal.chineseName || animal.name || animal.scientificName || keyValue,
        latin: animal.latin || animal.scientificName || animal.name || '',
        photoUrl: animal.photoUrl || animal.photo || '',
        station: animal.station || entries[index]?.station || '',
        savedAt: entries[index]?.savedAt || new Date().toISOString(),
      };
      if (index >= 0) entries[index] = { ...entries[index], ...item };
      else entries.unshift(item);
    } else if (index >= 0) {
      entries.splice(index, 1);
    }
    try { localStorage.setItem(key, JSON.stringify(entries)); }
    catch { window.showWildHKMessage?.('收藏暫時只保留於此分頁。請檢查瀏覽器的儲存空間與私隱設定。'); }
    notifyChange();
    if (shouldSave && index < 0) {
      window.showWildHKMessage?.('已收藏「' + (animal.zh || animal.chineseName || animal.name) + '」。下次偶遇，可以再補上紀錄。');
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) tab.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 300 });
    }
    return shouldSave;
  };

  function addText(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
  }

  function render() {
    const animals = new Map();
    for (const item of entries) {
      if (item?.key && !animals.has(item.key)) animals.set(item.key, item);
    }
    document.getElementById('saved-size').textContent = animals.size + ' 種';
    const fragment = document.createDocumentFragment();
    for (const animal of animals.values()) {
      const row = document.createElement('li');
      if (/^https?:\/\//i.test(animal.photoUrl || '')) {
        const photo = new Image();
        photo.loading = 'lazy';
        photo.alt = '';
        photo.referrerPolicy = 'no-referrer';
        photo.onerror = () => photo.remove();
        photo.src = animal.photoUrl;
        row.append(photo);
      }
      const details = document.createElement('div');
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'saved-open';
      open.textContent = animal.zh || animal.latin || animal.key;
      open.setAttribute('aria-label', '查看' + open.textContent + '的分布');
      open.onclick = () => { book.close(); window.openWildHKAnimal?.(animal.key); };
      details.append(open);
      if (animal.latin && animal.zh !== animal.latin) addText(details, 'em', animal.latin);
      row.append(details);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'saved-remove';
      const name = animal.zh || animal.latin || animal.key;
      remove.setAttribute('aria-label', '移除' + name);
      remove.title = '移除收藏';
      remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
      remove.addEventListener('click', async () => {
        const confirmed = window.confirmWildHKAction
          ? await window.confirmWildHKAction('移除「' + name + '」？', '牠會離開「想認識」清單，已寫下的偶遇紀錄會保留。', '確認移除')
          : window.confirm('確定將「' + name + '」從我的收藏移除嗎？');
        if (!confirmed) return;
        window.setWildHKFavorite(animal, false);
        const next = list.querySelector('.saved-remove') || book;
        next.focus({ preventScroll: true });
        window.showWildHKMessage?.('已移除「' + name + '」。');
      });
      row.append(remove);
      fragment.append(row);
    }
    if (!animals.size) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      addText(empty, 'p', '有哪一位鄰居，讓你想多認識一點？');
      const start = document.createElement('button');
      start.type = 'button'; start.textContent = '去看看動物照片';
      start.onclick = () => { book.close(); document.getElementById('atlas-section').scrollIntoView({ behavior: 'smooth' }); };
      empty.append(start);
      fragment.append(empty);
    }
    list.replaceChildren(fragment);
  }

  function requestList() {
    treasure.contentWindow?.postMessage({ type: 'wildhk-request-favorites' }, target);
  }
  window.addEventListener('message', event => {
    if (event.source !== treasure.contentWindow || event.origin !== location.origin) return;
    if (event.data?.type !== 'wildhk-favorites' || !Array.isArray(event.data.items)) return;
    received = true;
    if (location.protocol === 'file:') window.replaceWildHKFavorites(event.data.items);
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    readLocal();
    notifyChange();
  });
  treasure.addEventListener('load', () => { notifyChange(); requestList(); });
  tab.addEventListener('click', () => {
    if (!received) readLocal();
    render();
    book.showModal();
    list.scrollTop = 0;
    book.focus({ preventScroll: true });
  });
  book.addEventListener('click', event => {
    if (event.target !== book) return;
    const rect = book.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) book.close();
  });
  notifyChange();
})();
