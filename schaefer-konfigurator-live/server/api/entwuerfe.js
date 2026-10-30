/* =====================================================================
   Automatische Arbeitsstände im eigenen Konto
   Inhalt: Liste, eigener Arbeitsstand, Sicherung mit Versionsprüfung.
   ===================================================================== */
import { sendJson, readJson, fail } from '../lib/http.js';
import { requireStaff } from '../lib/auth.js';
import * as drafts from '../lib/data/configurationDraftService.js';
const konto = user => { if (!user || !['kunde', 'staff'].includes(user.kind)) fail(401, 'Bitte anmelden.', { code: 'nicht_angemeldet', hinweis: 'Ohne Konto bleiben Arbeitsstände auf diesem Gerät.' }); if (user.kind === 'staff') requireStaff(user, 'konfigurationen'); return user; };
export function registerEntwuerfe(r) {
  r.get('/api/meine/entwuerfe', async (req, res, { user }) => sendJson(res, 200, { items: await drafts.liste(konto(user)) }));
  r.get('/api/meine/entwuerfe/:id', async (req, res, { user, params }) => sendJson(res, 200, { item: await drafts.laden(konto(user), params.id) }));
  r.put('/api/meine/entwuerfe/:id', async (req, res, { user, params }) => { const u = konto(user), b = await readJson(req, 200000); sendJson(res, 200, { item: await drafts.speichern(u, params.id, b) }); });
}
