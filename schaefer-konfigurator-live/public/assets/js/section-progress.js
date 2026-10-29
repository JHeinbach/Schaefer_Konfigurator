/* =====================================================================
   FORTSCHRITTSLINIE – „Abschnitt 03 / 09 · Türen & Dach“ über einer Linie aus Segmenten
   Gemeinsamer Baustein der Designsprache „Werkstattlicht“ in beiden Konfiguratoren
   (konfigurator/73-ui-shell.js, rack/src/73-ui-shell.js). Ein Segment je Abschnitt: erledigte und der
   aktuelle sind blau, Hinweise und Fehler farbig; ein Klick springt zum Abschnitt. Haftet unter der
   Konfigurationsleiste und bekommt dort eine Fläche (Klasse „stuck“). Gestaltung: „.sprog“ in 00-head.html.
   Inhalt: createSectionProgress({ mount, sections, current, flags, go, top }) → { el, update }
   ===================================================================== */
const two = n => String(n).padStart(2, '0');

/**
 * @param {object} o
 * @param {(el: HTMLElement) => void} o.mount     setzt die Leiste in die Seite
 * @param {() => {id: string, title: string}[]} o.sections   Abschnitte in Reihenfolge
 * @param {() => string|null} o.current           id des Abschnitts im Blick
 * @param {() => Record<string, string>} [o.flags]  je Abschnitt 'err' oder 'warn'
 * @param {(id: string) => void} o.go             Abschnitt ansteuern
 * @param {() => number} [o.top]                  Haftkante in px (Unterkante der Konfigurationsleiste)
 */
export function createSectionProgress({ mount, sections, current, flags = () => ({}), go, top = () => 0 }) {
  const el = document.createElement('nav');
  el.className = 'sprog';
  el.setAttribute('aria-label', 'Fortschritt der Konfiguration');
  el.innerHTML = '<div class="sprog-h"><span class="sprog-n num"></span><span class="sprog-t"></span></div><div class="sprog-segs"></div>';
  mount(el);
  const n = el.querySelector('.sprog-n'), t = el.querySelector('.sprog-t'), segs = el.querySelector('.sprog-segs');
  let key = '';

  function update() {
    const list = sections(); if (!list.length) { el.hidden = true; return; }
    el.hidden = false;
    const k = list.map(s => s.id + ':' + s.title).join('|');
    if (k !== key) {
      key = k; segs.textContent = '';
      list.forEach((s, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'sprog-seg'; b.dataset.sprog = s.id;
        b.title = `${two(i + 1)} ${s.title}`; b.setAttribute('aria-label', `Abschnitt ${i + 1}: ${s.title}`);
        b.appendChild(document.createElement('i'));
        segs.appendChild(b);
      });
    }
    const cur = current(), f = flags() || {};
    const i = Math.max(0, list.findIndex(s => s.id === cur));
    n.textContent = `${two(i + 1)} / ${two(list.length)}`;
    t.textContent = list[i].title;
    [...segs.children].forEach((b, j) => {
      b.classList.toggle('past', j < i); b.classList.toggle('on', j === i);
      b.classList.toggle('err', f[list[j].id] === 'err'); b.classList.toggle('warn', f[list[j].id] === 'warn');
      if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    stuck();
  }
  // Fläche nur, solange die Leiste haftet – davor liegt sie ruhig unter dem Titel
  function stuck() { if (!el.hidden && el.offsetParent) el.classList.toggle('stuck', el.getBoundingClientRect().top <= top() + .5); }
  let raf = 0;
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; stuck(); }); }, { passive: true });
  segs.addEventListener('click', e => { const b = e.target instanceof Element && e.target.closest('[data-sprog]'); if (b) go(b.dataset.sprog); });
  return { el, update };
}
