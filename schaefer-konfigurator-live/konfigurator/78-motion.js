/* =====================================================================
   BEWEGUNG – Auftakt, Scroll-Einblendungen, weiche Textwechsel (Apple-Prinzip)
   Alles läuft über CSS-Übergänge bzw. die Web Animations API auf der GPU;
   bei „Bewegung reduzieren“ im Betriebssystem bleibt die Oberfläche ruhig.
   ---------------------------------------------------------------------
   Inhalt
     1. Auftakt-Animation
     2. Einblendung des ersten Bildschirms (Inhalte darunter sofort sichtbar)
     3. Weiche Textwechsel (Preise, Titel)
     4. Rücksicht auf „Bewegung reduzieren“
     5. Glas: Lichtkante und Glanz folgen dem Zeiger, Vorlagenkarten kippen mit der Maus
     6. Maß-Chips: die Graphit-Linse gleitet zum gewählten Wert
   ===================================================================== */
const Motion = (() => {
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  // Auftakt nur einmal: danach werden neu gezeichnete Elemente (z. B. Bildleiste) nicht erneut eingeblendet
  setTimeout(() => document.documentElement.classList.remove('intro'), reduce ? 0 : 2600);
  // Ausstattungskarten: nur was beim Laden im ersten Bildschirm liegt, blendet einmal weich ein. Alles darunter ist
  // sofort sichtbar – Inhalte warten nie auf ein Scroll-Ereignis (keine leeren Flächen bei schnellem Scrollen oder Sprüngen).
  let introDone = false;
  setTimeout(() => { introDone = true; }, reduce ? 0 : 2600);
  function reveal() {
    if (reduce || introDone) return;
    let i = 0;
    for (const el of document.querySelectorAll('#pbody > .cat:not(.rv)')) {
      if (el.getBoundingClientRect().top > innerHeight * 1.05) continue;
      el.classList.add('rv'); el.style.setProperty('--d', `${Math.min(i++, 3) * 60}ms`);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
      setTimeout(() => el.classList.add('in'), 120);   // Sicherheitsnetz, falls Bilder pausieren (Hintergrund-Tab)
    }
  }
  // Modellname: bei Änderung weich aus der Unschärfe einblenden statt hart umspringen
  function softText(el) {
    let prev = el.textContent;
    new MutationObserver(() => {
      const t = el.textContent; if (t === prev) return; prev = t;
      if (!reduce) el.animate([{ opacity: 0, transform: 'translateY(10px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 700, easing: EASE });
    }).observe(el, { childList: true, subtree: true, characterData: true });
  }
  ['#cfgTitle'].forEach(q => { const el = document.querySelector(q); if (el) softText(el); });

  /* 5. Glas: Zeigerposition als CSS-Variablen (--mx/--my) für Lichtkante und Glanz; Vorlagenkarten (.dk, .rc) kippen
        leicht in Richtung des Zeigers (--rx/--ry) und fangen dort Licht (--gx/--gy). Höchstens einmal je Bild gerechnet. */
  const GLASS = '.cat, .recs, .sum-tile, .sum-glass';
  let pend = null, raf = 0, tilted = null;
  const untilt = c => { for (const k of ['--rx', '--ry']) c.style.removeProperty(k); };
  function track() {
    raf = 0; const e = pend; pend = null; if (!e) return;
    const t = e.target instanceof Element ? e.target : null;
    const g = t && t.closest(GLASS);
    if (g) { const r = g.getBoundingClientRect(); g.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`); g.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`); }
    const card = t && t.closest('.dk, .rc');
    if (card !== tilted) { if (tilted) untilt(tilted); tilted = card; }
    if (!card) return;
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`); card.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    if (!reduce) { card.style.setProperty('--ry', `${((x - 0.5) * 16).toFixed(2)}deg`); card.style.setProperty('--rx', `${((0.5 - y) * 12).toFixed(2)}deg`); }
  }
  document.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; pend = e; if (!raf) raf = requestAnimationFrame(track); }, { passive: true });
  document.addEventListener('pointerleave', () => { if (tilted) { untilt(tilted); tilted = null; } });

  /* 6. Maß-Chips: eine gemeinsame Graphit-Linse (.chs-th) liegt unter dem gewählten Chip und gleitet bei jeder neuen
        Auswahl federnd dorthin. Der letzte Stand je Linse liegt in einer WeakMap (das Markup wird beim Abgleich neu
        geschrieben, das Element selbst bleibt erhalten) – so gleitet sie vom alten zum neuen Wert statt zu springen. */
  const thumbs = new WeakMap();
  const put = (th, pos, cls) => { th.className = cls; th.style.transform = `translate(${pos[0]}px, ${pos[1]}px)`; th.style.width = `${pos[2]}px`; th.style.height = `${pos[3]}px`; };
  function glide(root = document) {
    const list = [...root.querySelectorAll('.chs')].map(box => [box, box.querySelector(':scope > .chs-th')]).filter(([, th]) => th);
    // erst den alten Stand zurückschreiben (der Abgleich hat Stil und Klasse entfernt), dann messen – sonst übernimmt
    // der Browser beim Messen den leeren Zwischenstand und die Linse startet in der Ecke
    for (const [, th] of list) { const prev = thumbs.get(th); if (prev) put(th, prev, 'chs-th on'); }
    for (const [box, th] of list) {
      const on = box.querySelector(':scope > .chp.on');
      if (!on || !box.offsetParent) { th.className = 'chs-th'; thumbs.delete(th); continue; }
      const pos = [on.offsetLeft, on.offsetTop, on.offsetWidth, on.offsetHeight], seen = thumbs.has(th);
      put(th, pos, 'chs-th on' + (seen && !reduce ? ' glide' : ''));
      thumbs.set(th, pos);
    }
  }
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => glide()); });
  return { reveal, reduce, glide };
})();
