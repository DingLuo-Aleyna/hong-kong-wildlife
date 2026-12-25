/* Small, contextual hand-offs between the site's existing chapters. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scrollTo = element => element.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' });
  const toast = document.createElement('p');
  toast.id = 'site-feedback'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite'); toast.hidden = true;
  document.body.append(toast);
  let toastTimer;
  window.showWildHKMessage = message => {
    clearTimeout(toastTimer); toast.textContent = message; toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
  };

  const confirmation = document.createElement('dialog');
  confirmation.id = 'site-confirmation';
  confirmation.setAttribute('aria-labelledby', 'confirmation-title');
  confirmation.setAttribute('aria-describedby', 'confirmation-copy');
  confirmation.innerHTML = '<form method="dialog"><h2 id="confirmation-title"></h2><p id="confirmation-copy"></p><div><button value="cancel" autofocus>保留收藏</button><button value="confirm" class="confirmation-accept">確認移除</button></div></form>';
  document.body.append(confirmation);
  window.confirmWildHKAction = (title, copy, accept = '確認移除') => new Promise(resolve => {
    if (confirmation.open) { resolve(false); return; }
    confirmation.querySelector('h2').textContent = title;
    confirmation.querySelector('p').textContent = copy;
    confirmation.querySelector('.confirmation-accept').textContent = accept;
    confirmation.querySelector('[value="cancel"]').textContent = accept === '確認移除' ? '保留' : '取消';
    confirmation.returnValue = 'cancel';
    confirmation.addEventListener('close', () => resolve(confirmation.returnValue === 'confirm'), { once: true });
    confirmation.showModal();
  });

  const queued = new Map();
  const frames = [...document.querySelectorAll('.journey-frame')];
  function deliver(frame, message) {
    if (!frame) return;
    if (frame.dataset.experienceReady === 'true') frame.contentWindow.postMessage(message, location.origin);
    else queued.set(frame, message);
  }
  window.addEventListener('message', event => {
    if (event.origin !== location.origin) return;
    const frame = frames.find(item => item.contentWindow === event.source);
    if (!frame) return;
    if (event.data?.type === 'wildhk-experience-ready') {
      frame.dataset.experienceReady = 'true';
      if (queued.has(frame)) { deliver(frame, queued.get(frame)); queued.delete(frame); }
    }
    if (event.data?.type === 'wildhk-open-animal') window.openWildHKAnimal(event.data.key);
    if (event.data?.type === 'wildhk-encounter-saved') {
      window.dispatchEvent(new Event('wildhk-notebook-change'));
      window.showWildHKMessage('這次偶遇已存入你的手帳。');
    }
  });
  window.openWildHKAnimal = key => {
    const frame = document.querySelector('.atlas-frame');
    frame.loading = 'eager';
    deliver(frame, { type: 'wildhk-show-animal', key });
    scrollTo(document.getElementById('atlas-section'));
  };
  window.openWildHKObservation = (animal = null, record = null) => {
    document.getElementById('notebook-met-tab')?.click();
    const wrapper = document.getElementById('notebook-form');
    wrapper.hidden = false;
    document.getElementById('notebook-form-title').textContent = record ? '編輯偶遇紀錄' : '上傳偶遇紀錄';
    document.getElementById('add-encounter').setAttribute('aria-expanded', 'true');
    const frame = document.querySelector('.my-map-frame'); frame.loading = 'eager';
    deliver(frame, { type: 'wildhk-prefill-observation', animal, record });
    scrollTo(wrapper);
  };

  // These are invitations into real catalogue entries, with no invented species match.
  const animals = [
    ['boar', '野豬'], ['squirrel', '赤腹松鼠'], ['gecko', '中國壁虎'], ['butterfly', '金裳鳳蝶'], ['bird', '叉尾太陽鳥'],
  ];
  for (const [className, name] of animals) {
    const illustration = document.querySelector('.hero-animal--' + className);
    if (!illustration) continue;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'hero-discovery';
    button.setAttribute('aria-label', '認識' + name); button.title = '認識' + name;
    button.innerHTML = '<span>牠是誰？</span>';
    button.onclick = () => {
      const item = window.GACHA_SPECIES?.find(animal => animal.name === name || animal.name.startsWith(name));
      if (item) window.openWildHKAnimal(item.key);
      else {
        deliver(document.querySelector('.atlas-frame'), { type: 'wildhk-search-animal', query: name });
        scrollTo(document.getElementById('atlas-section'));
      }
    };
    illustration.append(button);
  }
  document.querySelector('.hero-animals')?.removeAttribute('aria-hidden');
})();
