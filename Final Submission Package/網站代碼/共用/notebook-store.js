/* Personal encounters stay in this browser. Sharing is a separate explicit action. */
(() => {
  'use strict';
  if (window.WildHKNotebook) return;
  let opening;
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('wildhk-notebook') : null;
  const announce = () => window.dispatchEvent(new Event('wildhk-notebook-change'));
  if (channel) channel.onmessage = announce;
  const publish = () => { announce(); channel?.postMessage('changed'); };

  function database() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('這個瀏覽器無法儲存照片。請使用一般瀏覽模式，或先匯出已有的手帳。')); return; }
      const request = indexedDB.open('wild-hong-kong-notebook', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('encounters', { keyPath: 'id' });
        db.createObjectStore('drafts', { keyPath: 'id' });
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); opening = null; };
        resolve(request.result);
      };
      request.onerror = () => { opening = null; reject(new Error('手帳暫時無法儲存。請保留此頁，檢查瀏覽器的儲存空間與私隱設定後重試。')); };
      request.onblocked = () => { opening = null; reject(new Error('請先關閉其他舊版網站分頁，再重新儲存。')); };
    });
    return opening;
  }

  async function transaction(store, mode, action) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = action(tx.objectStore(store));
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = tx.onabort = () => reject(new Error('未能儲存這次更改。照片與文字仍留在表單中，請檢查可用空間後重試。'));
    });
  }

  window.WildHKNotebook = {
    async list() {
      const records = await transaction('encounters', 'readonly', store => store.getAll());
      return records.sort((a, b) => b.observedAt.localeCompare(a.observedAt));
    },
    get: id => transaction('encounters', 'readonly', store => store.get(id)),
    async save(record) {
      const now = new Date().toISOString();
      const item = { ...record, id: record.id || crypto.randomUUID(), updatedAt: now, savedAt: record.savedAt || now };
      await transaction('encounters', 'readwrite', store => store.put(item));
      publish();
      return item;
    },
    async remove(id) {
      await transaction('encounters', 'readwrite', store => store.delete(id));
      publish();
    },
    draft: () => transaction('drafts', 'readonly', store => store.get('observation')),
    saveDraft: draft => transaction('drafts', 'readwrite', store => store.put({ ...draft, id: 'observation' })),
    clearDraft: () => transaction('drafts', 'readwrite', store => store.delete('observation')),
  };
})();
