/* =====================================================================
   Raumplaner – Anmelden und Raumanfrage senden
   ---------------------------------------------------------------------
   Inhalt
     1. anmelden(): Kundenkonto (E-Mail + Passwort, wie /rack), Mitarbeiter über /intern, Registrierung im Portal
     2. anfrage(): Variante wählen, Zusammenfassung je Produktausführung, offene Prüfpunkte, Nachricht;
        Gäste geben Kontakt und Einwilligung an; Mitarbeiter legen Vorgänge als Entwurf an.
        Erfolg: Vorgangsnummern und „So geht es weiter“
   ===================================================================== */
import { requestJson } from '../request.js';
import { anfrageSenden } from './speicher.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ZU = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function oeffnen(html, breit = false) {
  const d = $('dialog'); d.className = 'rp-dialog' + (breit ? ' breit' : ''); d.innerHTML = html; d.returnValue = '';
  d.querySelectorAll('[data-zu]').forEach(b => b.addEventListener('click', () => d.close()));
  if (!d.open) d.showModal();
  return d;
}

/* 1. Anmelden */
export function anmelden({ grund = '' } = {}) {
  return new Promise(res => {
    const d = oeffnen(`<form id="anmForm" novalidate><div class="kopf"><h2>Mit Kundenkonto anmelden</h2><button type="button" data-zu aria-label="Schließen">${ZU}</button></div>
      <div class="koerper"><p class="lead" style="margin:0 0 12px">${esc(grund || 'Im Kundenkonto liegen Ihre Raumplanungen auf jedem Gerät bereit – und Ihr SCHÄFER-Vertrieb kann gemeinsam mit Ihnen daran arbeiten.')}</p>
      <label class="feld"><span>E-Mail-Adresse</span><span class="eingabe"><input class="ohne" id="anmMail" type="email" autocomplete="username" required></span></label>
      <label class="feld" style="margin-top:10px"><span>Passwort</span><span class="eingabe"><input class="ohne" id="anmPw" type="password" autocomplete="current-password" required></span></label>
      <div class="melden fehler" id="anmFehler" hidden></div>
      <p class="klein" style="margin-top:14px">Noch kein Konto? <a href="/portal?registrieren=1" target="_blank" rel="noopener">Kostenlos anlegen</a> · Mitarbeiter: <a href="/intern?weiter=%2Fraum">im Mitarbeiterbereich anmelden</a></p></div>
      <div class="fuss"><button type="button" class="knopf zart" data-zu>Später</button><button class="knopf primaer">Anmelden</button></div></form>`);
    let ok = false;
    d.onclose = () => res(ok);
    $('anmForm').onsubmit = async ev => {
      ev.preventDefault();
      const f = $('anmFehler'); f.hidden = true;
      try {
        await requestJson('/api/auth/kunde', { method: 'POST', body: { email: $('anmMail').value.trim(), passwort: $('anmPw').value } });
        ok = true; d.close();
      } catch (e) { f.hidden = false; f.innerHTML = `<b>${esc(e.message)}</b>${esc(e.hint || '')}`; }
    };
    setTimeout(() => $('anmMail')?.focus(), 30);
  });
}

/* 2. Anfrage */
/**
 * @param {{ P: any, user: any, R: any, ral: Function, ralName: Function, optVerschluss: Array<[string, string]>, bild: () => Promise<string>,
 *   vorSenden: () => Promise<void>, nachSenden: (r: any, variante: any) => void, anmelden: () => Promise<boolean> }} ctx
 */
