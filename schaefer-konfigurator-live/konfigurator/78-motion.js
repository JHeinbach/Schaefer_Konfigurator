/* =====================================================================
   BEWEGUNG – gestaffelter Auftakt und unterbrechbare Preisanzeige
   Inhalt
     1. Auftakt erst mit dem geladenen Produkt; Inhalte darunter sofort sichtbar
     2. Kurze Einblendung des fertig aufgebauten 3D-Bildes
     3. Preiszähler mit stabilem Platz und einer einzigen zugänglichen Endpreis-Ansage
     4. Titelwechsel und Rücksicht auf reduzierte Bewegung
   ===================================================================== */
const Motion = (() => {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => preference.matches || document.hidden;
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  let entered = false, requested = false, stageReady = false, introDone = false, finishTimer, pendingPrice, introUntil = 0;
  const introRoot = document.documentElement;
  function finishIntro() {
    clearTimeout(finishTimer); introDone = true;
    introRoot.classList.remove('intro', 'intro-content', 'intro-waiting');
    App.entering = false;
    if (App.motionUntil === introUntil) App.motionUntil = 0;
    document.querySelectorAll('.cat.rv:not(.in)').forEach(el => el.classList.add('in'));
  }
  function reveal() {
    if (!entered || reduced() || introDone) return;
    let i = 0;
    for (const el of document.querySelectorAll('#pbody > .cat:not(.rv)')) {
      if (el.getBoundingClientRect().top > innerHeight * 1.05) continue;
      el.classList.add('rv'); el.style.setProperty('--d', `${Math.min(i++, 3) * 60}ms`);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
      setTimeout(() => el.classList.add('in'), 120);
    }
  }
  function startContent() {
    if (!requested || entered || !stageReady) return;
    entered = true; introDone = false;
    introRoot.classList.remove('intro-waiting');
    if (reduced()) { finishIntro(); if (pendingPrice !== undefined) counter?.set(pendingPrice); return; }
    App.entering = true; introUntil = performance.now() + 1450; App.motionUntil = Math.max(App.motionUntil || 0, introUntil);
    introRoot.classList.add('intro', 'intro-content'); reveal();
    if (pendingPrice !== undefined) counter?.set(pendingPrice);
    finishTimer = setTimeout(finishIntro, 1450);
  }
  function enter(view) {
    if (view !== 'config') { requested = false; finishIntro(); return; }
    if (entered) return;
    requested = true; App.entering = true; startContent();
  }
  // Vorbereitung und das erste echte Bild dürfen den sichtbaren Auftakt nicht unterbrechen.
  window.addEventListener('stage-ready', () => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      stageReady = true; startContent();
      const canvas = document.querySelector('#stage canvas');
      if (canvas && !reduced()) canvas.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 550, easing: EASE });
    }));
  }, { once: true });
  const price = document.querySelector('#priceV');
  let counter;
  if (price) {
    const digits = document.createElement('span'), width = document.createElement('span'), final = document.createElement('span');
    digits.className = 'price-digits'; width.className = 'price-width'; final.className = 'price-announcement';
    digits.setAttribute('aria-hidden', 'true'); width.setAttribute('aria-hidden', 'true');
    final.setAttribute('role', 'status'); final.setAttribute('aria-live', 'polite'); final.setAttribute('aria-atomic', 'true');
    digits.textContent = '–'; price.replaceChildren(digits, width, final);
    const text = cents => cents === null ? 'Auf Anfrage' : fmtPrice(cents / 100);
    counter = createPriceCounter({
      reduced,
      render: cents => { digits.textContent = text(cents); },
      announce: (cents, previous) => {
        const next = text(cents), before = previous === null ? '' : text(previous);
        width.textContent = before.length > next.length ? before : next;
        final.textContent = next;
      },
    });
  }
  function priceTo(value) {
    pendingPrice = value == null || !Number.isFinite(value) ? null : Math.round(value * 100);
    if (entered) counter?.set(pendingPrice);
    else if (price) {
      const final = pendingPrice === null ? 'Auf Anfrage' : fmtPrice(pendingPrice / 100);
      price.querySelector('.price-width').textContent = final;
      price.querySelector('.price-announcement').textContent = final;
    }
  }
  function softText(el) {
    let prev = el.textContent, animation = null;
    new MutationObserver(() => {
      const text = el.textContent; if (text === prev) return;
      const hadTitle = !!prev.trim(); prev = text; animation?.cancel();
      if (entered && introDone && hadTitle && !reduced()) animation = el.animate([{ opacity: .5, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
    }).observe(el, { childList: true, subtree: true, characterData: true });
  }
  const title = document.querySelector('#cfgTitle'); if (title) softText(title);
  for (const event of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(event, () => { if (entered && !introDone) finishIntro(); }, { capture: true, passive: true });
  preference.addEventListener('change', () => { if (preference.matches) { finishIntro(); counter?.finish(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { finishIntro(); counter?.finish(); } });
  return { enter, reveal, price: priceTo, get reduce() { return preference.matches; } };
})();
