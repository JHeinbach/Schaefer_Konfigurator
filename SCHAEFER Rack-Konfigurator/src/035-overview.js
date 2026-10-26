/* =====================================================================
   Teil 3a – Produktübersicht (Startseite) & Navigation
   ===================================================================== */
const SERIES_START = { is1: 'default', is1ip54: 'industry', px: 'smb', nt: 'office' };
const PRESET_TEXT = {
  office: { text: 'Wandverteiler für Etage oder Büro mit Patchfeldern, Switches und Steckdosenleiste.', tags: ['NT Box', '12 HE', 'Wand'] },
  smb: { text: 'Kompakter Serverraum: Netzwerk, Server, Storage und USV in einem belüfteten Schrank.', tags: ['PX Rack', '43 HE', 'A/B-Strom'] },
  dc: { text: 'Zwei Reihen mit je vier IS-1 und Kaltgangeinhausung – effizient bis 10 kW je Schrank.', tags: ['8 × IS-1', 'Kaltgang', 'e-lock'] },
  colo: { text: 'Colocation mit zwei getrennt verschließbaren Abteilen und autarkem e-lock.', tags: ['IS-1', '2 Abteile', '47 HE'] },
  industry: { text: 'Staub- und spritzwassergeschützt für Produktionshallen, mit Filterlüfter.', tags: ['IP54', 'Filterlüfter', 'Sockel'] },
  hpc: { text: 'GPU-Cluster mit Direct Liquid Cooling, Managed-PDUs und Brandfrüherkennung.', tags: ['DLC', '17 kW', 'zweiflügelig'] },
};

function startState(key) { return key === 'default' ? clone(DEFAULT_STATE) : { ...clone(PRESETS[key].state), preset: key }; }

function seriesFromPrice(id) {
  const S = SERIES[id];
  const s = normalize({ ...clone(DEFAULT_STATE), series: id, width: S.widths[0], depth: S.depths[0], he: S.hes[0], devices: [],
    doorFront: S.frontDoors.includes('steel') ? 'steel' : S.frontDoors[0], doorRear: S.rearDoors.includes('steel') ? 'steel' : S.rearDoors[0] });
  return rackPrice(s);
}

const thumbCache = new Map();
function queueThumbs() {
  const jobs = [];
  document.querySelectorAll('img[data-thumb]').forEach(img => {
    const key = img.dataset.thumb;
    if (thumbCache.has(key)) { img.src = thumbCache.get(key); img.parentElement.querySelector('.shimmer')?.remove(); return; }
    jobs.push(img);
  });
  const run = () => {
    const img = jobs.shift(); if (!img) return;
    const key = img.dataset.thumb;
    if (!thumbCache.has(key)) {
      const [kind, id] = key.split(':');
      const st = normalize(kind === 'series' ? startState(SERIES_START[id]) : startState(id));
      const opts = kind === 'hero' ? { w: 1100, h: 1100 } : kind === 'series' ? { w: 560, h: 620 } : { w: 360, h: 460 };
      try { thumbCache.set(key, Scene3D.thumbnail(st, opts)); } catch (e) { console.warn(e); }
    }
    document.querySelectorAll(`img[data-thumb="${key}"]`).forEach(el => { el.src = thumbCache.get(key) || ''; el.parentElement.querySelector('.shimmer')?.remove(); });
    setTimeout(run, 16);
  };
  setTimeout(run, 60);
}

