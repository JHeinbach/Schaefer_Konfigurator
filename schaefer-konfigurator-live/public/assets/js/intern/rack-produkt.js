/* =====================================================================
   Rack-Fachfelder im gemeinsamen Produkt-Assistenten
   Inhalt: Katalog-Ausführungen, Vorlagen und Bestellnummern; Speichern,
   Rechte, Freigabe, Grunddaten und 3D-Bühne kommen aus assistent.js.
   ===================================================================== */
import { api, $, $$, esc, icon, helpBox, switchHtml } from './app.js';
import { openDialog, toast, fmtEUR, errHtml } from '../ui.js';
const parsePrice = v => { const t = String(v).trim().replace(/[\s€]/g, ''); if (!t) return null; const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN; };
const priceText = v => v == null ? '' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function createRackEditor(E, cat, changed) {
  const id = E.id, R = () => E.def.rack;
  const model = () => cat.models.find(m => m.id === R().model) || cat.models[0];
  E.search = ''; E.onlyPriced = false;
  const touch = () => { if (E.canEdit) changed(); };
  /* Ausführungen */
  function stepVariants(box) {
    const m = model(), a = R().allowed || (R().allowed = { widths: [], hes: [], depths: [], colors: [], ntVariants: [] });
    const group = (key, title, values, label) => `<div class="field"><label>${title}</label><div class="chipsel" data-key="${key}" style="flex-wrap:wrap">${values.map(v => { const val = typeof v === 'object' ? v.id : v; const on = !(a[key] || []).length || (a[key] || []).includes(val); return `<button type="button" data-v="${esc(val)}" aria-pressed="${on}">${esc(label(v))}</button>`; }).join('')}</div><div class="help">${(a[key] || []).length ? `${a[key].length} von ${values.length} gewählt` : 'Alle aus dem Katalog'}</div></div>`;
    box.innerHTML = `<div>${helpBox('So funktionieren Ausführungen', 'Abgewählte Werte erscheinen im Konfigurator nicht mehr. Sind alle gewählt, gilt der vollständige Katalog. Nicht jede Kombination gibt es als Komplettschrank – der Konfigurator wählt dann den nächstgelegenen Katalogschrank.')}
      ${m.id === 'nt' ? group('ntVariants', 'Ausführungen der NT Box', m.ntVariants, v => v.name) : group('widths', 'Breiten (mm)', m.widths, v => v.toLocaleString('de-DE'))}
      ${group('hes', 'Höhen (HE)', m.hes, v => `${v} HE`)}
      ${group('depths', 'Tiefen (mm)', m.depths, v => v.toLocaleString('de-DE'))}
      ${group('colors', 'Farben', m.colors, v => v.name)}</div>`;
    $$('.chipsel[data-key]', box).forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const key = g.dataset.key, all = $$('button', g).map(x => x.dataset.v);
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      const sel = $$('button[aria-pressed="true"]', g).map(x => x.dataset.v);
      if (!sel.length) { toast('Mindestens ein Wert muss gewählt bleiben.', { kind: 'err' }); b.setAttribute('aria-pressed', 'true'); return; }
      const num = key !== 'colors' && key !== 'ntVariants';
      a[key] = sel.length === all.length ? [] : sel.map(v => (num ? Number(v) : v));
      g.nextElementSibling.textContent = a[key].length ? `${a[key].length} von ${all.length} gewählt` : 'Alle aus dem Katalog';
      touch();
    }));
  }

  /* Vorlagen */
  function stepPresets(box) {
    const list = R().presets || (R().presets = []);
    box.innerHTML = `<div>${helpBox('Vorlagen anlegen', 'Am einfachsten im Rack-Konfigurator: Ausführung zusammenstellen, dann im Konto-Menü „Als Vorlage für dieses Produkt speichern“. Alternativ einen gespeicherten Vorgang (z. B. K26-00012) übernehmen. Vorlagen erscheinen im Konfigurator unter „Vorlagen“.')}
      ${list.length ? `<div class="tscroll"><table class="vtable"><thead><tr><th style="width:40px"></th><th>Name</th><th>Beschreibung</th><th>Ausführung</th><th></th></tr></thead><tbody>${list.map((x, i) => `<tr>
        <td><img src="/rack/assets/thumbs/cut-preset-${encodeURIComponent(x.id)}.webp?v=tb2" alt="" style="width:40px;height:40px;object-fit:contain" onerror="this.style.visibility='hidden'"></td>
        <td><input class="input" data-i="${i}" data-f="name" value="${esc(x.name)}" style="min-width:160px"><div class="small muted mono">${esc(x.id)}</div></td>
        <td><textarea class="input" data-i="${i}" data-f="text" rows="2" style="min-width:220px">${esc(x.text || '')}</textarea></td>
        <td class="small">${esc(stateText(x.state))}</td>
        <td style="white-space:nowrap"><button class="btn quiet sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Nach oben">↑</button><button class="btn quiet sm" data-del="${i}" aria-label="Löschen">${icon('trash', 's')}</button></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">Noch keine Vorlage – Kunden starten mit der Grundausführung.</p>'}
      <div class="toolbar" style="margin-top:14px"><a class="btn ghost" href="/rack?entwurf=${encodeURIComponent(id)}" target="_blank" rel="noopener" data-view>${icon('cube', 's')} Im Konfigurator zusammenstellen ↗</a><button class="btn ghost" id="fromQuote">${icon('plus', 's')} Aus Vorgang übernehmen</button></div></div>`;
    $$('[data-f]', box).forEach(inp => inp.addEventListener('input', () => { list[Number(inp.dataset.i)][inp.dataset.f] = inp.value; touch(); }));
    $$('[data-del]', box).forEach(b => b.onclick = () => { list.splice(Number(b.dataset.del), 1); touch(); stepPresets(box); });
    $$('[data-up]', box).forEach(b => b.onclick = () => { const i = Number(b.dataset.up); [list[i - 1], list[i]] = [list[i], list[i - 1]]; touch(); stepPresets(box); });
    $('#fromQuote', box).onclick = () => presetFromQuote(list, () => { touch(); stepPresets(box); });
  }
  function presetFromQuote(list, done) {
    const d = openDialog({ title: 'Vorlage aus Vorgang übernehmen', sub: 'Die gespeicherte Ausführung eines Rack-Vorgangs wird als Vorlage übernommen (ohne Kunde, Preise und Verlauf).',
      body: `<div class="field"><label for="qn">Vorgangsnummer</label><input id="qn" class="mono" placeholder="K26-00012"></div><div class="field"><label for="qt">Name der Vorlage</label><input id="qt"></div><div class="note err" id="qe" hidden>${icon('warn')}<span></span></div>`,
      foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="qok">Übernehmen</button>` });
    d.$('#qok').onclick = async () => {
      const err = d.$('#qe'); err.hidden = true;
      try {
        const x = await api(`/api/intern/konfigurationen/${encodeURIComponent(d.$('#qn').value.trim().toUpperCase())}`);
        if (x.item.bereich !== 'rack') throw Object.assign(new Error('Das ist kein Rack-Vorgang.'), { hint: 'Bitte die Nummer eines Vorgangs aus dem Rack-Konfigurator eingeben.' });
        const v = { ...x.item.values }; for (const k of Object.keys(v)) if (k.startsWith('_') || ['product', 'preset'].includes(k)) delete v[k];
        if (v.model && v.model !== R().model) throw Object.assign(new Error(`Der Vorgang beruht auf einem anderen Grundmodell (${v.model}).`), { hint: 'Vorlagen müssen zum Grundmodell des Produkts passen.' });
        list.push({ id: presetId(list), name: d.$('#qt').value.trim() || x.item.title, text: '', state: v });
        d.close(); done();
      } catch (e) { err.hidden = false; $('span', err).innerHTML = errHtml(e); }
    };
  }
  const presetId = l => { const pre = id.replace(/[^a-z0-9]/g, '').slice(0, 12) || 'rack'; let n = l.length + 1; while (l.some(x => x.id === `${pre}_v${n}`)) n++; return `${pre}_v${n}`; };
  function stateText(s) {
    if (!s || typeof s !== 'object') return '';
    const parts = [s.width && `B ${s.width}`, s.he && `${s.he} HE`, s.depth && `T ${s.depth}`, s.color && `RAL ${s.color}`, s.racksPerRow > 1 || s.rows > 1 ? `${(s.racksPerRow || 1) * (s.rows || 1)} Schränke` : '', s.cooling && s.cooling !== 'passive' ? s.cooling : '', Array.isArray(s.devices) && s.devices.length ? `${s.devices.length} Geräte` : ''];
    return parts.filter(Boolean).join(' · ');
  }

  /* Artikel & Preise */
  function stepPrices(box) {
    const m = model(), prices = R().prices || (R().prices = {});
    const shop = new Map(cat.shop.map(x => [x.id, x]));
    const rows = [
      ...cat.cabinets.filter(c => c.model === m.id).map(c => ({ id: c.id, name: c.name, group: 'Komplettschrank' })),
      ...cat.articles.filter(a => !a.series || a.series.includes(m.series) || (m.series === 'is1ip54' && a.series.includes('is1'))).map(a => ({ id: a.id, name: a.name, group: a.sub || a.cat })),
    ];
    const known = new Set(rows.map(x => x.id));
    for (const k of Object.keys(prices)) if (!known.has(k)) rows.push({ id: k, name: shop.has(k) ? 'Artikel aus dem SCHÄFER Shop' : 'Eigene Bestellnummer', group: 'Weitere' });
    const seen = new Set(), uniq = rows.filter(x => !seen.has(x.id) && seen.add(x.id));
    const q = E.search.toLowerCase();
    const shown = uniq.filter(x => (!q || x.id.toLowerCase().includes(q) || x.name.toLowerCase().includes(q)) && (!E.onlyPriced || x.id in prices));
    const priced = uniq.filter(x => x.id in prices).length;
    box.innerHTML = `<div>${helpBox('Preise', 'Netto-Listenpreis je Bestellnummer in Euro. Leer = „auf Anfrage“. Gespeicherte Vorgänge behalten ihren Preis; neue Preise gelten nach dem Veröffentlichen. Den Rabatt je Kunde rechnet der Server beim Speichern ein.')}
      <div class="zbar"><label class="search">${icon('search')}<input id="ps" class="input" type="search" placeholder="Bestellnummer oder Bezeichnung suchen" value="${esc(E.search)}" aria-label="Bestellnummern durchsuchen"></label>${switchHtml(`id="po" ${E.onlyPriced ? 'checked' : ''}`, 'nur mit Preis')}<span class="sum">${priced} von ${uniq.length} Positionen mit Preis</span><button class="btn ghost sm" id="addArt">${icon('plus', 's')} Bestellnummer hinzufügen</button></div>
      <div class="tscroll" style="max-height:62vh"><table class="vtable"><thead><tr><th>Bestellnummer</th><th>Bezeichnung</th><th>Gruppe</th><th style="width:150px">Listenpreis netto</th><th>Shop-Preis</th></tr></thead><tbody>
      ${shown.slice(0, 400).map(x => { const sp = shop.get(x.id); return `<tr><td class="mono">${esc(x.id)}</td><td>${esc(x.name)}</td><td class="small muted">${esc(x.group)}</td>
         <td><input class="input" data-art="${esc(x.id)}" inputmode="decimal" value="${esc(priceText(prices[x.id]))}" placeholder="auf Anfrage" style="width:130px"></td>
        <td class="small">${sp ? `${fmtEUR(sp.price)} ${prices[x.id] !== sp.price ? `<button class="btn quiet sm" data-shop="${esc(x.id)}">übernehmen</button>` : ''}` : '–'}</td></tr>`; }).join('')}</tbody></table></div>
      ${shown.length > 400 ? `<p class="small muted">${shown.length - 400} weitere – bitte die Suche nutzen.</p>` : ''}</div>`;
    $('#ps', box).addEventListener('input', e => { E.search = e.target.value; const pos = e.target.selectionStart; stepPrices(box); const n = $('#ps', box); n.focus(); n.setSelectionRange(pos, pos); });
    $('#po', box).onchange = e => { E.onlyPriced = e.target.checked; stepPrices(box); };
    $$('[data-art]', box).forEach(inp => inp.addEventListener('input', () => {
      const v = parsePrice(inp.value);
      if (Number.isNaN(v)) { E.invalid.add('rack.prices.' + inp.dataset.art); touch(); inp.setAttribute('aria-invalid', 'true'); toast(`Ungültiger Preis für ${inp.dataset.art}: bitte z. B. 1.249,00 eingeben.`, { kind: 'err' }); inp.focus(); return; }
      E.invalid.delete('rack.prices.' + inp.dataset.art); inp.removeAttribute('aria-invalid');
      if (v === null) delete prices[inp.dataset.art]; else prices[inp.dataset.art] = v;
      touch();
    }));
    $$('[data-shop]', box).forEach(b => b.onclick = () => { prices[b.dataset.shop] = shop.get(b.dataset.shop).price; touch(); stepPrices(box); });
    $('#addArt', box).onclick = () => {
      const d = openDialog({ title: 'Bestellnummer hinzufügen', body: `<div class="grid2"><div class="field"><label for="an">Bestellnummer</label><input id="an" class="mono"></div><div class="field"><label for="ap">Listenpreis netto (€)</label><input id="ap" inputmode="decimal"></div></div><div class="note err" id="ae" hidden>${icon('warn')}<span></span></div>`,
        foot: `<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="aok">Hinzufügen</button>` });
      d.$('#aok').onclick = () => {
        const art = d.$('#an').value.replace(/\s+/g, '').toUpperCase(), v = parsePrice(d.$('#ap').value), err = d.$('#ae');
        if (!/^[A-Z0-9]{5,20}$/.test(art)) { err.hidden = false; $('span', err).textContent = 'Bestellnummer: 5 bis 20 Buchstaben oder Ziffern.'; return; }
        if (v === null || Number.isNaN(v)) { err.hidden = false; $('span', err).textContent = 'Bitte einen gültigen Preis eingeben.'; return; }
        prices[art] = v; touch(); d.close(); E.search = art; stepPrices(box);
      };
    };
  }

  return {
    mount(box, step) {
      if (step === 'auswahl') stepVariants(box);
      if (step === 'artikel') stepPrices(box);
      if (step === 'pruefen') stepPresets(box);
      if (!E.canEdit) $$('input, select, textarea, button', box).forEach(x => { x.disabled = true; });
    },
    featureFields(c, i) {
      const views = [['hero','Gesamtansicht'],['front','Front'],['open','Innenraum'],['rearOpen','Rückseite innen'],['handle','Schloss / Griff'],['top','Dach'],['base','Sockel'],['macro','19-Zoll-Schiene'],['side','Seite']];
      return `<div class="field"><label>3D-Ansicht beim Aufrufen</label><select data-path="characteristics.${i}.view"><option value="">Gesamtansicht</option>${views.map(([id, name]) => `<option value="${id}" ${c.view === id ? 'selected' : ''}>${name}</option>`).join('')}</select></div>`;
    },
    modelCard() {
      return '<section class="card area ed-card"><div class="area-h"><span class="ic">' + icon('cube') + '</span><div><h3>' + esc(model().name) + '</h3><p>Derselbe Baukasten wie in der Kundenansicht. Punkte am Modell öffnen und schließen einzelne Türen.</p></div></div><div class="area-b">' + ['front', 'rear'].map(side => {
        const c = E.def.model.rackButtons?.[side] || {}, label = side === 'front' ? 'Fronttür' : 'Rücktür';
        return `<details class="editor-item"><summary><b>${label}: Animationspunkt</b><span>Name und Position</span></summary><div class="item-body"><div class="field"><label>Beschriftung</label><input data-path="model.rackButtons.${side}.label" value="${esc(c.label || label)}"></div><div class="field"><label>Punkt anzeigen</label><select data-path="model.rackButtons.${side}.enabled" data-t="bool"><option value="true" ${c.enabled !== false ? 'selected' : ''}>Ja</option><option value="false" ${c.enabled === false ? 'selected' : ''}>Nein</option></select></div><div class="grid3">${['X', 'Y', 'Z'].map((axis, i) => `<div class="field"><label>Versatz ${axis} (m)</label><input data-path="model.rackButtons.${side}.offset.${i}" data-t="num" inputmode="decimal" value="${esc(c.offset?.[i] || 0)}"></div>`).join('')}</div></div></details>`;
      }).join('') + '</div></section>';
    },
  };
}
