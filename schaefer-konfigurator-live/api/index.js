/* =====================================================================
   SCHÄFER Konfigurator Live – Vercel-Funktion (alle /api/* und /media/*)
   ---------------------------------------------------------------------
   Inhalt
     1. Einstieg für Vercel: leitet jede Anfrage an server/app.js weiter
     Der Anfragekörper wird in server/lib/http.js selbst gelesen (Größengrenzen, Fehlertexte).

   vercel.json leitet /api/:pfad* und /media/:pfad* hierher um; die
   ursprüngliche Adresse bleibt in req.url erhalten.
   ===================================================================== */
import { handleApi } from '../server/app.js';

/* 1. Einstieg */
export default async function handler(req, res) {
  // Vercel liefert die ursprüngliche Adresse; bei Umleitung über ?pfad= wird sie wiederhergestellt
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/api' || u.pathname === '/api/index') {
    const original = u.searchParams.get('__pfad');
    if (original) { u.searchParams.delete('__pfad'); req.url = '/' + original.replace(/^\/+/, '') + (u.search ? u.search : ''); }
  }
  await handleApi(req, res);
}
