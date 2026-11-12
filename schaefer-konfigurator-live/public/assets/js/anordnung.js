/* =====================================================================
   Anordnung anwenden – Abschnitte, Gruppen und Optionen so zeigen, wie das Produkt es festlegt
   ---------------------------------------------------------------------
   Beide Konfiguratoren erzeugen ihre Auswahl mit denselben Bausteinen (Gruppe = details.grp[data-grp],
   Option = Kachel/Zeile/Chip/Farbfeld mit [data-set]). Diese Datei legt die Anordnung des Produkts
   (shared/anordnung.js) über das fertige Markup eines Abschnitts: Reihenfolge, Bezeichnungen,
   Ausblenden, Bilder, eigene Hinweise. Ohne Anordnung bleibt das Markup unverändert.

   Inhalt
     1. createAnordnung({ lesen, bearbeiten, mehrHtml }): abschnitte(), titel(), abschnittAus(), anwenden(), info()
     2. Umbau eines Abschnitts: Gruppen (Hauptbereich / „Weitere Optionen“), Optionen, Hinweise
     3. Bearbeiten-Modus: Ausgeblendetes bleibt sichtbar (gekennzeichnet), Schlüssel stehen am Element
   Texte werden nur als Text gesetzt (nie als HTML), Bilder nur von eigenen Adressen.
   ===================================================================== */
import { planAbschnitte, planGruppen, planOptionen, optionSchluessel, bildErlaubt } from '/shared/anordnung.js';

export const OPTION = '.tl[data-set], .rw[data-set], .chp[data-set], .swatch[data-set]';
const KAESTEN = '.tiles, .rws, .chs, .swatches';
const istGruppe = el => el.nodeType === 1 && el.matches('details.grp[data-grp]') && !el.classList.contains('grp-more');

/** Erster eigener Textknoten (Gruppentitel und Chips tragen daneben Zähler bzw. Einheit) */
function setzeText(el, wert) {
  const t = [...el.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim());
  if (t) t.nodeValue = wert; else el.prepend(document.createTextNode(wert));
}
/** Bezeichnung einer Option: je Baustein an anderer Stelle */
export function titelElement(opt) { return opt.querySelector('.tl-t, .rw-t') || (opt.classList.contains('swatch') ? opt.querySelector('span') : opt); }

