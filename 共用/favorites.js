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
      if (Array.isArray(data)) entries = data;
    } catch { /* A file-based page can still receive the list from its embedded map. */ }
  }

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
      addText(details, 'strong', animal.zh || animal.latin || animal.key);
      if (animal.latin && animal.zh !== animal.latin) addText(details, 'em', animal.latin);
      row.append(details);
      fragment.append(row);
    }
    if (!animals.size) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = '還未收藏動物。到全港尋寶圖點開動物照片，按「加入收藏」，就能在這裡找到牠。';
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
    entries = event.data.items;
    if (book.open) render();
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    readLocal();
    if (book.open) render();
  });
  treasure.addEventListener('load', requestList);
  tab.addEventListener('click', () => {
    if (!received) readLocal();
    render();
    book.showModal();
    list.scrollTop = 0;
    treasure.loading = 'eager';
    requestList();
  });
  document.getElementById('saved-close').onclick = () => book.close();
  book.addEventListener('click', event => {
    if (event.target !== book) return;
    const rect = book.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) book.close();
  });
})();
