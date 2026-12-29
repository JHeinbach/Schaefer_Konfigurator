/* =====================================================================
   Kleines Bild eines Schranks: Rahmen in seiner Farbe, darin die Geräte je Höheneinheit nach Art eingefärbt
   ---------------------------------------------------------------------
   <${MiniRack} projekt=${p} schrank=${s} />       wie der Schrank bestückt ist
   <${MiniRack} vorlage="server" />                so, wie die Vorlage ihn anlegt
   ===================================================================== */
import { html, useMemo } from './ui.js';
import { TECHNIK } from '../../werkzeug/bau/technik.js';
import { schrankDaten } from '../kern/bruecke.js';
import { neuesProjekt } from '../kern/modell.js';
import { schrankAusVorlage } from '../kern/vorlagen.js';

const TON = [[/GPU|KI/, '#7FB24A'], [/Speicher/, '#8C7BC4'], [/USV|Batterie|Strom|Netzteil/, '#E2A23A'], [/Netz|Switch|Patch|Firewall|Router/, '#3FA7D6'], [/Kühl/, '#58B7C9'], [/Server/, '#8996A3']];
const tonVon = t => (t ? TON.find(([m]) => m.test(`${t.gruppe} ${t.name}`))?.[1] || '#77818A' : '#4B5258');
const [B, H, RAND, KOPF] = [26, 50, 3, 3.5];
const leeresProjekt = neuesProjekt();

export function MiniRack({ projekt = leeresProjekt, schrank, vorlage }) {
  const bild = useMemo(() => {
    const s = schrank || schrankAusVorlage(vorlage);
    const d = schrankDaten(projekt, s);
    const felder = d.eintrag.felder(d.v);
    const gesamt = felder.reduce((a, n) => a + n, 0);
    if (!gesamt) return null;
    const je = (H - 2 * KOPF) / gesamt;
    return { hell: String(d.v.farbe) === '7035', l: d.b.plaetze.filter(q => q.einbau).map(q => ({ y: H - KOPF - (q.he - 1 + q.hoehe) * je, h: q.hoehe * je, ton: tonVon(TECHNIK[q.id]) })) };
  }, [projekt.geraete, schrank, vorlage]);
  if (!bild) return html`<svg class="plan-sinnbild" viewBox="0 0 ${B} ${H}" aria-hidden="true"><rect width=${B} height=${H} rx="2" fill="#2B2E31" /></svg>`;
  return html`<svg class="plan-sinnbild" viewBox="0 0 ${B} ${H}" aria-hidden="true"><rect x=".25" y=".25" width=${B - 0.5} height=${H - 0.5} rx="1.800" fill=${bild.hell ? '#CDD1CF' : '#2B2E31'} stroke="rgb(0 0 0 / .25)" stroke-width=".5" /><rect x=${RAND} y=${KOPF} width=${B - 2 * RAND} height=${H - 2 * KOPF} fill="#15181A" />
    ${bild.l.map(q => html`<rect x=${RAND + 0.8} y=${(q.y + 0.18).toFixed(2)} width=${B - 2 * RAND - 1.6} height=${Math.max(0.4, q.h - 0.36).toFixed(2)} fill=${q.ton} />`)}</svg>`;
}
