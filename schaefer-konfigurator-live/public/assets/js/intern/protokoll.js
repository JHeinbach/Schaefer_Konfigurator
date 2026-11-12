/* =====================================================================
   Mitarbeiterbereich – Protokoll (nur Verwaltung)
   ---------------------------------------------------------------------
   Inhalt
     1. Liste der letzten 500 sicherheits- und geschäftsrelevanten Aktionen
        (Anmeldungen, Fehlversuche, Freischaltungen, Freigaben, Veröffentlichungen …)
     2. Suche nach Person, Aktion, Gerät oder Adresse
   ===================================================================== */
import { pageHead, helpBox, fail, esc, icon, api, $, emptyState } from './app.js';
import { fmtDateTime } from '../ui.js';
/** Zusatzangaben lesbar statt als JSON: „Schlüssel: Wert“, Gerät/Zugang stehen in eigener Spalte */
const details = d => (d && typeof d === 'object' ? Object.entries(d).filter(([k, v]) => !['geraet', 'zugang'].includes(k) && v !== null && v !== '' && typeof v !== 'object').map(([k, v]) => `${k}: ${v === true ? 'ja' : v === false ? 'nein' : v}`).join(' · ').slice(0, 160) : '');

const NAMES = { 'sitzung-gestartet': 'Geräteanmeldung', 'anmeldung': 'Anmeldung', 'anmeldung-fehlgeschlagen': 'Anmeldung fehlgeschlagen', 'zugang-fehlversuch': 'Entwicklerpasswort falsch', 'zugang-erteilt': 'Entwicklerzugang erteilt', 'mitarbeiter-registriert': 'Mitarbeiterkonto beantragt', 'erster-admin': 'Erstes Verwaltungskonto', 'mitarbeiter-geaendert': 'Teammitglied geändert', 'kunde-angelegt': 'Kunde angelegt', 'kunde-geaendert': 'Kunde geändert', 'kunde-eingeladen': 'Kunde eingeladen', 'kunde-registriert': 'Kunde selbst registriert', 'konfiguration-geteilt': 'Konfiguration geteilt', 'produkt-veroeffentlicht': 'Produkt veröffentlicht', 'medium-hochgeladen': 'Datei hochgeladen', 'passwort-geaendert': 'Passwort geändert', 'zugangscode-erstellt': 'Zugangscode erstellt', 'zugangscode-eingeloest': 'Zugangscode eingelöst', 'zugangscode-fehlversuch': 'Zugangscode abgelehnt', 'zugangscode-widerrufen': 'Zugangscode widerrufen', 'zugangscode-geloescht': 'Zugangscode gelöscht', 'wiederhergestellt': 'Aus dem Papierkorb wiederhergestellt', 'zwei-faktor-eingerichtet': 'Zwei-Faktor eingerichtet', 'zwei-faktor-fehlversuch': 'Zwei-Faktor: falscher Code', 'zwei-faktor-zurueckgesetzt': 'Zwei-Faktor zurückgesetzt', 'zwei-faktor-abgeschaltet': 'Zwei-Faktor abgeschaltet', 'wiederherstellungscodes-neu': 'Neue Wiederherstellungscodes', 'anmeldung-passwort-ok': 'Passwort richtig, zweiter Schritt offen', 'mitarbeiter-passwortlink': 'Passwort-Code erstellt', 'kunde-passwortlink': 'Kunden-Passwort-Code erstellt', 'code-fehlversuch': 'Code aus E-Mail falsch', 'kunde-uebernommen': 'Kunde übernommen', 'zugang-gesperrt': 'Entwicklerzugang gesperrt (Obergrenze)', 'einladung-angenommen': 'Einladung angenommen', 'passwort-neu-gesetzt': 'Passwort neu gesetzt', 'kunde-geloescht': 'Kunde gelöscht', 'mitarbeiter-geloescht': 'Teammitglied gelöscht', 'kunde-gesperrt': 'Kundenkonto gesperrt', 'kunde-entsperrt': 'Kundenkonto entsperrt', 'pim-import': 'ANTEROS-Daten eingespielt', 'pim-bilder-kopiert': 'Bilder aus ANTEROS übernommen', 'pim-bild': 'Zubehörbild zugeordnet', 'produkt-titelbild': 'Titelbild erzeugt' };

export async function render(el) {
  el.innerHTML = pageHead({ title: 'Protokoll', lead: 'Anmeldungen und Änderungen nachvollziehen. Ein gemeinsames Entwicklerpasswort weist keine Person nach.' })
    + helpBox('Wozu?', 'Bei Auffälligkeiten (z. B. viele fehlgeschlagene Anmeldungen) sehen Sie hier Uhrzeit und Netzwerkadresse. Bei Verdacht auf Missbrauch: betroffenes Konto sperren und das Entwicklungsteam informieren.')
    + `<div class="toolbar"><div class="search">${icon('search')}<input class="input" id="q" placeholder="Person, Aktion, Gerät oder Adresse"></div></div><div class="card" id="list"></div>`;
  const load = async s => {
    const r = await api('/api/intern/protokoll?suche=' + encodeURIComponent(s || ''));
    $('#list').innerHTML = !r.items.length ? emptyState('search', s ? 'Nichts gefunden' : 'Noch keine Einträge', s ? `Für „${esc(s)}“ gibt es keinen Eintrag.` : 'Anmeldungen und Änderungen erscheinen hier.') : `<table class="vtable" style="margin:0;table-layout:fixed;width:100%"><colgroup><col style="width:130px"><col style="width:18%"><col style="width:16%"><col><col style="width:16%"><col style="width:110px"></colgroup><thead><tr><th style="padding-left:18px">Zeit</th><th>Person</th><th>Aktion</th><th>Objekt</th><th>Gerät / Zugang</th><th>Adresse</th></tr></thead><tbody>${r.items.map(a => `<tr><td style="padding-left:18px;white-space:nowrap">${fmtDateTime(a.at)}</td><td class="small" style="word-break:break-word;min-width:140px">${esc(a.actor || '–')}</td><td>${esc(NAMES[a.action] || a.action)}</td><td class="small" style="word-break:break-word">${esc(a.object)}${details(a.details) ? `<br><span class="muted">${esc(details(a.details))}</span>` : ''}</td><td class="small">${esc(a.details?.geraet || '–')}${a.details?.zugang ? `<br><span class="mono muted">${esc(a.details.zugang)}</span>` : ''}</td><td class="mono small">${esc(a.ip || '')}</td></tr>`).join('')}</tbody></table>`;
  };
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => load(e.target.value.trim()).catch(fail), 250); };
  await load('');
}
