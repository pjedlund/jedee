// Cover grid: marks each tile `data-loaded` as its cover arrives, spaced out so the covers fade in one after another. Runs in the head, so a capture listener catches every image load (load doesn't bubble).
(() => {
  const GAP = 70;
  let next = performance.now() + 250;

  const reveal = event => {
    const tile = event.target instanceof HTMLImageElement && event.target.closest('.cover-grid li');
    if (!tile) return;
    const now = performance.now();
    const start = Math.max(now, next);
    next = start + GAP;
    tile.style.setProperty('--cover-delay', `${Math.round(start - now)}ms`);
    tile.dataset.loaded = '';
  };

  document.addEventListener('load', reveal, true);
  document.addEventListener('error', reveal, true);
})();
