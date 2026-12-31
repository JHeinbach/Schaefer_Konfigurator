/* =====================================================================
   Prüfregeln: Betriebsgrenzen der Kühlung und Steuergeräte für den Zutritt
   ---------------------------------------------------------------------
   betriebsgrenzen   Vorlauf, Rücklauf und Zuluft gegen die Grenzen aus Katalog und Anleitung (werkzeug/bau/kuehldaten.js)
   zutritt           Steuergeräte zu elektronischen Griffen (zutritt() in werkzeug/bau/auslegung.js)
   ===================================================================== */
import { zutritt } from '../../../werkzeug/bau/auslegung.js';
import { grenzenPruefen, kuehler, taupunkt, vorlaufHoechstens } from '../../../werkzeug/bau/kuehldaten.js';
import { annahmenVon } from '../modell.js';
import { bewertung } from '../produkte.js';
import { REGELN } from '../pruefung.js';
import { kaelteanlage } from '../strom/verbraucher.js';
import { aufzaehlen, de, hinweis } from './hinweis.js';
import { lageVon } from './lage.js';

export const VORLAUF = 18;       // Vorgabe wie im Bereich Strom
const SPREIZUNG = 6;      // Katalog IT Cooling S. 69: Wasser 24/18 °C
const grad = v => `${de(v, 1)} °C`;

/** Alle Kühler des Raums mit eigenen Grenzen: in Reihen und frei gestellt */
function kuehlerIn(raum, l) {
  const aus = [];
  if (l.kuehler) {
    const id = `sidecooler-${raum.w.kuehlerart}`;
    aus.push({ name: l.kuehler === 1 ? 'Der SideCooler in den Reihen' : 'Die SideCooler in den Reihen', daten: kuehler(id, { hoehe: l.w.hoehe, tiefe: l.w.tiefe, kw: 25 }) });
  }
  for (const d of l.dinge) if (d.objekt?.produkt?.startsWith('sidecooler-')) aus.push({ name: d.name, daten: kuehler(d.objekt.produkt, d.werte), ziel: { art: 'objekt', id: d.id } });
  return aus.filter(k => k.daten);
}

function betriebsgrenzen(p, raum, l) {
  const geraete = kuehlerIn(raum, l);
  if (!geraete.length) return [];
  const vorlauf = raum.strom?.energie?.vorlauf ?? VORLAUF;
  const zuluft = annahmenVon(p).zuluft;
  const aus = [];
  const wasser = geraete.filter(k => k.daten.art === 'wasser');
  const rechnung = [['Zuluft', grad(zuluft)], ...(wasser.length ? [['Vorlauf', grad(vorlauf)], ['Rücklauf', `${de(vorlauf, 1)} + ${SPREIZUNG} = ${grad(vorlauf + SPREIZUNG)}`]] : [])];
  const setzen = {
    zuluft: wert => ({ titel: `Zuluft auf ${grad(wert)}`, befehl: 'klima.uebernehmen', args: { raum: raum.id, zuluft: wert } }),
    vorlauf: wert => ({ titel: `Vorlauf auf ${grad(wert)}`, befehl: 'strom.energie', args: { raum: raum.id, vorlauf: wert } }),
  };

  // Zuluft: jede Bauart hat ihren Bereich, das strengste Gerät zählt
  const luft = geraete.filter(k => grenzenPruefen(k.daten, { luftAus: zuluft }).length);
  const [von, bis] = [Math.max(...geraete.map(k => k.daten.zuluft?.[0] ?? -99)), Math.min(...geraete.map(k => k.daten.zuluft?.[1] ?? 99))];
  if (luft.length) {
    const wert = zuluft < von ? von : bis;
    aus.push(hinweis('betriebsgrenzen', 'warnung', 'Zuluft außerhalb der Betriebsgrenzen', {
      id: 'betriebsgrenzen-zuluft', wert: grad(zuluft), text: `${luft[0].name}: ${grenzenPruefen(luft[0].daten, { luftAus: zuluft }).join(' ')}`, ziel: luft[0].ziel || null,
      vorschlag: von <= bis ? setzen.zuluft(wert) : null, rechnung: [...rechnung, ['Zulässige Zuluft', `${de(von)} bis ${grad(bis)}`]],
    }));
  }

  if (wasser.length) {
    const eng = wasser.filter(k => grenzenPruefen(k.daten, { wasserEin: vorlauf }).length)[0];
    if (eng) aus.push(hinweis('betriebsgrenzen', 'warnung', 'Vorlauf außerhalb der Betriebsgrenzen', { id: 'betriebsgrenzen-vorlauf', wert: grad(vorlauf), text: `${eng.name}: ${grenzenPruefen(eng.daten, { wasserEin: vorlauf }).join(' ')}`, vorschlag: setzen.vorlauf(VORLAUF), rechnung }));

    // Der Katalog verlangt höchstens 8 g Wasser je kg Luft. Darunter bleibt der Kühler nur trocken, wenn der Vorlauf über dem Taupunkt liegt
    const feucht = wasser.find(k => k.daten.feuchte && vorlauf < taupunkt(k.daten.feuchte));
    if (feucht) {
      const punkt = taupunkt(feucht.daten.feuchte);
      aus.push(hinweis('betriebsgrenzen', 'info', 'Kondensat am Kühler möglich', {
        id: 'betriebsgrenzen-kondensat', wert: grad(vorlauf), text: `Bei der höchsten zulässigen Luftfeuchte liegt der Taupunkt bei ${grad(punkt)}. Ist der Vorlauf kälter, schlägt sich Wasser am Kühler nieder.`,
        vorschlag: setzen.vorlauf(Math.ceil(punkt)), rechnung: [...rechnung, ['Höchste Luftfeuchte', `${de(feucht.daten.feuchte)} g je kg Luft`], ['Taupunkt', grad(punkt)]],
      }));
    }

    // Kälter als Vorlauf und Abstand am Wärmeübertrager kann die Zuluft nicht werden
    const abstand = Math.min(...wasser.map(k => k.daten.luftAusNenn - k.daten.wasserEin).filter(Number.isFinite));
    if (Number.isFinite(abstand) && zuluft < vorlauf + abstand - 0.05) {
      const passend = Math.max(von, Math.ceil(vorlauf + abstand));
      aus.push(hinweis('betriebsgrenzen', 'info', 'Zuluft kälter als mit diesem Wasser möglich', {
        id: 'betriebsgrenzen-abstand', wert: grad(zuluft), text: `Mit ${grad(vorlauf)} Vorlauf erreicht der SideCooler etwa ${grad(vorlauf + abstand)} Zuluft, geplant sind ${grad(zuluft)}.`,
        vorschlag: passend <= bis ? setzen.zuluft(passend) : null, rechnung: [...rechnung, ['Abstand zwischen Vorlauf und Zuluft', `${de(abstand, 1)} K`], ['Mögliche Zuluft', grad(vorlauf + abstand)]],
      }));
    }

    const anlage = kaelteanlage(p, raum);
    const warm = anlage.liste.find(g => g.daten && grenzenPruefen(g.daten, { ruecklauf: vorlauf + SPREIZUNG, wasserEin: vorlauf }).length);
    if (warm) {
      const hoechstens = vorlaufHoechstens(warm.daten, SPREIZUNG) ?? warm.daten.vorlauf?.[1];
      aus.push(hinweis('betriebsgrenzen', 'warnung', 'Kaltwasser zu warm für den Kaltwassersatz', {
        id: 'betriebsgrenzen-kws', wert: grad(vorlauf + SPREIZUNG), text: grenzenPruefen(warm.daten, { ruecklauf: vorlauf + SPREIZUNG, wasserEin: vorlauf }).join(' '), ziel: anlage.geplant ? { art: 'objekt', id: warm.id } : null,
        vorschlag: hoechstens ? setzen.vorlauf(hoechstens) : null, rechnung: [...rechnung, ...(warm.daten.einHoechstens ? [['Rücklauf höchstens', grad(warm.daten.einHoechstens)]] : []), ...(hoechstens ? [['Vorlauf höchstens', grad(hoechstens)]] : [])],
      }));
    }
  }
  if (aus.length) return aus;
  return [hinweis('betriebsgrenzen', 'ok', 'Betriebsgrenzen der Kühlung', { wert: 'eingehalten', text: `Zuluft ${grad(zuluft)}${wasser.length ? ` und Vorlauf ${grad(vorlauf)}` : ''} liegen im zulässigen Bereich.`.replace('liegen', wasser.length ? 'liegen' : 'liegt'), rechnung: [...rechnung, ['Zulässige Zuluft', `${de(von)} bis ${grad(bis)}`]] })];
}