export function anfrage(ctx) {
  const { P, user, R } = ctx;
  let varId = P.aktiv;
  const staff = user?.kind === 'staff';
  const zeigen = () => {
    const v = P.varianten.find(x => x.id === varId) || P.varianten[0];
    const z = R.zusammenfassung(v.elemente, v.typen), je = z.je.filter(x => x.anzahl);
    const bef = R.pruefen(P.raum, v.elemente, v.typen, { gang: v.gang }).befunde, fehler = bef.filter(b => b.schwere === 'fehler').length;
    const d = oeffnen(`<form id="anfForm" novalidate><div class="kopf"><h2>${staff ? 'Als Vorgänge anlegen' : 'Raumplanung anfragen'}</h2><button type="button" data-zu aria-label="Schließen">${ZU}</button></div>
    <div class="koerper">
      <p class="lead" style="margin:0 0 12px">${staff ? 'Je Produktausführung entsteht ein Vorgang als Entwurf – mit Preisen, Positionen und SAP-Merkmalen wie gewohnt.' : 'Unverbindlich und kostenlos: Ihr SCHÄFER-Vertrieb prüft die Planung und meldet sich innerhalb von zwei Werktagen mit einem Angebot.'}</p>
      ${P.varianten.length > 1 ? `<div class="feldname">Welche Variante?</div><div class="wahl">${P.varianten.map(x => `<button type="button" data-var="${esc(x.id)}" aria-pressed="${x.id === v.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      <table class="anfrage-tab" style="width:100%;border-collapse:collapse;margin-top:12px">${je.map(x => `<tr><td><b>${x.kenn}</b></td><td>${esc(x.name)}<div class="klein" style="margin:0">${esc(ctx.ralName(x.werte.korpus))} / ${esc(ctx.ralName(x.werte.tuer))} · ${esc(ctx.optVerschluss.find(([k]) => k === x.werte.verschluss)?.[1] || '')}</div></td><td class="r">${x.anzahl} ×</td></tr>`).join('')}
        <tr><td></td><td><b>Gesamt</b></td><td class="r"><b>${z.spinde} Produkte · ${z.abteile} Abteile</b></td></tr></table>
      ${!je.length ? '<div class="melden fehler"><b>In dieser Variante stehen noch keine Produkte.</b>Bitte zuerst Produkte aufstellen.</div>' : ''}
      ${fehler ? `<div class="melden"><b>${fehler} Stelle${fehler > 1 ? 'n gehen' : ' geht'} so nicht.</b>Sie können trotzdem anfragen – der Vertrieb klärt das mit Ihnen. Besser vorher in der Übersicht ansehen.</div>` : ''}
      <label class="feld" style="margin-top:14px"><span>Nachricht an SCHÄFER (optional)</span><textarea id="anfText" maxlength="1500" placeholder="z. B. gewünschter Liefertermin, Montage, Aufmaß vor Ort …"></textarea></label>
      ${!user ? `<div class="feldname" style="margin-top:16px"><b>Ihre Kontaktdaten</b><button type="button" class="knopf klein zart" id="anfLogin">Mit Kundenkonto anmelden</button></div>
        <div class="felder"><label class="feld"><span>Name *</span><span class="eingabe"><input class="ohne" id="kName" autocomplete="name" required></span></label><label class="feld"><span>Firma</span><span class="eingabe"><input class="ohne" id="kFirma" autocomplete="organization"></span></label>
        <label class="feld"><span>E-Mail *</span><span class="eingabe"><input class="ohne" id="kMail" type="email" autocomplete="email" required></span></label><label class="feld"><span>Telefon</span><span class="eingabe"><input class="ohne" id="kTel" type="tel" autocomplete="tel"></span></label>
        <label class="feld"><span>PLZ</span><span class="eingabe"><input class="ohne" id="kPlz" autocomplete="postal-code"></span></label><label class="feld"><span>Ort</span><span class="eingabe"><input class="ohne" id="kOrt" autocomplete="address-level2"></span></label></div>
        <label class="einwilligung"><input type="checkbox" id="kOk"> <span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung dieser Anfrage speichert und mich dazu kontaktiert.</span></label>
        <label class="hp" aria-hidden="true">Webseite <input id="kWeb" tabindex="-1" autocomplete="off"></label>` : `<p class="klein">Angemeldet als ${esc(user.name || user.email)}${user.firma ? ` (${esc(user.firma)})` : ''}. ${staff ? '' : 'Die Raumplanung bleibt in Ihrem Konto gespeichert.'}</p>`}
      <div class="melden fehler" id="anfFehler" hidden></div>
    </div>
    <div class="fuss"><button type="button" class="knopf zart" data-zu>Abbrechen</button><button class="knopf primaer" id="anfLos" ${je.length ? '' : 'disabled'}>${staff ? 'Vorgänge anlegen' : 'Anfrage senden'}</button></div></form>`, true);
    d.querySelectorAll('[data-var]').forEach(b => b.onclick = () => { varId = b.dataset.var; zeigen(); });
    $('anfLogin')?.addEventListener('click', async () => { d.close(); if (await ctx.anmelden()) ctx.neuOeffnen(); });
    $('anfForm').onsubmit = async ev => {
      ev.preventDefault();
      const f = $('anfFehler'), los = $('anfLos'); f.hidden = true;
      const kontakt = user ? null : { name: $('kName').value.trim(), unternehmen: $('kFirma').value.trim(), email: $('kMail').value.trim(), telefon: $('kTel').value.trim(), plz: $('kPlz').value.trim(), ort: $('kOrt').value.trim() };
      if (kontakt && (!kontakt.name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(kontakt.email))) { f.hidden = false; f.innerHTML = '<b>Bitte Name und E-Mail-Adresse angeben.</b>Wir brauchen beides, um Ihnen antworten zu können.'; return; }
      if (kontakt && !$('kOk').checked) { f.hidden = false; f.innerHTML = '<b>Bitte der Verarbeitung Ihrer Angaben zustimmen.</b>'; return; }
      los.disabled = true; los.textContent = 'Wird gesendet …';
      try {
        await ctx.vorSenden();
        const r = await anfrageSenden({ projektId: P.konto?.id, name: P.name, daten: { raum: P.raum, varianten: P.varianten, aktiv: P.aktiv }, variante: v.id,
          kommentar: $('anfText').value.trim(), kontakt, einwilligung: kontakt ? true : undefined, website: $('kWeb')?.value || '', bild: await ctx.bild().catch(() => null) });
        ctx.nachSenden(r, v);
        erfolg(r, v, z, staff, user);
      } catch (e) { f.hidden = false; f.innerHTML = `<b>${esc(e.message)}</b>${esc(e.hint || '')}`; los.disabled = false; los.textContent = staff ? 'Vorgänge anlegen' : 'Anfrage senden'; }
    };
  };
  ctx.neuOeffnen = () => anfrage({ ...ctx, user: ctx.aktuellerNutzer() });
  zeigen();
}
function erfolg(r, v, z, staff, user) {
  oeffnen(`<div class="kopf"><h2></h2><button type="button" data-zu aria-label="Schließen">${ZU}</button></div><div class="koerper"><div class="erfolg">
    <span class="haken"><svg class="i" viewBox="0 0 24 24" style="width:28px;height:28px"><path d="m5 12 5 5 9-10"/></svg></span>
    <h3>${staff ? 'Vorgänge angelegt' : 'Vielen Dank – Ihre Anfrage ist eingegangen'}</h3>
    <p class="lead" style="margin:0">${esc(v.name)}: ${z.spinde} Produkte, ${z.abteile} Abteile · ${r.vorgaenge.length > 1 ? 'Vorgänge' : 'Vorgang'} <b>${r.vorgaenge.map(esc).join(', ')}</b></p>
    ${staff ? '<p class="klein">Die Vorgänge liegen als Entwurf im Mitarbeiterbereich unter „Konfigurationen“.</p>' : `<ol><li>Wir prüfen Aufstellung und Maße.</li><li>Ihr Vertrieb meldet sich innerhalb von zwei Werktagen.</li><li>Sie erhalten ein verbindliches Angebot – auf Wunsch mit Aufmaß und Montage.</li></ol>
    <p class="klein">Eine Bestätigung mit den Unterlagen ist per E-Mail unterwegs.${user ? ' Ihre Anfragen sehen Sie auch im Kundenportal.' : ''}</p>`}
  </div></div><div class="fuss">${staff ? '<a class="knopf" href="/intern/konfigurationen">Zu den Konfigurationen</a>' : user ? '<a class="knopf" href="/portal">Zum Kundenportal</a>' : ''}<button type="button" class="knopf primaer" data-zu>Weiter planen</button></div>`);
}
