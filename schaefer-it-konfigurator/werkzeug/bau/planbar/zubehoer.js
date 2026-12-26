/* Planbar: Zubehör, das in oder an Schränken sitzt (Aufbau eines Eintrags: ../planbar.js) */
import { filterBauen } from '../fluessig-produkt.js';
import { zubehoerBauen, elockBauen, titanusBauen, rmsBauen } from '../zubehoer-produkt.js';
import { iflexBauen, xflexBauen, easynetBauen } from '../pdu-produkt.js';
const teil = (name, bauen) => ({ name, gruppe: 'zubehoer', aufstellung: 'rack', masse: v => bauen(v).masse, bauen: v => bauen(v) });
export const ZUBEHOER = { filterluefter: teil('Filterlüfter', filterBauen), 'zubehoer-19-zoll': teil('19-Zoll-Zubehör', zubehoerBauen), 'e-lock': teil('e-lock Zutrittskontrolle', elockBauen), titanus: teil('TITANUS RACK·SENS', titanusBauen), 'monitoring-rms': teil('Monitoring RMS', rmsBauen), 'iflex-pdu': teil('iFlex Rack PDU', iflexBauen), 'xflex-pdu': teil('xFlex Rack PDU', xflexBauen), 'easynet-pdu': teil('EasyNet Rack PDU', easynetBauen) };
