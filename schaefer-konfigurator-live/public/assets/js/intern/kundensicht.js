/* =====================================================================
   Mitarbeiterbereich – Kundensicht: Preise anzeigen und Postfach für Anfragen
   ---------------------------------------------------------------------
   Inhalt
     1. Leiste über der Produktliste: globaler Schalter „Preise im Konfigurator anzeigen“
        (Standard aus = überall „Auf Anfrage“), Zahl der Ausnahmen, Postfach für neue Anfragen
     2. Dialog „Je Produkt festlegen“: für jedes Produkt „Wie global“, „Preise zeigen“ oder „Auf Anfrage“
     3. Schalter „Datenquelle“: Konfigurator zeigt echte Daten (Standard) oder die generierten Beispieldaten;
        Dialog „Herkunft je Produkt“ legt fest, welches Produkt echt ist (POST /api/intern/produkte/:id/herkunft)
   Gespeichert über PUT /api/intern/kundensicht (Recht „freigabe“), wirkt sofort – ohne neue Produktversion.
   ===================================================================== */
import { esc, icon, api, $, $$ } from './app.js';
import { openDialog, toast } from '../ui.js';

const MODE_TEXT = { '': 'Wie global', anzeigen: 'Preise zeigen', ausblenden: 'Auf Anfrage' };

/* ---------- 1. Leiste ---------- */
export async function kundensichtBar(host, items) {
  let cfg;
  try { cfg = await api('/api/intern/kundensicht'); } catch { return; }
  const save = async patch => {
    const next = { ...cfg, ...patch };
    try { cfg = await api('/api/intern/kundensicht', { method: 'PUT', body: next }); paint(); toast('Gespeichert – gilt sofort im Konfigurator.'); }
    catch (e) { toast(`${e.message || 'Speichern fehlgeschlagen.'}${e.hint ? ' ' + e.hint : ''}`, { kind: 'err' }); paint(); }
  };
  const paint = () => {
    const own = items.filter(p => cfg.produkte[p.id]);
    const shown = items.filter(p => (cfg.produkte[p.id] ? cfg.produkte[p.id] === 'anzeigen' : cfg.preiseAnzeigen)).length;
    host.innerHTML = `<div class="card ks-bar">
      <button type="button" class="ks-switch" role="switch" aria-checked="${cfg.preiseAnzeigen}" ${cfg.darfAendern ? '' : 'disabled'} id="ksGlobal"><span class="sw"></span><span><b>Preise im Konfigurator anzeigen</b><small>${cfg.preiseAnzeigen ? 'Kunden sehen Listenpreise' : 'Überall „Auf Anfrage“ – Angebot durch den Vertrieb'}</small></span></button>
      <div class="ks-meta"><span class="badge ${shown ? 'gruen' : 'grau'}">${shown} von ${items.length} mit Preis</span>${own.length ? `<span class="badge blau">${own.length} Ausnahme${own.length === 1 ? '' : 'n'}</span>` : ''}</div>
      <div class="chipsel" role="radiogroup" aria-label="Datenquelle im Konfigurator" id="ksQuelle" title="Welche Produkte der Konfigurator zeigt">${[['echt', 'Echte Daten'], ['generiert', 'Generierte Daten']].map(([k, t]) => `<button type="button" data-q="${k}" aria-pressed="${cfg.datenquelle === k}" ${cfg.darfAendern ? '' : 'disabled'}>${t}<span class="cnt">${items.filter(p => p.herkunft === k).length}</span></button>`).join('')}</div>
      <div class="ks-acts"><button class="btn ghost sm" type="button" id="ksOrigin">${icon('flag', 's')} Herkunft je Produkt</button><button class="btn ghost sm" type="button" id="ksEach">${icon('settings', 's')} Je Produkt festlegen</button><button class="btn ghost sm" type="button" id="ksMail" title="Postfach für neue Anfragen">${icon('mail', 's')} ${cfg.vertriebEmail ? esc(cfg.vertriebEmail) : 'Postfach für Anfragen'}</button></div>
    </div>`;
    const g = $('#ksGlobal', host); if (g && cfg.darfAendern) g.onclick = () => save({ preiseAnzeigen: !cfg.preiseAnzeigen });
    $('#ksEach', host).onclick = () => perProduct(items, cfg, save);
    if (cfg.darfAendern) $$('#ksQuelle button', host).forEach(b => b.onclick = () => { if (cfg.datenquelle !== b.dataset.q) save({ datenquelle: b.dataset.q }).then(() => host.dispatchEvent(new CustomEvent('datenquelle', { detail: b.dataset.q }))); });
    $('#ksOrigin', host).onclick = () => origins(items, cfg, () => { paint(); host.dispatchEvent(new CustomEvent('datenquelle', { detail: cfg.datenquelle })); });
    $('#ksMail', host).onclick = () => mailbox(cfg, save);
  };
  paint();
}

