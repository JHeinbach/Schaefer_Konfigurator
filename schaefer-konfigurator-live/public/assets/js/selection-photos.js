/* =====================================================================
   Originalabbildungen für die Ausstattungswahl
   Inhalt: Geprüfte Zuordnung der Herstellerbilder, Vorrang gepflegter Fotos,
   sichere Bildadressen und neutrale Darstellung bei fehlendem Bild.
   Quellen und Originalmaße: /assets/img/auswahl/quellen.json.
   Produktbeispiele zeigen die Originalfarbe; die konkrete Auswahl zeigt 3D.
   ===================================================================== */
const F = name => name ? `/assets/img/auswahl/${name}.webp` : '';
const existing = name => `/assets/img/fotos/${name}.webp`;
export const PHOTO_NOTE = 'Produktbeispiele. Ihre gewählten Maße, Farben und die Zusammenstellung sehen Sie in der 3D-Ansicht.';

export function photoUrl(value) {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  if (/^\/(?!\/)/.test(url) || /^https?:\/\//i.test(url) || /^data:image\/(?:png|jpeg|webp);base64,/i.test(url)) return url;
  return '';
}

const RACK = {
  roof: { entry: 'dach-kabeleinfuehrung', closed: 'dach-geschlossen', closedRaised: 'dach-erhoeht' },
  base: { feet: 'stellfuss', plinth: 'sockel-geschlossen', plinthVent: 'sockel-belueftet', plinth200: 'sockel-geschlossen', plinth200Vent: 'sockel-200-belueftet', castors: 'lenkrollen', wall: 'wandmontage', rubber: 'gummifuesse' },
  lock: { eBasic: 'elock-basic', eStandalone: 'elock-standalone', eWired: 'elock-wired', eWireless: 'elock-wireless' },
  cooling: { roof2: 'dachluefter', roof4: 'dachluefter', roof6: 'dachluefter', filter: 'filterluefter', filterL: 'filterluefter', ntFan: 'nt-luefter', slotIn: 'slot-in', sideCooler: 'sidecooler', backCooler: 'backcooler', wallCooler: 'wallcooler', dlc: 'dlc' },
  ntVariant: { std: 'nt-standard', flat: 'nt-flatpack', '3part': 'nt-dreiteilig', mini: 'nt-mini', slim: 'nt-slim' },
};
export function rackOptionPhoto(state, key, value) {
  if (key === 'lock' && state.series === 'nt') return value === 'cyl' ? F('nt-zylindergriff') : value === 'std' ? F('nt-standard') : '';
  if (key === 'lock' && ['std', 'cyl'].includes(value)) return F('rack-schwenkgriff');
  if (key === 'base' && state.series === 'px' && value === 'plinth') return F('px-sockel');
  if (['doorFront', 'doorRear', 'pxType', 'doorStyle'].includes(key)) {
    const door = key === 'doorStyle' ? state.doorRear : value;
    if (key === 'doorStyle' && value === 'double' && state.series !== 'px') return F('tuer-doppelt');
    if (state.series === 'nt') return F('nt-mini');
    const names = state.series === 'px' ? { glass: 'px-glas', perf: 'px-perforiert', steel: 'px-stahl', backwall: 'px-rueckwand', wall: 'px-rueckwand' } : { glass: 'tuer-glas', perf: 'tuer-perforiert', steel: 'tuer-stahl', backwall: 'seitenwand' };
    return F(names[door]);
  }
  if (key === 'type') { const photo = ({ network: 'rack-netzwerk', server: 'rack-server', colo2: 'rack-colocation', colo3: 'rack-colocation' })[value]; return photo ? existing(photo) : ''; }
  return F(RACK[key]?.[value]);
}

const FS = {
  schloss: { zylinder: 'fs-zylinder', code: 'fs-code', rfid: 'fs-rfid' },
  front: { offen: 'fs-offen', vollblech: 'fs-vollblech', sichtfenster: 'fs-sichtfenster' },
  schubladen: { eco1: 'fs-ecoschub-1', eco3: 'fs-ecoschub-3', fs100: 'fs-schublade-100', fs200: 'fs-schublade-200' },
};
export function characteristicPhoto(definition, key, value) {
  const ch = definition?.characteristics?.find(c => c.id === key);
  const v = ch?.values?.find(v => String(v.id) === String(value));
  const own = photoUrl(v?.image);
  if (own) return own;
  const id = definition?.id;
  if (['fs-serie', 'fs-material'].includes(id)) return F(FS[key]?.[value]);
  if (id === 'spind') {
    if (key === 'unterbau') return ({ sockel: existing('spind-sockel'), sitzbank: existing('spind-sitzbank') })[value] || '';
    if (key === 'verschluss') return F(({ zylinder: 'spind-zylinder', drehriegel: 'spind-drehriegel', sicherheitsdrehriegel: 'spind-sicherheitsdrehriegel' })[value]);
  }
  return '';
}

const ARTICLES = {
  roofClosed: 'dach-geschlossen', roofEntry: 'dach-kabeleinfuehrung', roofFans: 'dachluefter', sidePanels: 'seitenwand', plinth: 'sockel-geschlossen', plinthVent: 'sockel-belueftet', plinth200: 'sockel-geschlossen', plinth200Vent: 'sockel-200-belueftet', castors: 'lenkrollen', feet: 'stellfuss', rubberFeet: 'gummifuesse', filterFanS: 'filterluefter', filterFanL: 'filterluefter', ntFan: 'nt-luefter', slotIn: 'slot-in', sideCooler: 'sidecooler', sideCoolerDX: 'sidecooler-dx', backCooler: 'backcooler', wallCooler: 'wallcooler', manifold: 'manifold', ivu: 'ivu', light: 'licht',
  'dev:blank': 'blindplatte', 'dev:blank2': 'blindplatte', 'dev:blank3': 'blindplatte', 'dev:blank5': 'blindplatte-5he', 'dev:brushPanel': 'kabeleinfuehrung', 'dev:cable': 'rangierpanel', 'dev:drawer1': 'schublade', 'dev:drawer2': 'schublade', 'dev:fanCtrl': 'lueftersteuerung', 'dev:shelf': 'fachboden', 'dev:shelfPull': 'fachboden-auszug', 'dev:shelfPull2': 'schwerlast-auszug', 'dev:hcm1': 'kabelmanager', 'dev:hcm2': 'kabelmanager',
};
const ARTICLE_IDS = {
  '506790200': 'anreihsatz', '506790100': 'anreihsatz', '506007000': 'kabelwanne', '506008000': 'kabelwanne',
  '506015000': 'kabelrangierbuegel', '506016000': 'kabelrangierbuegel', '506017000': 'kabelrangierbuegel',
  '7979200': 'buerstenpanel', '7998000': 'klettbinder', '7777200': 'gleitschienen', '7777210': 'gleitschienen',
  '7100010': 'nt-zylindergriff', '7100900': 'wandmontage', '7719400': 'nt-einzelluefter',
  '6670500': '19-luefterregler', '6670520': '19-lueftereinschub',
  '6750500': 'fachboden-auszug', '6796000': 'schwerlast-auszug', '7978400': 'blindplatte',
  '507976000': 'blindplatte-snap', '507976500': 'blindplatte-snap', '507977000': 'blindplatte-snap', '507976800': 'blindplatte-5he',
};
const ARTICLE_NAMES = [
  [/^C-Profilschienen /, 'c-profil'], [/^Systemstreben 75 /, 'systemstreben'], [/^Kabelrinne vertikal /, 'kabelrinne'],
  [/^19"-Lochwinkel |^PX 19"-Lochwinkel /, '19-profil'], [/^Erdungsset /, 'erdung'],
  [/^Kabelführungsbügel Kunststoff T120/, 'kabelbuegel-gross'], [/^Kabelführungsbügel Kunststoff T80/, 'kabelbuegel'],
];
export function rackArticlePhoto(product) {
  if (!product) return '';
  const own = photoUrl(product.image); if (own) return own;
  const exact = ARTICLE_IDS[product.id]; if (exact) return F(exact);
  if (product.model === 'plinth' && product.fits?.series?.includes('px')) return F('px-sockel');
  if (['shelf1', 'shelf2'].includes(product.device)) return F('fachboden');
  if (product.device === 'shelf') return F('fachboden-tief');
  if (product.device === 'fanCtrl') return F('19-luefterregler');
  return F(ARTICLES[product.model || (product.device ? 'dev:' + product.device : '')] || ARTICLE_NAMES.find(([re]) => re.test(product.name || ''))?.[1]);
}

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function selectionPhotoHtml(url, alt = '', empty = 'Keine Produktabbildung') {
  const src = photoUrl(url);
  return src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="photo-missing" hidden>Keine Produktabbildung</span>` : `<span class="photo-missing">${esc(empty)}</span>`;
}