function renderOverview() {
  const series = Object.values(SERIES);
  const check = I('check');
  const yes = t => `<span class="yes">✓ ${t}</span>`;
  const rows = [
    ['Einsatzbereich', S => S.tagline],
    ['Höheneinheiten', S => S.hes.filter(h => !S.projectHes.includes(h)).join(' / ') + ' HE' + (S.projectHes.length ? ` · ${S.projectHes.join('/')} HE Projekt` : '')],
    ['Außenhöhe', S => S.heightMm ? S.hes.map(h => fmtNum(S.heightMm[h])).join(' / ') + ' mm' : '6 HE ≈ 359 mm bis 21 HE ≈ 1.025 mm'],
    ['Breite', S => S.widths.map(v => fmtNum(v)).join(' / ') + ' mm'],
    ['Tiefe', S => S.depths.map(v => fmtNum(v)).join(' / ') + ' mm'],
    ['Statische Traglast', S => S.loadKg ? `${fmtNum(S.loadKg)} kg` : 'abhängig von Wand und Befestigung'],
    ['Schutzart', S => S.ip],
    ['Farben', S => S.colors.map(c => COLORS[c].ral).join(', ')],
    ['Fronttüren', S => S.frontDoors.map(d => DOORS[d].name).join(', ')],
    ['Rücktür', S => S.rearDoors.map(d => DOORS[d].name).join(', ')],
    ['Zweiflügelige Türen', S => S.doubleDoor ? yes('800 mm, ab 43 HE') : '<span class="no">–</span>'],
    ['Colocation-Abteile', S => S.compartments ? yes('2 oder 3 Abteile') : '<span class="no">–</span>'],
    ['Öffnungswinkel', S => S.openAngle],
    ['Kühloptionen', S => S.cooling.map(c => COOLING[c].name).join(', ')],
    ['Anreihbar / Einhausung', S => S.bayable ? (S.containment ? yes('Anreihung + Gangeinhausung') : yes('Anreihung')) : '<span class="no">–</span>'],
    ['Lieferform', S => S.delivery],
    ['Richtpreis', S => `ab <b class="num">${fmtEUR(seriesFromPrice(S.id))}</b> netto`],
  ];
  const comp = [
    { icon: 'bolt', title: 'Stromverteilung', text: 'xFlex Rack PDU mit hot-swap-fähiger Kommunikationskarte, bis 32 Sensoren je PDU.',
      items: [['Basic, Metered, Monitored, Switched, Managed', 'Von reiner Verteilung bis Schalten je Steckdose'], ['1~ 16 A bis 3~ 32 A', '3,7 kW bis 22 kW je Einspeisung'], ['C13, C19 und Schuko', '0 HE vertikal oder 19" horizontal, A/B-redundant']] },
    { icon: 'dc', title: 'Klimatisierung', text: 'Vom passiv belüfteten Schrank bis zur Flüssigkühlung für Hochleistungs-IT.',
      items: [['Perforierte Türen, 81 % frei', 'Horizontale Durchlüftung'], ['Dachlüfter und Filterlüfter IP54', 'Bis ca. 4 kW je Schrank'], ['Kalt-/Warmgangeinhausung', 'Bis 10 kW je Schrank'], ['Direct Liquid Cooling / ProtectaCool', 'Bis 150 kW je Schrank']] },
    { icon: 'shield', title: 'Zutritt & Brandschutz', text: 'Mechanisch oder elektronisch, bis auf Schrankebene protokolliert.',
      items: [['Schwenkhebel & Profilhalbzylinder', 'DIN 18252 / EN 1303, schließanlagenfähig'], ['iQdata e-lock Basic bis Wireless', 'Web-Verwaltung und Zutrittsprotokoll'], ['Brandfrüherkennung mit Löschung', 'Ansaugrauchmelder und Gaslöschung']] },
    { icon: 'info', title: 'Monitoring', text: 'Umgebungsüberwachung mit offener Architektur für Drittsysteme.',
      items: [['RMS 442 und RMS 842+', 'Basiseinheiten, erweiterbar'], ['Temperatur, Feuchte, Tür', 'Grundausstattung jedes Schranks'], ['Leckage, Rauch, Erschütterung, PIR', 'Für kritische Umgebungen']] },
    { icon: 'fill', title: 'Innenausbau', text: 'Verzinkter Innenausbau im 25-mm-Raster, 19"-Ebenen stufenlos versetzbar.',
      items: [['Fachböden fest und ausziehbar', 'Für Nicht-19"-Geräte'], ['Blindplatten & Kabelmanagement', 'Saubere Luftführung und Kabelwege'], ['Sockel, Füße, Lenkrollen', 'Fest oder mobil aufgestellt']] },
    { icon: 'file', title: 'Lieferung & Service', text: 'Schränke kommen aufrecht und vollständig montiert auf Palette.',
      items: [['Standard: 5–10 Arbeitstage', 'Lagerkonfigurationen'], ['Konfiguriert: 10–15 Arbeitstage', 'Mit Zubehör und Optionen'], ['Projekt: 30–40 Arbeitstage', 'Einhausung, DLC, Sondermaße']] },
  ];
  $('#overview').innerHTML = `
  <nav class="ov-subnav" aria-label="Abschnitte"><div class="ov-subnav-in">
    <a href="#ov-series" data-act="scrollTo" data-arg="ov-series">Baureihen</a><a href="#ov-compare" data-act="scrollTo" data-arg="ov-compare">Vergleich</a>
    <a href="#ov-usecases" data-act="scrollTo" data-arg="ov-usecases">Anwendungsfälle</a><a href="#ov-components" data-act="scrollTo" data-arg="ov-components">Systemkomponenten</a>
    <span class="grow"></span><button class="btn sm primary" data-act="viewTab" data-arg="config">Konfigurator öffnen →</button></div></nav>
  <div class="ov-wrap">
    <section class="ov-hero">
      <div>
        <div class="ov-eyebrow">${I('cube')} 3D-Konfigurator für IT-Schranksysteme</div>
        <h1>Server- und Netzwerkschränke in wenigen Minuten planen.</h1>
        <p class="ov-lead">Baureihe wählen, ausstatten und bestücken – mit Live-Prüfung von Traglast, Strom und Kühlung, Richtpreis und Stückliste für Ihre Anfrage.</p>
        <div class="ov-cta"><button class="btn primary" data-act="viewTab" data-arg="config">${I('cube')} Konfiguration starten</button><button class="btn" data-act="scrollTo" data-arg="ov-series">Baureihen ansehen</button></div>
        <div class="ov-steps">
          <div class="ov-step"><b>01</b><span>Baureihe oder fertige Vorlage wählen</span></div>
          <div class="ov-step"><b>02</b><span>Maße, Türen, Klima und Strom festlegen, Geräte platzieren</span></div>
          <div class="ov-step"><b>03</b><span>Stückliste prüfen, als PDF sichern oder Angebot anfragen</span></div>
        </div>
      </div>
      <div class="ov-hero-img"><div class="shimmer"></div><img data-thumb="hero:dc" alt="3D-Ansicht: Zwei Schrankreihen mit Kaltgangeinhausung">
        <div class="ov-hero-badge glass"><b>Rechenzentrum</b>8 × IS-1 mit Kaltgangeinhausung</div></div>
    </section>
  </div>

  <section class="ov-section" id="ov-series"><div class="ov-wrap">
    <h2>Baureihen</h2>
    <p class="ov-sub">Vier Schrankfamilien vom Wandverteiler bis zum Rechenzentrumsrack. Jede Karte startet den Konfigurator mit einer passenden Grundausstattung.</p>
    <div class="series-grid">${series.map(S => `
      <article class="s-card">
        <div class="s-img"><div class="shimmer"></div><img data-thumb="series:${S.id}" alt="3D-Ansicht ${esc(S.name)}"><span class="tag">${S.ip}</span></div>
        <div class="s-body">
          <div><h3>${S.name}</h3></div>
          <p>${S.tagline}</p>
          <dl class="s-specs">
            <dt>Höhe</dt><dd>${S.hes[0]}–${S.hes[S.hes.length - 1]} HE</dd>
            <dt>Breite</dt><dd>${S.widths.map(v => fmtNum(v)).join(' / ')} mm</dd>
            <dt>Tiefe</dt><dd>${fmtNum(S.depths[0])}–${fmtNum(S.depths[S.depths.length - 1])} mm</dd>
            <dt>Traglast</dt><dd>${S.loadKg ? fmtNum(S.loadKg) + ' kg' : 'Wand/Stand'}</dd>
            <dt>Farben</dt><dd>RAL ${S.colors.join(' / ')}</dd>
          </dl>
          <div class="s-price"><small>Richtpreis ab</small><b>${fmtEUR(seriesFromPrice(S.id))}</b></div>
          <div class="s-actions"><button class="btn primary" data-act="startSeries" data-arg="${S.id}">${S.short} konfigurieren</button></div>
        </div>
      </article>`).join('')}</div>
  </div></section>

  <section class="ov-section" id="ov-compare"><div class="ov-wrap">
    <h2>Technischer Vergleich</h2>
    <p class="ov-sub">Die wichtigsten Daten nebeneinander – nach Herstellerangaben, Stand ${BRAND.dataDate}.</p>
    <div class="cmp-wrap"><table class="cmp">
      <thead><tr><th></th>${series.map(S => `<th>${S.name}<small>${S.family}</small></th>`).join('')}</tr></thead>
      <tbody>${rows.map(([label, fn]) => `<tr><th scope="row">${label}</th>${series.map(S => `<td>${fn(S)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
  </div></section>

  <section class="ov-section" id="ov-usecases"><div class="ov-wrap">
    <h2>Anwendungsfälle</h2>
    <p class="ov-sub">Geprüfte Vorlagen als Ausgangspunkt – vollständig ausgestattet und bestückt. Jede Vorlage lässt sich frei anpassen.</p>
    <div class="uc-grid">${Object.entries(PRESETS).map(([k, p]) => {
      const st = normalize(startState(k)), m = metrics(st), b = bom(st);
      return `<button class="uc-card" data-act="startPreset" data-arg="${k}">
        <div class="uc-img"><div class="shimmer"></div><img data-thumb="preset:${k}" alt=""></div>
        <div class="uc-body"><h3>${I(p.icon)}${p.name}</h3><p>${PRESET_TEXT[k].text}</p>
          <div class="uc-meta">${PRESET_TEXT[k].tags.map(t => `<span class="tag">${t}</span>`).join('')}</div>
          <span class="uc-link">${m.racks > 1 ? m.racks + ' Schränke · ' : ''}ab ${fmtEUR(b.netAfter)} netto →</span></div></button>`;
    }).join('')}</div>
  </div></section>

  <section class="ov-section" id="ov-components"><div class="ov-wrap">
    <h2>Systemkomponenten</h2>
    <p class="ov-sub">Alles, was zu einem betriebsbereiten Schrank gehört – im Konfigurator direkt wählbar und in der Stückliste enthalten.</p>
    <div class="comp-grid">${comp.map(c => `<div class="comp-card"><div class="comp-ico">${I(c.icon)}</div><h3>${c.title}</h3><p>${c.text}</p>
      <ul>${c.items.map(([a, b2]) => `<li>${check}<span>${a}<small>${b2}</small></span></li>`).join('')}</ul></div>`).join('')}</div>
    <div class="ov-band"><div><h2>Bereit für Ihre Konfiguration?</h2><p>In wenigen Schritten zum geprüften Schrank mit Stückliste – als PDF, teilbarer Link oder direkte Angebotsanfrage.</p></div>
      <button class="btn primary" data-act="viewTab" data-arg="config">${I('cube')} Konfigurator öffnen</button></div>
    <footer class="ov-foot"><span>Unverbindliche Netto-Richtpreise. Technische Daten nach öffentlich verfügbaren Herstellerangaben (Stand ${BRAND.dataDate}); Produkt- und Markennamen gehören ihren Inhabern.</span>
      <a href="#" data-act="openInfo">Datengrundlage &amp; Hinweise</a></footer>
  </div></section>`;
}

function renderTbNav() {
  $('#tbNav').innerHTML = `<button class="${ui.view === 'overview' ? 'on' : ''}" data-act="viewTab" data-arg="overview">${I('grid')}<span class="lbl-long">Produkte</span></button><button class="${ui.view === 'config' ? 'on' : ''}" data-act="viewTab" data-arg="config">${I('cube')}<span class="lbl-long">Konfigurator</span></button>`;
  $('#btnSummary').innerHTML = ui.view === 'config' ? `${I('send')}<span>Anfrage</span>` : `${I('cube')}<span>Konfigurieren</span>`;
}

function setView(v, { initial = false } = {}) {
  ui.view = v;
  document.body.dataset.view = v;
  renderTbNav();
  if (v === 'config') {
    requestAnimationFrame(() => { Scene3D.resize(); if (!initial) Scene3D.fit(0); });
    syncHash();
  } else {
    queueThumbs();
    if (!initial) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  }
  if (!initial) window.scrollTo(0, 0);
}

function loadPreset(key) {
  const p = PRESETS[key];
  ui.selected = null; ui.insertAt = null; ui.open = 'series'; ui.visited = new Set(['series']);
  hist.past.push(state); hist.future = [];
  state = normalize({ ...clone(p.state), preset: key });
  renderAll({ refit: true });
  toast(`Vorlage „${p.name}“ geladen`);
}

function startSeries(id) {
  ui.selected = null; ui.insertAt = null; ui.open = 'dims'; ui.visited = new Set(['series', 'dims']);
  hist.past.push(state); hist.future = [];
  state = normalize(startState(SERIES_START[id]));
  state.preset = null;
  setView('config');
  renderAll({ refit: true });
  toast(`${SERIES[id].name} geladen – jetzt Maße festlegen`);
}
