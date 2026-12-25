/* The notebook reflects the same favorites used by the map, treasure hunt and gacha. */
(() => {
  'use strict';
  const root = document.getElementById('personal-notebook');
  if (!root) return;
  const byId = id => document.getElementById(id);
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const favoritesList = byId('notebook-favorites');
  const encountersList = byId('notebook-encounters');
  const status = byId('notebook-storage-status');
  const normalStatus = status.textContent;
  let records = [];
  let refreshVersion = 0;
  let photoUrls = [];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function button(text, className, handler) {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', handler);
    return node;
  }
  function selectTab(name, focus = false) {
    if (name !== 'met') { byId('notebook-form').hidden = true; byId('add-encounter').setAttribute('aria-expanded', 'false'); }
    for (const tab of tabs) {
      const selected = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      byId(tab.getAttribute('aria-controls')).hidden = !selected;
      if (selected && focus) tab.focus({ preventScroll: true });
    }
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => selectTab(tab.dataset.tab));
    tab.addEventListener('keydown', event => {
      const positions = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
      if (!(event.key in positions)) return;
      event.preventDefault();
      selectTab(tabs[positions[event.key]].dataset.tab, true);
    });
  }
  function photo(url, alt) {
    const frame = element('span', 'notebook-photo');
    const fallback = element('span', 'notebook-photo-fallback', '照片暫未載入');
    frame.append(fallback);
    if (!url || !/^(https?:|blob:)/i.test(url)) { fallback.textContent = '暫無照片'; return frame; }
    const image = new Image();
    image.alt = alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => { fallback.hidden = true; };
    image.onerror = () => { image.remove(); fallback.hidden = false; };
    image.src = url;
    frame.append(image);
    return frame;
  }
  function removeButton(name, handler, label = '') {
    const node = button('', 'notebook-remove', handler);
    node.setAttribute('aria-label', '移除' + name);
    if (label) node.classList.add('notebook-remove--label');
    node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
    if (label) node.append(element('span', '', label));
    return node;
  }
  async function confirmRemoval(name, copy) {
    return window.confirmWildHKAction
      ? window.confirmWildHKAction('移除「' + name + '」？', copy, '確認移除')
      : window.confirm('確定移除「' + name + '」嗎？');
  }
  function emptyState(title, copy, action, handler) {
    const item = element('li', 'notebook-empty');
    item.append(element('h3', '', title), element('p', '', copy), button(action, 'notebook-text-button', handler));
    return item;
  }
  function renderFavorites() {
    const saved = window.getWildHKFavorites?.() || [];
    const animals = [...new Map(saved.filter(item => item?.key).map(item => [item.key, item])).values()];
    byId('notebook-want-count').textContent = animals.length;
    const fragment = document.createDocumentFragment();
    const catalogue = new Map((window.GACHA_SPECIES || []).map(item => [item.key, item]));
    for (const item of animals) {
      const known = catalogue.get(item.key);
      const animal = { ...item, zh: item.zh || known?.name || item.latin || item.key, latin: item.latin || known?.scientificName || '', photoUrl: item.photoUrl || known?.photo || '' };
      const card = element('li', 'notebook-card');
      const open = button('', 'notebook-card-open', () => window.openWildHKAnimal?.(animal.key));
      open.setAttribute('aria-label', '查看' + animal.zh + '的分布');
      const copy = element('span', 'notebook-card-copy');
      copy.append(element('h3', '', animal.zh), element('em', '', animal.latin));
      open.append(photo(animal.photoUrl, animal.zh), copy);
      const actions = element('div', 'notebook-card-actions');
      actions.append(removeButton(animal.zh, async () => {
        if (!await confirmRemoval(animal.zh, '只會移除這張收藏卡片，已寫下的偶遇紀錄會保留。')) return;
        window.setWildHKFavorite?.(animal, false);
        byId('notebook-want-tab').focus({ preventScroll: true });
      }, '移除收藏'));
      card.append(open, actions);
      fragment.append(card);
    }
    if (!animals.length) fragment.append(emptyState('把想認識的牠，收進第一頁。', '在地圖、尋寶圖或扭蛋中收藏動物，牠們的照片卡片就會出現在這裡。', '去認識野生動物', () => byId('atlas-section').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })));
    favoritesList.replaceChildren(fragment);
  }
  function renderEncounters() {
    for (const url of photoUrls) URL.revokeObjectURL(url);
    photoUrls = [];
    byId('notebook-met-count').textContent = records.length;
    const fragment = document.createDocumentFragment();
    for (const record of records) {
      const name = record.speciesName || '還未認出的鄰居';
      const card = element('li', 'notebook-card');
      let url = '';
      if (record.photo instanceof Blob) { url = URL.createObjectURL(record.photo); photoUrls.push(url); }
      card.append(photo(url, name));
      const copy = element('div', 'notebook-card-copy');
      copy.append(element('h3', '', name));
      if (record.latin) copy.append(element('em', '', record.latin));
      const meta = element('p', 'notebook-encounter-meta');
      const date = new Date(record.observedAt);
      if (!Number.isNaN(date.getTime())) {
        const time = element('time', '', date.toLocaleDateString('zh-HK', { year: 'numeric', month: 'long', day: 'numeric' }));
        time.dateTime = record.observedAt;
        meta.append(time);
      }
      if (record.district) meta.append(element('span', '', record.district));
      copy.append(meta);
      if (record.notes) copy.append(element('p', 'notebook-encounter-notes', record.notes));
      const actions = element('div', 'notebook-card-actions');
      actions.append(button('編輯紀錄', 'notebook-text-button', () => window.openWildHKObservation?.(null, record)));
      actions.append(removeButton('這次' + name + '的偶遇紀錄', async () => {
        if (!await confirmRemoval(name + '的偶遇紀錄', '這次偶遇的照片和文字會從此瀏覽器移除，動物收藏會保留。')) return;
        try {
          await window.WildHKNotebook.remove(record.id);
          byId('notebook-met-tab').focus({ preventScroll: true });
        } catch (error) { window.showWildHKMessage?.(error.message); }
      }));
      card.append(copy, actions);
      fragment.append(card);
    }
    encountersList.replaceChildren(fragment);
  }
  async function refreshEncounters() {
    const version = ++refreshVersion;
    try {
      const next = await window.WildHKNotebook.list();
      if (version !== refreshVersion) return;
      records = next;
      renderEncounters();
      status.textContent = normalStatus;
      status.classList.remove('is-error');
    } catch (error) {
      status.textContent = error.message || '偶遇紀錄暫時無法讀取，請檢查瀏覽器的儲存空間與私隱設定。';
      status.classList.add('is-error');
    }
  }
  byId('add-encounter').addEventListener('click', () => window.openWildHKObservation?.());
  byId('collapse-observation').addEventListener('click', () => {
    byId('notebook-form').hidden = true;
    byId('add-encounter').setAttribute('aria-expanded', 'false');
    byId('add-encounter').focus({ preventScroll: true });
  });
  window.addEventListener('wildhk-favorites-change', renderFavorites);
  window.addEventListener('wildhk-notebook-change', refreshEncounters);
  window.addEventListener('pageshow', () => { renderFavorites(); refreshEncounters(); });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== document.querySelector('.my-map-frame')?.contentWindow || event.data?.type !== 'wildhk-encounter-saved') return;
    selectTab('met', true);
    byId('notebook-form').hidden = true;
    byId('add-encounter').setAttribute('aria-expanded', 'false');
    refreshEncounters();
  });
  window.addEventListener('pagehide', () => { for (const url of photoUrls) URL.revokeObjectURL(url); });
  renderFavorites();
  renderEncounters();
  refreshEncounters();
})();
