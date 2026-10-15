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
  return { reveal, reduce };
})();
