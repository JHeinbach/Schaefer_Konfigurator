/* =====================================================================
   Vortragsfenster: zweites Fenster für die Person, die vorträgt
   ---------------------------------------------------------------------
   vortragsfenster({ szenen, steuern: { weiter, zurueck, zeigen, schwarz }, taste }) → { stand({ szene, schwarz, selbst }), offen(), zu() } oder null, wenn der Browser es sperrt
   Zeigt Notizen, die nächste Szene, die Uhr und die Dauer. Es läuft im selben Programm: nichts geht ins Netz.
   ===================================================================== */
import { html, Knopf, render, useEffect, useState } from '../ui.js';
import { melden } from '../zustand.js';

const zwei = n => String(n).padStart(2, '0');

function Uhr({ beginn, fenster }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = fenster.setInterval(() => tick(n => n + 1), 500);
    return () => fenster.clearInterval(t);
  }, []);
  const s = Math.floor((Date.now() - beginn.wert) / 1000);
  const jetzt = new Date();
  return html`<div class="pz-uhr"><div><b class="zahl">${zwei(Math.floor(s / 60))}:${zwei(s % 60)}</b><span>Dauer</span></div><div><b class="zahl">${zwei(jetzt.getHours())}:${zwei(jetzt.getMinutes())}</b><span>Uhrzeit</span></div>
    <${Knopf} klein onKlick=${() => { beginn.wert = Date.now(); tick(n => n + 1); }}>Dauer auf null</${Knopf}></div>`;
}

function Pult({ szenen, stand, steuern, beginn, fenster }) {
  const i = Math.max(0, stand.szene);
  const s = szenen[i];
  const danach = szenen[i + 1];
  return html`<main class="pz-pult">
    <header><span>Szene ${i + 1} von ${szenen.length}</span><${Uhr} beginn=${beginn} fenster=${fenster} /></header>
    <section class="pz-pult-jetzt"><h1>${s.titel || s.name}</h1>${s.text && html`<p>${s.text}</p>`}
      <div class="pz-notiz">${s.notiz ? s.notiz.split('\n').map((z, k) => html`<p key=${k}>${z}</p>`) : html`<p class="leise">Keine Notiz zu dieser Szene.</p>`}</div></section>
    <aside><h2>Danach</h2>${danach ? html`<b>${danach.titel || danach.name}</b>${danach.notiz && html`<p>${danach.notiz}</p>`}` : html`<b>Ende</b>`}</aside>
    <footer><${Knopf} symbol="pfeillinks" aus=${i === 0} onKlick=${steuern.zurueck}>Zurück</${Knopf}><${Knopf} art="haupt" symbolNach="pfeilrechts" onKlick=${steuern.weiter}>Weiter</${Knopf}><span style="flex:1" /><${Knopf} an=${stand.schwarz} onKlick=${steuern.schwarz}>Bild schwarz</${Knopf}></footer>
  </main>`;
}

export function vortragsfenster({ szenen, steuern, taste }) {
  const w = window.open('', 'schaefer-vortrag', 'popup,width=960,height=680');
  if (!w) {
    melden('Der Browser hat das Vortragsfenster gesperrt. Bitte Pop-ups für diese Seite erlauben.', { art: 'warnung' });
    return null;
  }
  // Als ganze Seite schreiben: nur so lädt der Browser im leeren Fenster die Stile und rechnet nicht im Altmodus
  const d = w.document;
  const stile = [...document.querySelectorAll('link[rel="stylesheet"]')].map(l => `<link rel="stylesheet" href="${encodeURI(l.href)}">`).join('');
  d.open();
  d.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Vortrag</title>${stile}</head><body><div id="app"></div></body></html>`);
  d.close();
  d.documentElement.dataset.thema = document.documentElement.dataset.thema || 'hell';
  const el = d.getElementById('app');
  const beginn = { wert: Date.now() };
  let letzter = { szene: 0, schwarz: false, selbst: false };
  const zeichnen = () => render(html`<${Pult} szenen=${szenen} stand=${letzter} steuern=${steuern} beginn=${beginn} fenster=${w} />`, el);
  w.addEventListener('keydown', taste, true);
  const zu = () => {
    if (w.closed) return;
    render(null, el);
    w.close();
  };
  addEventListener('pagehide', zu, { once: true });
  zeichnen();
  return {
    stand(s) {
      if (w.closed) return;
      letzter = s;
      zeichnen();
    },
    offen: () => !w.closed,
    zu,
  };
}
