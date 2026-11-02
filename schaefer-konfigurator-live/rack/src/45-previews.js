/* =====================================================================
   Artikelbilder für Zubehör, Bestückung und Produktdetails
   Inhalt: Originale Herstellerabbildungen bei Sichtbarkeit laden.
   Keine Render-Warteschlange und keine alten Bilder aus IndexedDB.
   ===================================================================== */
const Previews = (() => {
  const cache = new Map();
  function request(id, cb) {
    const product = PRODUCT_INDEX.get(id) || (String(id).startsWith('dev:') ? { model: id } : null);
    const url = rackArticlePhoto(product);
    cache.set(id, url); cb(url);
  }
  function observe(root) {
    root.querySelectorAll('[data-pv]').forEach(el => {
      if (el.classList.contains('has')) return;
      request(el.dataset.pv, url => {
        if (!url) return;
        el.innerHTML = selectionPhotoHtml(url);
        el.classList.add('has', 'selection-photo');
      });
    });
  }
  return { request, observe, cache };
})();
