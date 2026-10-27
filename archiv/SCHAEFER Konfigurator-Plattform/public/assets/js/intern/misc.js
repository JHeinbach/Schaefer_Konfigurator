/* Medien (Bilder & 3D-Modelle) · Benutzer & Rechte · Protokoll · Einstellungen */
import { app, can, go, pageHead, helpBox, $, $$, esc, icon, api, toast, savePref } from './app.js';
import { fmtDateTime, relTime, openDialog, confirmDialog, debounce } from '../ui.js';

const KIND = { bild: 'Bild', modell: '3D-Modell', dokument: 'Dokument' };
const size = n => n > 1048576 ? (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

/* ---------------- Medien ---------------- */
export async function medien(el) {
  const art = app.params.query.get('art') || '';
  el.innerHTML = `${pageHead({ title: 'Bilder & 3D-Modelle', lead: 'Alle hochgeladenen Dateien an einem Ort. Ziehen Sie Dateien einfach in das Feld. Im Produkt-Editor wählen Sie die Bilder dann aus.' })}
    ${helpBox('Welche Dateien eignen sich?', '<b>Bilder:</b> JPG, PNG oder WebP, am besten mindestens 1.200 Pixel breit, Produkt freigestellt auf hellem Hintergrund. <b>3D-Modelle:</b> GLB-Datei (aus CAD/SolidWorks/Blender exportiert, Maßeinheit Meter). <b>Dokumente:</b> PDF (z. B. Datenblätter).')}
    ${can('medien') ? `<label class="dropzone" id="dz" style="display:block;margin-bottom:18px">${icon('upload', 'l')}<div style="margin-top:6px"><b>Dateien hierher ziehen</b> oder klicken (mehrere möglich)</div><input type="file" id="f" multiple accept="image/*,.glb,.pdf" hidden></label><div id="up"></div>` : ''}
    <div class="toolbar"><div class="seg">${[['', 'Alle'], ['bild', 'Bilder'], ['modell', '3D-Modelle'], ['dokument', 'Dokumente']].map(([k, n]) => `<button data-art="${k}" aria-pressed="${art === k}">${n}</button>`).join('')}</div><div class="search">${icon('search')}<input class="input" id="s" placeholder="Dateiname …"></div></div>
    <div id="grid"></div>`;
  let items = [];
  const paint = () => {
    const s = ($('#s').value || '').toLowerCase();
    const list = items.filter(m => !s || m.name.toLowerCase().includes(s));
    $('#grid').innerHTML = list.length ? `<div class="prod-grid">${list.map(m => `<div class="card prod-card"><div class="im">${m.kind === 'bild' ? `<img src="${esc(m.url)}" alt="" loading="lazy">` : icon(m.kind === 'modell' ? 'cube' : 'file', 'xl')}<div class="badges"><span class="badge plain">${esc(KIND[m.kind] || m.kind)}</span></div></div>
      <div class="bd"><b style="word-break:break-all">${esc(m.name)}</b><span class="small muted">${size(m.size)} · ${esc(m.createdBy || '')} · ${esc(relTime(m.createdAt))}</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn quiet sm" data-copy="${esc(m.url)}">${icon('copy', 's')} Adresse kopieren</button><a class="btn quiet sm" href="${esc(m.url)}" target="_blank">${icon('eye', 's')} Öffnen</a>${can('medien') ? `<button class="btn quiet sm" data-del="${esc(m.id)}" title="Löschen">${icon('trash', 's')}</button>` : ''}</div></div></div>`).join('')}</div>`
      : `<div class="card empty-state">${icon('image', 'xl')}<h3>Noch keine Dateien</h3><p>Laden Sie Bilder oder 3D-Modelle hoch.</p></div>`;
    $$('[data-copy]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast('Adresse kopiert – im Editor einfügen.', { kind: 'ok' }); } catch { toast(b.dataset.copy); } });
    $$('[data-del]').forEach(b => b.onclick = async () => {
      if (!(await confirmDialog({ title: 'Datei löschen?', text: 'Die Datei wird endgültig entfernt. Dateien, die noch in einem Produkt verwendet werden, können nicht gelöscht werden.', ok: 'Löschen', danger: true }))) return;
      try { await api('/api/intern/medien/' + b.dataset.del, { method: 'DELETE' }); toast('Gelöscht.', { kind: 'ok' }); load(); } catch (e) { toast(e.message, { kind: 'err', ms: 7000 }); }
    });
  };
  const load = async () => { items = (await api('/api/intern/medien' + (art ? '?art=' + art : ''))).items; paint(); };
  $$('[data-art]').forEach(b => b.onclick = () => go('/intern/medien' + (b.dataset.art ? '?art=' + b.dataset.art : ''), { replace: true }));
  $('#s').oninput = debounce(paint, 150);
  const dz = $('#dz');
  if (dz) {
    const up = async files => {
      const st = $('#up');
      for (const f of files) {
        st.innerHTML = `<p style="margin-bottom:12px"><span class="spinner"></span> ${esc(f.name)} wird hochgeladen …</p>`;
        try { const r = await api(`/api/intern/medien?name=${encodeURIComponent(f.name)}`, { method: 'POST', raw: f, headers: { 'Content-Type': f.type || 'application/octet-stream' } }); toast(r.vorhanden ? `${f.name} war bereits vorhanden.` : `${f.name} hochgeladen.`, { kind: 'ok' }); }
        catch (e) { toast(`${f.name}: ${e.message}`, { kind: 'err', ms: 7000 }); }
      }
      st.innerHTML = ''; load();
    };
    $('#f').onchange = e => up([...e.target.files]);
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); up([...e.dataTransfer.files]); };
  }
  await load();
}

