/* The embedded field note saves privately. Public sharing is a separate choice. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const form = byId('citizen-form');
  const section = byId('citizen-submit');
  const photo = byId('citizen-photo');
  const uploader = byId('photo-uploader');
  const info = byId('photo-selection-info');
  if (!form || !section || !photo || !uploader || !info) return;

  let retainedPhoto = null;
  let retainedPhotoName = '';
  function describePhoto() {
    const file = photo.files[0] || retainedPhoto;
    const selected = Boolean(file && uploader.classList.contains('has-photo'));
    info.hidden = !selected;
    info.textContent = selected ? `${file.name || retainedPhotoName || '偶遇照片'}　${(file.size / (1024 * 1024)).toFixed(1)} MB` : '';
  }
  const refreshPhoto = () => requestAnimationFrame(describePhoto);
  photo.addEventListener('change', refreshPhoto);
  byId('clear-photo').addEventListener('click', refreshPhoto);
  form.addEventListener('reset', refreshPhoto);

  const embedded = document.documentElement.dataset.embed === 'my-map' && parent !== window;
  if (!embedded) return;

  let lastHeight = 0;
  const resize = () => {
    const height = Math.ceil(section.getBoundingClientRect().bottom + scrollY + 12);
    if (height === lastHeight) return;
    lastHeight = height;
    parent.postMessage({ type: 'wildhk-observation-size', height }, location.origin);
  };
  new ResizeObserver(resize).observe(section);
  window.addEventListener('load', resize, { once: true });

  const store = window.WildHKNotebook;
  const submit = byId('submit-observation');
  const status = byId('submission-status');
  const error = byId('form-error');
  const consent = byId('publication-consent');
  const date = byId('observed-at');
  const district = byId('observed-district');
  const species = byId('species-search');
  const unknown = byId('species-unknown');
  const notes = byId('observation-notes');
  let catalogue = [];
  try { catalogue = parent.GACHA_SPECIES || []; } catch {}
  const speciesOptions = byId('species-options');
  for (const animal of catalogue) {
    const option = document.createElement('option');
    option.value = animal.name + (animal.scientificName ? ' · ' + animal.scientificName : '');
    speciesOptions.append(option);
  }

  consent.required = false;
  consent.checked = false;
  consent.nextElementSibling.replaceChildren(document.createTextNode('我願意將這次偶遇另行送交審核，供生態教育展示。'));
  const shareNote = document.createElement('small');
  shareNote.textContent = '選填。勾選即確認你有權分享這張照片，公開資料只顯示大約地區。';
  consent.nextElementSibling.append(shareNote);
  section.querySelector('.observation-consent .observation-panel-heading').textContent = '公開分享（選填）';
  byId('citizen-footnote').textContent = '照片與偶遇紀錄會儲存在此瀏覽器。只有勾選公開分享，才會另行上傳至審核空間。';
  byId('species-search-help').textContent = '可填寫名稱，不確定也可以稍後再補。';
  submit.textContent = '存入我的手帳';
  const draftStatus = document.createElement('p');
  draftStatus.className = 'observation-draft-status';
  draftStatus.setAttribute('role', 'status');
  draftStatus.setAttribute('aria-live', 'polite');
  section.append(draftStatus);

  let activeRecord = null;
  let selectedSpecies = null;
  let retainedPreviewUrl = '';
  let draftTimer;
  let pendingDraft = Promise.resolve();
  let restoring = true;
  let receivedPrefill = false;
  let saving = false;
  let cloudId = '';
  let uploadedFingerprint = '';

  function updateParentHeading() {
    try {
      const heading = parent.document.getElementById('notebook-form-title');
      if (heading) heading.textContent = activeRecord ? '編輯偶遇紀錄' : '上傳偶遇紀錄';
    } catch {}
  }

  function identifySpecies() {
    if (unknown.checked) return null;
    const text = species.value.trim();
    const match = catalogue.find(animal => text === animal.name || text === animal.scientificName || text === animal.name + ' · ' + animal.scientificName);
    if (match) return { key: match.key, zh: match.name, latin: match.scientificName || '' };
    if (selectedSpecies && [selectedSpecies.zh, selectedSpecies.latin, selectedSpecies.zh + ' · ' + selectedSpecies.latin].includes(text)) return selectedSpecies;
    return null;
  }
  function updateCertainty() {
    species.disabled = unknown.checked;
    byId('species-field').classList.toggle('disabled', unknown.checked);
  }
  function showRetainedPhoto(blob, name) {
    if (retainedPreviewUrl) URL.revokeObjectURL(retainedPreviewUrl);
    retainedPreviewUrl = '';
    retainedPhoto = blob instanceof Blob ? blob : null;
    retainedPhotoName = name || '';
    photo.required = !retainedPhoto;
    photo.value = '';
    if (retainedPhoto) {
      retainedPreviewUrl = URL.createObjectURL(retainedPhoto);
      byId('photo-preview').src = retainedPreviewUrl;
      uploader.classList.add('has-photo');
    } else {
      byId('photo-preview').removeAttribute('src');
      uploader.classList.remove('has-photo');
    }
    describePhoto();
  }
  function snapshot() {
    return {
      recordId: activeRecord?.id || null,
      original: activeRecord,
      observedAtLocal: date.value,
      district: district.value,
      speciesLabel: species.value,
      selectedSpecies: identifySpecies(),
      speciesUncertain: unknown.checked,
      notes: notes.value,
      photo: photo.files[0] || retainedPhoto,
      photoName: photo.files[0]?.name || retainedPhotoName,
    };
  }
  function queueDraft() {
    if (restoring || saving || !store) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      const draft = snapshot();
      pendingDraft = pendingDraft.catch(() => {}).then(() => store.saveDraft(draft));
      pendingDraft.then(() => { draftStatus.textContent = '草稿已保留，可以稍後再寫。'; })
        .catch(() => { draftStatus.textContent = '草稿暫時無法自動儲存。請保留此頁並嘗試存入手帳。'; });
    }, 500);
  }
  form.addEventListener('input', queueDraft);
  form.addEventListener('change', queueDraft);
  photo.addEventListener('change', () => {
    if (!photo.files.length) return;
    if (retainedPreviewUrl) URL.revokeObjectURL(retainedPreviewUrl);
    retainedPreviewUrl = '';
    retainedPhoto = null;
    retainedPhotoName = '';
    photo.required = true;
    uploadedFingerprint = '';
    cloudId = '';
  }, { capture: true });
  byId('clear-photo').addEventListener('click', () => { showRetainedPhoto(null, ''); queueDraft(); });
  consent.addEventListener('change', () => { submit.textContent = consent.checked ? '儲存並送交審核' : '存入我的手帳'; });

  function populate(record) {
    activeRecord = record;
    selectedSpecies = record.speciesKey ? { key: record.speciesKey, zh: record.speciesName, latin: record.latin || '' } : null;
    const parsed = new Date(record.observedAt);
    if (!Number.isNaN(parsed.getTime())) date.value = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    district.value = record.district || '';
    species.value = (record.speciesName || '') + (record.latin ? ' · ' + record.latin : '');
    unknown.checked = Boolean(record.speciesUncertain && !record.speciesName);
    notes.value = record.notes || '';
    consent.checked = false;
    submit.textContent = '存入我的手帳';
    updateCertainty();
    showRetainedPhoto(record.photo, record.photoName);
    error.textContent = '';
    status.classList.remove('visible');
    cloudId = ''; uploadedFingerprint = '';
  }
  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== location.origin || event.data?.type !== 'wildhk-prefill-observation') return;
    receivedPrefill = true;
    const { animal, record } = event.data;
    if (saving) return;
    error.textContent = '';
    status.classList.remove('visible');
    status.replaceChildren();
    if (record) populate(record);
    else if (animal) {
      if (activeRecord) {
        activeRecord = null;
        form.reset();
        showRetainedPhoto(null, '');
        const now = new Date();
        date.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      }
      selectedSpecies = { key: animal.key, zh: animal.zh || animal.chineseName || animal.name || '', latin: animal.latin || animal.scientificName || '' };
      species.value = selectedSpecies.zh + (selectedSpecies.latin ? ' · ' + selectedSpecies.latin : '');
      unknown.checked = false;
      updateCertainty();
    }
    updateParentHeading();
    queueDraft();
    resize();
  });

  async function shareRecord(record) {
    const config = window.SUPABASE_CONFIG;
    const apiKey = config?.publicKey || config?.anonKey;
    if (!config?.url || !apiKey) throw new Error('公開分享暫時無法連線。紀錄已保存在你的手帳。');
    const headers = { apikey: apiKey };
    if (!apiKey.startsWith('sb_publishable_')) headers.Authorization = 'Bearer ' + apiKey;
    if (!cloudId) cloudId = crypto.randomUUID();
    const type = record.photo.type;
    const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[type];
    const path = cloudId + '/observation.' + extension;
    const fingerprint = record.photoName + ':' + record.photo.size + ':' + record.photo.type + ':' + (record.photo.lastModified || '');
    const baseUrl = config.url.replace(/\/$/, '');
    if (uploadedFingerprint !== fingerprint) {
      const response = await fetch(baseUrl + '/storage/v1/object/citizen-submissions/' + path, {
        method: 'POST', headers: { ...headers, 'Content-Type': type }, body: record.photo,
      });
      if (!response.ok) throw new Error('公開分享的照片未能上傳（' + response.status + '）。紀錄已保存在你的手帳，可以稍後重試。');
      uploadedFingerprint = fingerprint;
    }
    const response = await fetch(baseUrl + '/rest/v1/citizen_submissions', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', 'Content-Profile': 'public', Prefer: 'return=minimal' },
      body: JSON.stringify({
        id: cloudId, photo_path: path, observed_at: record.observedAt,
        district: record.district, species_key: record.speciesKey,
        species_name_proposed: record.latin || record.speciesName || null,
        species_uncertain: record.speciesUncertain, notes: record.notes,
        moderation_status: 'pending', consent_publication: true,
      }),
    });
    if (!response.ok) throw new Error('照片已私密上傳，但審核紀錄未能送出（' + response.status + '）。手帳紀錄已保留，可以稍後重試。');
    return cloudId;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (saving) return;
    error.textContent = '';
    if (!form.reportValidity()) return;
    const file = photo.files[0] || retainedPhoto;
    if (!(file instanceof Blob) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      error.textContent = '請選擇 JPG、PNG 或 WebP 照片，檔案不可超過 10 MB。';
      return;
    }
    const observed = new Date(date.value);
    if (Number.isNaN(observed.getTime())) { error.textContent = '請填寫有效的拍攝日期與時間。'; date.focus(); return; }
    if (observed.getTime() > Date.now() + 60000) { error.textContent = '拍攝時間不能晚於現在，請檢查日期與時間。'; date.focus(); return; }
    if (!store) { error.textContent = '手帳儲存功能暫時無法載入，請保留表單並重新連線。'; return; }
    const animal = identifySpecies();
    const wantsToShare = consent.checked;
    const previous = activeRecord || {};
    const record = {
      ...previous,
      observedAt: observed.toISOString(), district: district.value,
      speciesKey: animal?.key || null,
      speciesName: unknown.checked ? '' : (animal?.zh || species.value.trim()),
      latin: animal?.latin || '',
      speciesUncertain: unknown.checked || !animal,
      notes: notes.value.trim(), photo: file,
      photoName: photo.files[0]?.name || retainedPhotoName || '偶遇照片',
      publicationConsent: wantsToShare, shared: previous.shared || false,
    };
    saving = true; submit.disabled = true;
    submit.textContent = wantsToShare ? '正在儲存並送交審核…' : '正在儲存…';
    clearTimeout(draftTimer);
    status.classList.remove('visible');
    try {
      if (record.id && !await store.get(record.id)) {
        throw new Error('這筆偶遇已被移除，無法覆寫。照片與文字仍留在表單中。');
      }
      const saved = await store.save(record);
      activeRecord = saved;
      if (wantsToShare) {
        const submissionId = await shareRecord(saved);
        activeRecord = await store.save({ ...saved, shared: true, cloudSubmissionId: submissionId });
      }
      await pendingDraft.catch(() => {});
      await store.clearDraft();
      restoring = true;
      form.reset();
      showRetainedPhoto(null, '');
      const now = new Date();
      date.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      updateCertainty();
      selectedSpecies = null;
      const id = activeRecord.id;
      activeRecord = null; cloudId = ''; uploadedFingerprint = '';
      updateParentHeading();
      draftStatus.textContent = '';
      status.replaceChildren();
      const title = document.createElement('strong'); title.textContent = '偶遇已存入你的手帳';
      status.append(title, document.createTextNode(wantsToShare ? '這次分享亦已送交審核，通過後才會公開。' : '照片與紀錄只保留在此瀏覽器。'));
      status.classList.add('visible');
      parent.postMessage({ type: 'wildhk-encounter-saved', id }, location.origin);
    } catch (problem) {
      error.textContent = problem.message || '未能儲存，照片與文字仍留在表單中，請稍後重試。';
      if (activeRecord?.id) {
        parent.postMessage({ type: 'wildhk-encounter-updated', id: activeRecord.id }, location.origin);
      }
    } finally {
      saving = false; restoring = false; submit.disabled = false;
      submit.textContent = consent.checked ? '儲存並送交審核' : '存入我的手帳';
      resize();
    }
  }, { capture: true });

  (async () => {
    try {
      let draft = await store?.draft();
      if (draft?.original?.id && !await store.get(draft.original.id)) {
        await store.clearDraft();
        draft = null;
        draftStatus.textContent = '原紀錄已移除，已清除對應的編輯草稿。';
      }
      if (draft && !receivedPrefill) {
        activeRecord = draft.original || null;
        selectedSpecies = draft.selectedSpecies || null;
        date.value = draft.observedAtLocal || date.value;
        district.value = draft.district || '';
        species.value = draft.speciesLabel || '';
        unknown.checked = Boolean(draft.speciesUncertain);
        notes.value = draft.notes || '';
        showRetainedPhoto(draft.photo, draft.photoName);
        updateCertainty();
        draftStatus.textContent = '已恢復上次未完成的偶遇紀錄。';
      }
    } catch { draftStatus.textContent = '草稿暫時無法讀取，仍可填寫新的偶遇紀錄。'; }
    finally {
      restoring = false;
      updateParentHeading();
      parent.postMessage({ type: 'wildhk-experience-ready' }, location.origin);
      resize();
    }
  })();
})();