/* ---------- 2. Je Produkt ---------- */
function perProduct(items, cfg, save) {
  const draft = { ...cfg.produkte };
  const d = openDialog({ title: 'Preise je Produkt', sub: `Global: ${cfg.preiseAnzeigen ? 'Preise werden angezeigt' : 'überall „Auf Anfrage“'}. Hier lassen sich einzelne Produkte abweichend einstellen.`,
    body: `<div class="ks-list">${items.map(p => `<div class="ks-row"><span class="nm"><b>${esc(p.name)}</b><span class="small muted">${esc(p.category || p.tagline || '')}</span></span>
      <div class="chipsel" role="radiogroup" aria-label="Preisanzeige ${esc(p.name)}" data-pid="${esc(p.id)}">${Object.entries(MODE_TEXT).map(([k, t]) => `<button type="button" data-m="${k}" aria-pressed="${(draft[p.id] || '') === k}" ${cfg.darfAendern ? '' : 'disabled'}>${t}</button>`).join('')}</div></div>`).join('')}</div>`,
    foot: cfg.darfAendern ? '<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ksSave">Übernehmen</button>' : '<button class="btn ghost" data-close>Schließen</button>' });
  $$('.chipsel', d.el).forEach(g => $$('button', g).forEach(b => b.onclick = () => {
    if (b.dataset.m) draft[g.dataset.pid] = b.dataset.m; else delete draft[g.dataset.pid];
    $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  d.$('#ksSave') && (d.$('#ksSave').onclick = () => { d.close(); save({ produkte: draft }); });
}
function mailbox(cfg, save) {
  const d = openDialog({ title: 'Postfach für neue Anfragen', cls: 'narrow', sub: 'Jede Anfrage aus dem Konfigurator geht mit Angebotsunterlagen (PDF, Stückliste) an diese Adresse. Kunden erhalten automatisch eine Eingangsbestätigung.',
    body: `<div class="field"><label for="ksM">E-Mail-Adresse Vertrieb</label><input id="ksM" type="email" placeholder="vertrieb@schaefer-…" value="${esc(cfg.vertriebEmail || '')}" ${cfg.darfAendern ? '' : 'disabled'}><div class="help">Leer = keine Benachrichtigung; die Anfrage erscheint trotzdem unter „Konfigurationen“.</div></div>`,
    foot: cfg.darfAendern ? '<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ksMS">Speichern</button>' : '<button class="btn ghost" data-close>Schließen</button>' });
  d.$('#ksMS') && (d.$('#ksMS').onclick = () => { d.close(); save({ vertriebEmail: d.$('#ksM').value.trim() }); });
}

/* ---------- 3. Herkunft je Produkt ---------- */
function origins(items, cfg, done) {
  const draft = Object.fromEntries(items.map(p => [p.id, p.herkunft]));
  const d = openDialog({ title: 'Herkunft je Produkt', sub: 'Echt = aus echten Unterlagen (z. B. ANTEROS-Export, freigegebenes Datenblatt). Generiert = Beispieldaten. Der Schalter „Datenquelle“ zeigt im Konfigurator nur die gewählte Seite.',
    body: `<div class="ks-list">${items.map(p => `<div class="ks-row"><span class="nm"><b>${esc(p.name)}</b><span class="small muted">${esc(p.id)}</span></span>
      <div class="chipsel" role="radiogroup" aria-label="Herkunft ${esc(p.name)}" data-pid="${esc(p.id)}">${[['echt', 'Echt'], ['generiert', 'Generiert']].map(([k, t]) => `<button type="button" data-h="${k}" aria-pressed="${draft[p.id] === k}" ${cfg.darfAendern ? '' : 'disabled'}>${t}</button>`).join('')}</div></div>`).join('')}</div>`,
    foot: cfg.darfAendern ? '<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="ksOS">Übernehmen</button>' : '<button class="btn ghost" data-close>Schließen</button>' });
  $$('.chipsel', d.el).forEach(g => $$('button', g).forEach(b => b.onclick = () => { draft[g.dataset.pid] = b.dataset.h; $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  d.$('#ksOS') && (d.$('#ksOS').onclick = async () => {
    d.close();
    try {
      for (const p of items) if (draft[p.id] !== p.herkunft) { await api(`/api/intern/produkte/${encodeURIComponent(p.id)}/herkunft`, { method: 'POST', body: { herkunft: draft[p.id] } }); p.herkunft = draft[p.id]; }
      toast('Herkunft gespeichert.'); done();
    } catch (e) { toast(`${e.message || 'Speichern fehlgeschlagen.'}${e.hint ? ' ' + e.hint : ''}`, { kind: 'err' }); }
  });
}