/* ---------------- Benutzer ---------------- */
export async function benutzer(el) {
  const r = await api('/api/intern/benutzer');
  const roleOpts = cur => Object.entries(r.roles).map(([k, v]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
  const PERM = { kunden: 'Kunden', konfigurationen: 'Vorgänge', produkte: 'Produkte bearbeiten', freigabe: 'Freigeben', import: 'SAP-Import', medien: 'Medien', benutzer: 'Benutzer', einstellungen: 'Einstellungen', protokoll: 'Protokoll' };
  el.innerHTML = `${pageHead({ title: 'Benutzer & Rechte', lead: 'Wer darf was im Mitarbeiterbereich? Neue Kollegen erhalten ein Startpasswort, das sie bei der ersten Anmeldung ändern.', acts: `<button class="btn primary" id="neu">${icon('plus', 's')} Neuer Benutzer</button>` })}
    <div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Benutzername</th><th>Rolle</th><th>Letzte Anmeldung</th><th>Status</th><th></th></tr></thead><tbody>
    ${r.items.map(u => `<tr><td><b>${esc(u.name)}</b><div class="tiny muted">${esc(u.email || '')}</div></td><td class="mono">${esc(u.username)}</td><td>${esc((r.roles[u.role] || {}).name || u.role)}</td><td class="small">${u.last_login ? esc(relTime(u.last_login)) : 'noch nie'}</td><td>${u.active ? (u.must_change ? '<span class="badge gelb">Startpasswort</span>' : '<span class="badge gruen">aktiv</span>') : '<span class="badge grau">gesperrt</span>'}</td><td><button class="btn quiet sm" data-edit="${u.id}">${icon('edit', 's')} Bearbeiten</button></td></tr>`).join('')}
    </tbody></table></div>
    <div class="card box" style="margin-top:20px"><h2>Was dürfen die Rollen?</h2><div class="table-wrap"><table class="table"><thead><tr><th>Rolle</th>${Object.values(PERM).map(p => `<th class="small">${esc(p)}</th>`).join('')}</tr></thead><tbody>${Object.entries(r.roles).map(([k, v]) => `<tr><td><b>${esc(v.name)}</b></td>${Object.keys(PERM).map(p => `<td>${v.can.includes(p) ? icon('check') : '<span class="muted">–</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  const showPw = (u, pw) => openDialog({ title: 'Startpasswort', dismissable: false, body: `<p>Geben Sie dieses Passwort <b>${esc(u.name)}</b> persönlich weiter. Es wird nur jetzt angezeigt und muss bei der ersten Anmeldung geändert werden.</p><dl class="kv" style="margin:14px 0"><dt>Adresse</dt><dd>${esc(location.origin)}/intern</dd><dt>Benutzername</dt><dd class="mono"><b>${esc(u.username)}</b></dd></dl><div class="codebox">${esc(pw)}</div>`, foot: '<button class="btn primary" data-close>Fertig</button>', onClose: () => benutzer(el) });
  $('#neu').onclick = () => {
    const d = openDialog({ title: 'Neuer Benutzer', body: `<div class="grid2"><div class="field"><label for="nN">Name *</label><input id="nN" placeholder="Vorname Nachname"></div><div class="field"><label for="nU">Benutzername *</label><input id="nU" placeholder="z. B. m.mueller"></div><div class="field"><label for="nE">E-Mail</label><input id="nE" type="email"></div><div class="field"><label for="nR">Rolle</label><select id="nR" class="input">${roleOpts('vertrieb')}</select></div></div><div class="note err" id="nErr" hidden>${icon('warn')}<span></span></div>`, foot: '<button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="nOk">Anlegen</button>' });
    d.$('#nN').oninput = e => { const u = d.$('#nU'); if (!u.dataset.touched) { const p = e.target.value.trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').split(/\s+/); u.value = p.length > 1 ? `${p[0][0]}.${p[p.length - 1]}`.replace(/[^a-z0-9.\-_]/g, '') : p[0].replace(/[^a-z0-9.\-_]/g, ''); } };
    d.$('#nU').oninput = e => { e.target.dataset.touched = '1'; };
    d.$('#nOk').onclick = async () => {
      const u = { name: d.$('#nN').value.trim(), username: d.$('#nU').value.trim(), email: d.$('#nE').value.trim(), role: d.$('#nR').value };
      try { const res = await api('/api/intern/benutzer', { method: 'POST', body: u }); d.close(); showPw(u, res.startpasswort); }
      catch (e) { const er = d.$('#nErr'); er.hidden = false; $('span', er).textContent = e.message; }
    };
  };
  $$('[data-edit]').forEach(b => b.onclick = () => {
    const u = r.items.find(x => x.id === Number(b.dataset.edit));
    const d = openDialog({ title: esc(u.name), sub: 'Benutzername ' + esc(u.username), body: `<div class="grid2"><div class="field"><label for="eN">Name</label><input id="eN" value="${esc(u.name)}"></div><div class="field"><label for="eE">E-Mail</label><input id="eE" value="${esc(u.email || '')}"></div><div class="field"><label for="eR">Rolle</label><select id="eR" class="input">${roleOpts(u.role)}</select></div><div class="field"><label>Zugang</label><label class="check"><input type="checkbox" id="eA" ${u.active ? 'checked' : ''}> aktiv (darf sich anmelden)</label></div></div><div class="note err" id="eErr" hidden>${icon('warn')}<span></span></div>`,
      foot: `<button class="btn ghost" id="ePw">${icon('key', 's')} Neues Startpasswort</button><span style="flex:1"></span><button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="eOk">Speichern</button>` });
    const send = async extra => {
      try { const res = await api('/api/intern/benutzer/' + u.id, { method: 'PUT', body: { name: d.$('#eN').value.trim(), email: d.$('#eE').value.trim(), role: d.$('#eR').value, active: d.$('#eA').checked, ...extra } }); d.close(); if (res.startpasswort) showPw(u, res.startpasswort); else { toast('Gespeichert.', { kind: 'ok' }); benutzer(el); } }
      catch (e) { const er = d.$('#eErr'); er.hidden = false; $('span', er).textContent = e.message; }
    };
    d.$('#eOk').onclick = () => send({});
    d.$('#ePw').onclick = async () => { if (await confirmDialog({ title: 'Neues Startpasswort erzeugen?', text: 'Das bisherige Passwort wird ungültig und laufende Anmeldungen werden beendet.', ok: 'Erzeugen' })) send({ neuesPasswort: true }); };
  });
}

/* ---------------- Protokoll ---------------- */
const ACTION = {
  'anmeldung': 'Anmeldung', 'abmeldung': 'Abmeldung', 'produkt-angelegt': 'Produkt angelegt', 'entwurf-gespeichert': 'Entwurf gespeichert', 'freigabe': 'Produkt freigegeben', 'entwurf-verworfen': 'Entwurf verworfen', 'version-zurueckgeholt': 'Version zurückgeholt', 'produkt-status': 'Sichtbarkeit geändert',
  'import': 'SAP-Import', 'preisliste-geleert': 'Preisliste geleert', 'medium-hochgeladen': 'Datei hochgeladen', 'medium-geloescht': 'Datei gelöscht', 'benutzer-angelegt': 'Benutzer angelegt', 'benutzer-geaendert': 'Benutzer geändert',
  'kunde-angelegt': 'Kunde angelegt', 'kunde-geaendert': 'Kunde geändert', 'zugangscode': 'Zugangscode erzeugt', 'status': 'Status geändert', 'einstellungen': 'Einstellungen geändert', 'export': 'Export',
};
export async function protokoll(el) {
  el.innerHTML = `${pageHead({ title: 'Protokoll', lead: 'Wer hat wann was geändert? Alle wichtigen Aktionen werden hier festgehalten (die letzten 500 Einträge).' })}
    <div class="toolbar"><div class="search">${icon('search')}<input class="input" id="s" placeholder="Person, Aktion oder Objekt …"></div></div><div id="list"></div>`;
  const load = async (s = '') => {
    const r = await api('/api/intern/protokoll?suche=' + encodeURIComponent(s));
    $('#list').innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th>Zeitpunkt</th><th>Wer</th><th>Aktion</th><th>Objekt</th><th>Details</th></tr></thead><tbody>${r.items.map(a => `<tr><td class="small" style="white-space:nowrap">${esc(fmtDateTime(a.at))}</td><td>${esc(a.actor)}</td><td>${esc(ACTION[a.action] || a.action)}</td><td class="mono small">${esc(a.object || '')}</td><td class="tiny muted">${a.details ? esc(Object.entries(a.details).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')).slice(0, 220) : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Keine Einträge.</td></tr>'}</tbody></table></div>`;
  };
  $('#s').oninput = debounce(e => load(e.target.value), 250);
  await load();
}

/* ---------------- Einstellungen ---------------- */
export async function einstellungen(el) {
  const r = await api('/api/intern/einstellungen');
  const edit = can('einstellungen');
  const c = r.company || {}, sap = r.sap || {}, t = r.texte || {};
  const p = app.user.prefs || {};
  const f = (id, label, val, ph = '', help = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" value="${esc(val || '')}" placeholder="${esc(ph)}" ${edit ? '' : 'disabled'}>${help ? `<div class="help">${help}</div>` : ''}</div>`;
  el.innerHTML = `${pageHead({ title: 'Einstellungen' })}
    <div class="card box"><h2>Meine Anzeige</h2><div style="display:flex;gap:24px;flex-wrap:wrap">
      <label class="check"><input type="checkbox" id="pBig" ${p.grosseSchrift ? 'checked' : ''}> Große Schrift</label>
      <div class="field" style="margin:0;min-width:220px"><label for="pTheme">Farbschema</label><select id="pTheme" class="input">${[['', 'wie das System'], ['light', 'hell'], ['dark', 'dunkel']].map(([k, n]) => `<option value="${k}" ${(p.theme || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div></div>
    <div class="card box" style="margin-top:20px"><h2>Firma (erscheint in Exporten, E-Mails und im Fuß der Seiten)</h2><div class="grid2">
      ${f('cName', 'Firmenname', c.name)}${f('cMarke', 'Marke', c.marke)}${f('cStr', 'Straße', c.strasse)}${f('cOrt', 'PLZ Ort', c.ort)}${f('cTel', 'Telefon Vertrieb', c.telefon)}${f('cMail', 'E-Mail Vertrieb', c.email)}${f('cWeb', 'Webseite', c.web)}</div></div>
    <div class="card box" style="margin-top:20px"><h2>Texte für Kunden</h2><div class="grid2">
      <div class="field" style="grid-column:1/-1"><label for="tHin">Hinweis unter dem Preis im Konfigurator</label><input id="tHin" value="${esc(t.preisHinweis || '')}" placeholder="z. B. Unverbindliche Preisempfehlung zzgl. MwSt. und Fracht." ${edit ? '' : 'disabled'}></div>
      <div class="field" style="grid-column:1/-1"><label for="tDank">Bestätigung nach dem Übermitteln</label><textarea id="tDank" rows="3" ${edit ? '' : 'disabled'} placeholder="z. B. Vielen Dank! Wir melden uns innerhalb von zwei Werktagen mit einem Angebot.">${esc(t.dank || '')}</textarea></div></div></div>
    <div class="card box" style="margin-top:20px"><h2>SAP-Anbindung (IDoc-Export)</h2><p class="muted" style="margin-bottom:12px">Diese Angaben stehen im Kopf jeder IDoc-Datei (ORDERS05). Bitte mit der SAP-Basis abstimmen.</p><div class="grid3">
      ${f('sSnd', 'Absender (SNDPRN)', sap.sender, 'SKPLATTFORM')}${f('sRcv', 'Empfänger (RCVPRN)', sap.receiver, 'SAPERP')}${f('sDoc', 'Basistyp', sap.docType, 'ORDERS05')}${f('sMes', 'Nachrichtentyp', sap.mesType, 'ORDERS')}${f('sOrg', 'Verkaufsorganisation (VKORG)', sap.vkorg, 'z. B. 1000')}${f('sWeg', 'Vertriebsweg (VTWEG)', sap.vtweg, 'z. B. 10')}${f('sSp', 'Sparte (SPART)', sap.spart, 'z. B. 00')}${f('sArt', 'Auftragsart (AUART)', sap.auart, 'z. B. AG (Angebot)')}</div>
      ${f('sHin', 'Notiz', sap.hinweis)}</div>
    ${edit ? `<div style="margin-top:18px"><button class="btn primary lg" id="save">${icon('save', 's')} Einstellungen speichern</button></div>` : '<p class="muted" style="margin-top:14px">Firmen- und SAP-Einstellungen ändert die Verwaltung.</p>'}`;
  $('#pBig').onchange = e => savePref('grosseSchrift', e.target.checked).then(() => { const b = $('#prefBig'); if (b) b.checked = e.target.checked; });
  $('#pTheme').onchange = e => { savePref('theme', e.target.value); if (!e.target.value) delete document.documentElement.dataset.theme; };
  const s = $('#save'); if (!s) return;
  s.onclick = async () => {
    const v = id => $('#' + id).value.trim();
    try {
      await api('/api/intern/einstellungen', { method: 'PUT', body: {
        company: { ...c, name: v('cName'), marke: v('cMarke'), strasse: v('cStr'), ort: v('cOrt'), telefon: v('cTel'), email: v('cMail'), web: v('cWeb') },
        texte: { ...t, preisHinweis: v('tHin'), dank: v('tDank') },
        sap: { ...sap, sender: v('sSnd'), receiver: v('sRcv'), docType: v('sDoc'), mesType: v('sMes'), vkorg: v('sOrg'), vtweg: v('sWeg'), spart: v('sSp'), auart: v('sArt'), hinweis: v('sHin') },
      } });
      toast('Einstellungen gespeichert.', { kind: 'ok' });
    } catch (e) { toast(e.message, { kind: 'err' }); }
  };
}
