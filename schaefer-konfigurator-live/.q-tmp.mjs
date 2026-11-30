import { PGlite } from '@electric-sql/pglite';
const db = new PGlite(process.argv[2]);
for (const sql of [
 "select email, account_status, (password_hash is not null) hat_pw, last_login_at from profiles order by last_login_at desc nulls last",
 "select at, actor, action, object, ip from audit_log order by id desc limit 15",
 "select key, fails, first_at, locked_until from auth_throttle order by first_at desc limit 10",
]) { try { const r = await db.query(sql); console.log(sql.slice(0,40)); console.table(r.rows); } catch (e) { console.log('FEHLER', e.message); } }