const ARTEN = ['kabel', 'funk', 'basic'];
const GERAETE = { access: 'Access Unit', funk: 'Funkempfänger', locking: 'Locking Unit', control: 'Control Unit', netzteil: 'Netzteil' };
const griffeVon = s => (bewertung(s.produkt, s.werte).bom?.lines || []).filter(z => z.pos === 'griffe').reduce((a, z) => a + z.qty, 0);
function zutrittRegel(l) {
  const mit = l.typen.map(t => ({ t, art: t.daten.v.schloss, griffe: ARTEN.includes(t.daten.v.schloss) ? griffeVon(t.schrank) : 0 })).filter(x => x.griffe > 0);
  if (!mit.length) return [];
  const noetig = new Map();
  for (const art of ARTEN) {
    const je = mit.filter(x => x.art === art).flatMap(x => Array(x.t.zahl).fill(x.griffe));
    if (je.length) for (const [id, n] of Object.entries(zutritt(art, je))) if (n) noetig.set(id, (noetig.get(id) || 0) + n);
  }
  const rechnung = [['Elektronische Griffe', de(mit.reduce((a, x) => a + x.griffe * x.t.zahl, 0))], ...[...noetig].map(([id, n]) => [GERAETE[id], de(n)])];
  const da = mit.filter(x => x.t.daten.v.steuer === 'da');
  if (da.length) {
    return [hinweis('zutritt', 'info', 'Steuergeräte für den Zutritt prüfen', {
      text: `${aufzaehlen(da.map(x => x.t.name))}: Die Steuergeräte sind als „schon vorhanden“ geplant. Bitte prüfen, ob dort noch genug Anschlüsse frei sind.`, ziel: { art: 'schrank', id: da[0].t.schrank.id }, rechnung,
    })];
  }
  return [hinweis('zutritt', 'ok', 'Steuergeräte für den Zutritt', { wert: 'dabei', text: 'Zu den elektronischen Griffen sind alle Steuergeräte in der Stückliste.', rechnung })];
}

export function betriebRegeln(p, raum) {
  const l = lageVon(p, raum);
  return [...betriebsgrenzen(p, raum, l), ...zutrittRegel(l)];
}
REGELN.push(betriebRegeln);
