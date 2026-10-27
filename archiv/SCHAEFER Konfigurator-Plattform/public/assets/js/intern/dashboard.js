/* Übersicht: Was ist heute zu tun? */
import { app, can, pageHead, helpBox, esc, icon, api } from './app.js';
import { fmtEUR, relTime, statusBadge } from '../ui.js';

export async function render(el) {
  const d = await api('/api/intern/uebersicht');
  const c = d.counts;
  const h = new Date().getHours();
  const gruss = h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
  const row = x => `<a class="row-item" href="/intern/vorgaenge/${esc(x.id)}"><span class="mini-thumb">${x.thumb ? `<img src="${esc(x.thumb)}" alt="">` : icon('cube')}</span><span><span class="t">${esc(x.title || x.productName)}</span><br><span class="s">${esc(x.id)} · ${esc(x.firma || 'ohne Kunde')} · ${esc(relTime(x.submitted_at || x.updated_at))}</span></span><span>${statusBadge(x.status, x.statusName)}</span></a>`;
  el.innerHTML = `${pageHead({ title: `${gruss}, ${esc(app.user.name.split(' ')[0])}`, lead: 'Hier sehen Sie auf einen Blick, was neu ist und was auf Sie wartet.' })}
    <div class="kpis">
      <a class="card kpi" href="/intern/vorgaenge?status=uebermittelt"><span class="n">${c.uebermittelt || 0}</span><span class="l">neue Anfragen</span><span class="badge blau plain">warten auf Bearbeitung</span></a>
      <a class="card kpi" href="/intern/vorgaenge?status=in_bearbeitung"><span class="n">${c.in_bearbeitung || 0}</span><span class="l">in Bearbeitung</span></a>
      <a class="card kpi" href="/intern/vorgaenge?status=rueckfrage"><span class="n">${c.rueckfrage || 0}</span><span class="l">Rückfragen offen</span><span class="badge gelb plain">wartet auf Kunde</span></a>
      <a class="card kpi" href="/intern/vorgaenge?status=angebot"><span class="n">${c.angebot || 0}</span><span class="l">Angebote erstellt</span></a>
      ${can('kunden') ? `<a class="card kpi" href="/intern/kunden"><span class="n">${d.kunden}</span><span class="l">aktive Kunden</span></a>` : ''}
      <a class="card kpi" href="/intern/produkte"><span class="n">${d.produkte.live}</span><span class="l">Produkte live</span>${d.produkte.entwuerfe ? `<span class="badge gelb plain">${d.produkte.entwuerfe} mit Entwurf</span>` : ''}</a>
    </div>
    <div class="cols">
      <div class="card box"><h2>Neue Anfragen <a class="btn quiet sm" href="/intern/vorgaenge?status=uebermittelt">Alle anzeigen</a></h2>${d.neu.map(row).join('') || '<p class="muted">Keine neuen Anfragen – alles erledigt.</p>'}</div>
      <div class="card box"><h2>Meine Vorgänge <a class="btn quiet sm" href="/intern/vorgaenge?meine=1">Alle meine</a></h2>${d.mine.map(row).join('') || '<p class="muted">Ihnen ist gerade nichts zugewiesen.</p>'}</div>
    </div>
    <div class="card box" style="margin-top:20px"><h2>Schnellzugriff</h2>
      <div class="big-choice">
        ${can('kunden') ? `<button onclick="location.href='/intern/kunden/neu'">${icon('users', 'l')}<b>Neuen Kunden anlegen</b><span>Kundennummer eintragen – der Zugangscode für das Kundenportal wird erzeugt.</span></button>` : ''}
        <button onclick="location.href='/'">${icon('cube', 'l')}<b>Für einen Kunden konfigurieren</b><span>Produkt öffnen, zusammenstellen und „Als Vorgang anlegen“ wählen – z. B. am Telefon.</span></button>
        ${can('produkte') ? `<button onclick="location.href='/intern/produkte/neu'">${icon('plus', 'l')}<b>Neues Produkt anlegen</b><span>Mit Assistent: aus Vorlage, als Kopie oder aus einer SAP-Liste.</span></button>` : ''}
        ${can('import') ? `<button onclick="location.href='/intern/import'">${icon('sap', 'l')}<b>Preise aus SAP aktualisieren</b><span>Preisliste als Excel/CSV hochladen – gilt sofort für alle Produkte.</span></button>` : ''}
      </div></div>
    ${helpBox('Tipp für den Einstieg', 'Unter „Hilfe &amp; Anleitung“ finden Sie bebilderte Schritt-für-Schritt-Erklärungen für alle Aufgaben. Links unten können Sie die Schrift vergrößern.')}`;
}
