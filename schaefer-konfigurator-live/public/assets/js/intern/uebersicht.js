/* =====================================================================
   Mitarbeiterbereich – Übersicht (Startseite)
   ---------------------------------------------------------------------
   Inhalt
     1. Begrüßung mit Schnellaktionen (nur, was die Rolle darf)
     2. „Was ist zu tun“: automatische Aufgaben aus den Daten (GET /api/intern/aufgaben),
        jede mit Sprung bzw. Ein-Klick-Aktion – dringend zuerst
     3. Kennzahlen: offene Konfigurationen, Eingang, Kunden, neue Kundenkonten, Freischaltungen, Produkte
     4. Zuletzt geändert (eigene und Eingang)
     5. So funktioniert es (aufklappbar) – Erste Schritte je Rolle
   ===================================================================== */
import { app, can, helpBox, esc, icon, api } from './app.js';
import { statusBadge, relTime, fmtEUR } from '../ui.js';

const TON_ICON = { fehler: 'warn', warnung: 'flag', hinweis: 'info' };

export async function render(el) {
  app.liveRefresh = () => render(el);   // Aufgaben, Zahlen und „Zuletzt geändert“ bleiben von selbst aktuell
  const [r, t] = await Promise.all([api('/api/intern/uebersicht'), api('/api/intern/aufgaben').catch(() => ({ items: [] }))]);
  const first = app.user.name.split(' ')[0];
  const h = new Date().getHours();
  const hallo = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  const datum = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const kpi = (href, n, l, hint, hot) => `<a class="card kpi${hot && n ? ' hot' : ''}" href="${href}"><span class="n">${n ?? 0}</span><span class="l">${l}</span>${hint ? `<span class="small muted">${hint}</span>` : ''}</a>`;
  const quick = [
    can('konfigurationen') && `<a href="/" target="_blank" rel="noopener"><span class="qi">${icon('plus')}</span><span>Neue Konfiguration<small>im Konfigurator</small></span></a>`,
    can('kunden') && `<a href="/intern/kunden/neu"><span class="qi">${icon('users')}</span><span>Neuer Kunde<small>Taste n</small></span></a>`,
    can('produkte') && `<a href="/intern/produkte?neu=1"><span class="qi">${icon('box')}</span><span>Neues Produkt<small>Assistent starten</small></span></a>`,
    can('zugang') && `<a href="/intern/zugangscodes?neu=1"><span class="qi">${icon('key')}</span><span>Zugangscode<small>Vorschau freigeben</small></span></a>`,
  ].filter(Boolean).join('');

  el.innerHTML = `<div class="greet"><div><h1>${hallo}, ${esc(first)}</h1><p>${esc(datum)} · angemeldet als ${esc(app.user.roleName)}</p></div></div>`
    + `<div class="cols"><div class="stack">
        <section class="card box"><h2>Was ist zu tun ${t.items.length ? `<span class="badge plain grau">${t.items.length}</span>` : ''}</h2>${tasks(t.items)}</section>
        ${can('konfigurationen') ? `<section class="card box"><h2>Zuletzt geändert <a href="/intern/konfigurationen">alle</a></h2>${(r.zuletzt || []).map(c => `<a class="row-item" href="/intern/konfigurationen/${encodeURIComponent(c.id)}"><span class="mini-thumb">${c.thumb ? `<img src="${esc(c.thumb)}" alt="">` : icon('cube')}</span><span><span class="t">${esc(c.title)}</span><br><span class="s">${esc(c.firma || 'ohne Kunde')} · ${esc(c.id)} · ${relTime(c.updatedAt)}${c.updatedBy ? ' von ' + esc(c.updatedBy) : ''}</span></span><span style="display:grid;gap:4px;justify-items:end">${statusBadge(c.status, c.statusName)}<span class="small muted">${c.net != null ? fmtEUR(c.net) : ''}</span></span></a>`).join('') || '<p class="muted">Noch keine Konfigurationen. Öffnen Sie den Konfigurator und speichern Sie die erste für einen Kunden.</p>'}</section>` : ''}
      </div><div class="stack">
        ${quick ? `<section class="card box"><h2>Schnell erledigt</h2><div class="quick">${quick}</div><p class="small muted" style="margin-top:12px">Alles andere: <span class="kbd">${/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Strg'} K</span> – Suche nach Kunde, Nummer, Produkt oder Befehl.</p></section>` : ''}
        <div class="kpis">
          ${can('konfigurationen') ? kpi('/intern/konfigurationen?status=offen', r.offen, 'Offen bei mir', 'angefragt, in Prüfung, Rückfrage', true) + kpi('/intern/konfigurationen?filter=eingang', r.eingang, 'Eingang', 'ohne Betreuung', true) + kpi('/intern/kunden', r.kunden, can('kunden_alle') ? 'Kunden gesamt' : 'Meine Kunden') + kpi('/intern/kunden?filter=eingang', r.neueKunden, 'Neue Kundenkonten', 'ohne Betreuung', true) : ''}
          ${can('team') ? kpi('/intern/team', r.wartend, 'Freischaltungen', 'neue Mitarbeiterkonten', true) : ''}
          ${r.produkte ? kpi('/intern/produkte', r.produkte.filter(p => p.live).length, 'Produkte online', `${r.produkte.filter(p => p.hasDraft).length} mit offenem Entwurf`) : ''}
        </div>
        ${helpBox('So funktioniert es', steps())}
      </div></div>`;
}

function tasks(items) {
  if (!items.length) return `<div class="tasks-done">${icon('ok')}<span>Alles erledigt – nichts wartet auf Sie.</span></div>`;
  return `<div class="tasks">${items.map(x => `<div class="task ${esc(x.ton)}"><span class="ic">${icon(TON_ICON[x.ton] || 'info')}</span><span><span class="t">${esc(x.titel)}</span><br><span class="s">${esc(x.text)}</span></span><a class="btn ${x.ton === 'hinweis' ? 'ghost' : 'primary'} sm" href="${esc(x.href)}">${esc(x.aktion)}</a></div>`).join('')}</div>`;
}

function steps() {
  const li = (t, d) => `<p style="margin:0 0 10px"><b>${t}</b><br>${d}</p>`;
  if (!can('konfigurationen')) return li('Produkte pflegen', 'Unter „Produkte“ ein Produkt öffnen oder neu anlegen. Der Assistent führt in sechs Schritten zur Veröffentlichung und zeigt bei jedem Problem, was zu tun ist.');
  return [
    li('1. Kunde anlegen', 'Unter „Kunden“ → „Neuer Kunde“. Die E-Mail der Ansprechperson wird für die Einladung gebraucht.'),
    li('2. Konfigurieren', 'Im Konfigurator zusammenstellen und mit „Speichern“ dem Kunden zuordnen.'),
    li('3. An Kunden senden', 'In der Konfiguration „An Kunden senden“ – der Kunde bekommt einen Link, sieht die Konfiguration und kann mitarbeiten.'),
    li('4. Gemeinsam fertigstellen', 'Kunde, Sie und geteilte Teammitglieder arbeiten gleichzeitig am selben Stand: Jede Änderung speichert sich automatisch und erscheint sofort bei allen; Änderungen verschiedener Personen werden zusammengeführt, nichts wird überschrieben.'),
    li('Eingang', 'Anfragen ohne Konto und neue Kundenkonten landen im Eingang. Mit „Übernehmen“ werden sie Ihre.'),
    li('Datenschutz', 'Sie sehen nur Ihre eigenen Kunden, den gemeinsamen Eingang und Konfigurationen, die Kolleginnen und Kollegen mit Ihnen teilen. Die Verwaltung kann Kunden neu zuordnen.'),
  ].join('');
}
