/* =====================================================================
   Mitarbeiterbereich – Übersicht (Startseite)
   ---------------------------------------------------------------------
   Inhalt
     1. Kennzahlen: offene Konfigurationen, Eingang, eigene Kunden, wartende Freischaltungen
     2. Zuletzt geändert (eigene und Eingang)
     3. Produkte mit Stand (für Produktmanagement/Verwaltung)
     4. Erste Schritte je Rolle (kurz erklärt)
   ===================================================================== */
import { app, can, pageHead, helpBox, esc, icon, api } from './app.js';
import { statusBadge, relTime, fmtEUR } from '../ui.js';

export async function render(el) {
  const r = await api('/api/intern/uebersicht');
  const first = app.user.name.split(' ')[0];
  const kpi = (href, n, l, hint) => `<a class="card kpi" href="${href}"><span class="n">${n ?? 0}</span><span class="l">${l}</span>${hint ? `<span class="small muted">${hint}</span>` : ''}</a>`;
  el.innerHTML = pageHead({ title: `Hallo ${esc(first)}`, lead: `Angemeldet als ${esc(app.user.roleName)}.`, acts: can('konfigurationen') ? `<a class="btn primary" href="/" target="_blank" rel="noopener">${icon('plus', 's')} Neue Konfiguration</a><a class="btn ghost" href="/intern/kunden/neu">${icon('users', 's')} Neuer Kunde</a>` : '' })
    + `<div class="kpis">
      ${can('konfigurationen') ? kpi('/intern/konfigurationen?status=offen', r.offen, 'Offen bei mir', 'angefragt, in Prüfung, Rückfrage') + kpi('/intern/konfigurationen?filter=eingang', r.eingang, 'Eingang', 'neue Anfragen ohne Betreuung') + kpi('/intern/kunden', r.kunden, can('kunden_alle') ? 'Kunden gesamt' : 'Meine Kunden') + kpi('/intern/kunden?filter=eingang', r.neueKunden, 'Neue Kundenkonten', 'selbst registriert, ohne Betreuung') : ''}
      ${can('team') ? kpi('/intern/team', r.wartend, 'Warten auf Freischaltung', 'neue Mitarbeiterkonten') : ''}
      ${r.produkte ? kpi('/intern/produkte', r.produkte.filter(p => p.live).length, 'Veröffentlichte Produkte', `${r.produkte.filter(p => p.hasDraft).length} mit offenem Entwurf`) : ''}
    </div>`
    + `<div class="cols">
      ${can('konfigurationen') ? `<section class="card box"><h2>Zuletzt geändert <a class="small" href="/intern/konfigurationen">alle</a></h2>${(r.zuletzt || []).map(c => `<a class="row-item" href="/intern/konfigurationen/${encodeURIComponent(c.id)}"><span class="mini-thumb">${c.thumb ? `<img src="${esc(c.thumb)}" alt="">` : icon('cube')}</span><span><span class="t">${esc(c.title)}</span><br><span class="s">${esc(c.firma || 'ohne Kunde')} · ${esc(c.id)} · ${relTime(c.updatedAt)}${c.updatedBy ? ' von ' + esc(c.updatedBy) : ''}</span></span><span style="display:grid;gap:4px;justify-items:end">${statusBadge(c.status, c.statusName)}<span class="small muted">${c.net != null ? fmtEUR(c.net) : ''}</span></span></a>`).join('') || '<p class="muted">Noch keine Konfigurationen. Öffnen Sie den Konfigurator und speichern Sie die erste für einen Kunden.</p>'}</section>` : ''}
      <section class="card box"><h2>So funktioniert es</h2>${steps()}</section>
    </div>`;
}

function steps() {
  const li = (t, d) => `<div class="row-item" style="grid-template-columns:1fr"><span><span class="t">${t}</span><br><span class="s">${d}</span></span></div>`;
  if (!can('konfigurationen')) return li('Produkte pflegen', 'Unter „Produkte“ ein Produkt öffnen oder neu anlegen. Der Assistent führt in sechs Schritten zur Veröffentlichung und zeigt bei jedem Problem, was zu tun ist.');
  return [
    li('1. Kunde anlegen', 'Unter „Kunden“ → „Neuer Kunde“. Die E-Mail der Ansprechperson wird für die Einladung gebraucht.'),
    li('2. Konfigurieren', 'Im Konfigurator zusammenstellen und mit „Speichern“ dem Kunden zuordnen.'),
    li('3. An Kunden senden', 'In der Konfiguration „An Kunden senden“ – der Kunde bekommt einen Link, sieht die Konfiguration und kann mitarbeiten.'),
    li('4. Gemeinsam fertigstellen', 'Beide arbeiten am selben Stand. Ändert jemand gleichzeitig, wird nichts überschrieben – es erscheint ein Hinweis.'),
    li('Eingang', 'Anfragen ohne Konto und neue Kundenkonten landen im Eingang. Mit „Übernehmen“ werden sie Ihre.'),
  ].join('') + helpBox('Datenschutz', 'Sie sehen nur Ihre eigenen Kunden und den gemeinsamen Eingang. Die Verwaltung kann Kunden neu zuordnen.');
}
