/* =====================================================================
   BEWEGUNG – Auftakt, Scroll-Einblendungen, weiche Textwechsel (Apple-Prinzip)
   Alles läuft über CSS-Übergänge bzw. die Web Animations API auf der GPU;
   bei „Bewegung reduzieren“ im Betriebssystem bleibt die Oberfläche ruhig.
   ---------------------------------------------------------------------
   Inhalt (Modul Motion)
     1. Auftakt einmalig ausblenden (Klasse „intro“)
     2. reveal(): Ausstattungskarten beim Hineinscrollen gestaffelt einblenden
     3. softText(): Modellname weich wechseln
   ===================================================================== */
const Motion = (() => {
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  // Auftakt nur einmal: danach werden neu gezeichnete Elemente (z. B. Bildleiste) nicht erneut eingeblendet
  setTimeout(() => document.documentElement.classList.remove('intro'), reduce ? 0 : 2600);
  // Ausstattungskarten: beim Hineinscrollen einblenden; was gleichzeitig erscheint, kommt gestaffelt
  const io = reduce || !window.IntersectionObserver ? null : new IntersectionObserver(es => {
    let i = 0;
    for (const e of es) if (e.isIntersecting) { e.target.style.setProperty('--d', `${i++ * 80}ms`); e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -6% 0px' });
  function reveal() { if (io) document.querySelectorAll('#pbody > .cat:not(.rv)').forEach(el => { el.classList.add('rv'); io.observe(el); }); }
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
