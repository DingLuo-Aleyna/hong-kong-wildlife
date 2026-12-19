/* Presentation only. The existing form owns validation and cloud submission. */
(() => {
  const form = document.getElementById('citizen-form');
  const section = document.getElementById('citizen-submit');
  const photo = document.getElementById('citizen-photo');
  const uploader = document.getElementById('photo-uploader');
  const info = document.getElementById('photo-selection-info');
  if (!form || !section || !photo || !uploader || !info) return;

  function describePhoto() {
    const file = photo.files[0];
    const selected = Boolean(file && uploader.classList.contains('has-photo'));
    info.hidden = !selected;
    info.textContent = selected ? `${file.name}　${(file.size / (1024 * 1024)).toFixed(1)} MB` : '';
  }
  const refreshPhoto = () => requestAnimationFrame(describePhoto);
  photo.addEventListener('change', refreshPhoto);
  document.getElementById('clear-photo').addEventListener('click', refreshPhoto);
  form.addEventListener('reset', refreshPhoto);

  if (document.documentElement.dataset.embed !== 'my-map' || window.parent === window) return;
  let lastHeight = 0;
  const resize = () => {
    const height = Math.ceil(section.getBoundingClientRect().bottom + window.scrollY + 12);
    if (height === lastHeight) return;
    lastHeight = height;
    parent.postMessage({type:'wildhk-observation-size', height}, location.origin);
  };
  new ResizeObserver(resize).observe(section);
  window.addEventListener('load', resize, {once:true});
})();