export function createAnordnung({ lesen, bearbeiten = () => false, mehrHtml = () => '' }) {
  const infos = new Map();   // Abschnitt → (data-info → { t, d }) für das Info-Blatt

  /** @param {{ id: string }[]} liste */
  function abschnitte(liste) {
    const a = lesen(), by = new Map(liste.map(x => [x.id, x]));
    return planAbschnitte(a, liste.map(x => x.id), bearbeiten()).map(p => by.get(p.id));
  }
  const titel = (sec, standard) => lesen()?.abschnitte?.[sec]?.titel || standard;
  const abschnittAus = sec => !!lesen()?.abschnitte?.[sec]?.aus;
  /** Eigene Bezeichnung und Beschreibung für das Info-Blatt einer Option ("roof:entry") */
  const info = spec => { for (const m of infos.values()) if (m.has(spec)) return m.get(spec); return null; };

  /* ---------- 2. Umbau eines Abschnitts ---------- */
  /** @param {string} sec @param {string} html @returns {string} */
  function anwenden(sec, html) {
    const A = lesen()?.abschnitte?.[sec], edit = bearbeiten();
    infos.delete(sec);
    if (!html || (!A && !edit)) return html;
    const tpl = document.createElement('template'); tpl.innerHTML = html;
    try { umbauen(tpl.content, sec, A || {}, edit); } catch (e) { console.warn('Anordnung', sec, e); return html; }
    return tpl.innerHTML;
  }

  function umbauen(root, sec, A, edit) {
    let mehrBox = [...root.children].find(el => el.matches('details.grp-more')) || null;
    const mehrInnen = () => mehrBox && (mehrBox.querySelector(':scope > .gb') || mehrBox);
    const els = new Map(), grund = [];
    for (const el of [...root.children].filter(istGruppe)) { els.set(el.dataset.grp, el); grund.push({ key: el.dataset.grp, mehr: false }); }
    if (mehrBox) for (const el of [...mehrInnen().children].filter(istGruppe)) if (!els.has(el.dataset.grp)) { els.set(el.dataset.grp, el); grund.push({ key: el.dataset.grp, mehr: true }); }
    const plan = planGruppen(A, grund, edit);

    // Platz des Hauptbereichs merken: dort, wo bisher die erste Gruppe stand (Serienhinweise davor bleiben oben)
    const marke = document.createComment('');
    const erste = [...root.children].find(istGruppe);
    if (erste) erste.before(marke); else if (mehrBox) mehrBox.before(marke); else root.append(marke);
    for (const el of els.values()) el.remove();

    const baue = p => {
      if (p.baustein) return baustein(p, edit);
      const el = els.get(p.key), G = A.gruppen?.[p.key];
      if (p.titel) setzeText(el.querySelector(':scope > summary .gt'), p.titel);
      if (p.hinweis) { const h = document.createElement('p'); h.className = 'hint'; h.textContent = p.hinweis; (el.querySelector(':scope > .gb') || el).append(h); }
      if (edit) { el.dataset.ebGrund = p.grundMehr ? 'mehr' : 'haupt'; if (p.aus) el.classList.add('eb-aus'); }
      optionen(el, sec, G, edit);
      return el;
    };
    for (const p of plan.haupt) marke.before(baue(p));
    marke.remove();
    if (plan.mehr.length && !mehrBox) { const t = document.createElement('template'); t.innerHTML = mehrHtml(sec); mehrBox = t.content.firstElementChild; if (mehrBox) root.append(mehrBox); }
    if (mehrBox) {
      for (const p of plan.mehr) mehrInnen().append(baue(p));
      const zahl = mehrBox.querySelector(':scope > summary .gv');
      if (!mehrInnen().children.length) mehrBox.remove();
      else if (zahl && /^\d+$/.test(zahl.textContent.trim())) zahl.textContent = String([...mehrInnen().children].filter(istGruppe).length);
    }
    if (edit) { const b = document.createElement('button'); b.type = 'button'; b.className = 'eb-neu'; b.dataset.ebNeu = sec; b.textContent = 'Hinweis hinzufügen'; root.append(b); }
  }

  function baustein(p, edit) {
    const el = document.createElement('div'); el.className = 'eb-baustein callout info';
    if (edit) el.dataset.ebBaustein = p.baustein.id;
    const box = document.createElement('div');
    if (p.baustein.titel) { const b = document.createElement('b'); b.textContent = p.baustein.titel; box.append(b); }
    const t = document.createElement('span'); t.textContent = p.baustein.text || (edit ? 'Hinweistext eingeben …' : ''); box.append(t);
    el.append(box);
    return el;
  }

  function optionen(gruppe, sec, G, edit) {
    for (const kasten of gruppe.querySelectorAll(KAESTEN)) {
      if (kasten.closest('details.grp') !== gruppe) continue;
      const liste = [...kasten.children].filter(el => el.matches(OPTION));
      if (!liste.length) continue;
      let keys;
      try { keys = optionSchluessel(liste.map(el => ({ patch: JSON.parse(el.dataset.set), schalter: el.getAttribute('role') === 'checkbox' }))); } catch { continue; }
      const by = new Map(liste.map((el, i) => [keys[i], el]));
      const plan = planOptionen(G, liste.map((el, i) => ({ key: keys[i], gewaehlt: el.getAttribute('aria-checked') === 'true' })), edit);
      for (const el of liste) el.remove();
      for (const p of plan) {
        const el = by.get(p.key);
        if (p.titel) { setzeText(titelElement(el), p.titel); el.dataset.label = p.titel; if (el.title && el.classList.contains('swatch')) el.title = p.titel; }
        if (p.bild && bildErlaubt(p.bild)) bild(el, p.bild);
        const ib = el.querySelector('.ib[data-info]');
        if (ib && (p.titel || p.text)) { if (!infos.has(sec)) infos.set(sec, new Map()); infos.get(sec).set(ib.dataset.info, { t: p.titel, d: p.text }); }
        if (edit) { el.dataset.ebOpt = p.key; if (p.aus) el.classList.add('eb-aus'); }
        kasten.append(el);
      }
    }
  }
  function bild(el, url) {
    const box = el.querySelector('.tl-img, .rw-img'); if (!box) return;
    box.classList.remove('none', 'cut'); box.removeAttribute('data-pv');
    const img = document.createElement('img'); img.src = url; img.alt = ''; img.loading = 'lazy';
    box.replaceChildren(img);
  }

  return { abschnitte, titel, abschnittAus, anwenden, info };
}
