import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const env=Object.fromEntries(fs.readFileSync('.env.vercel','utf8').trim().split('\n').map(z=>[z.slice(0,z.indexOf('=')),z.slice(z.indexOf('=')+1)]));
Object.assign(process.env,{OHNE_ENV:'1',DATABASE_URL:env.DATABASE_URL,ADRESSE:env.ADRESSE,BLOB_READ_WRITE_TOKEN:''});
const A=env.ADRESSE, BASIC='Basic '+Buffer.from('schaefer:'+env.ZUGANG_PASSWORT).toString('base64');
const { browser, hochladen, ordner } = await import(process.cwd()+'/tests/hilfen.mjs').then(async m=>{ process.env.DATABASE_URL=env.DATABASE_URL; process.env.ADRESSE=A; process.env.DATEN_IM_SPEICHER=''; return m; });
const mit=b=>({get:(p,k)=>b.get(p,{authorization:BASIC,...k}),post:(p,d,k)=>b.post(p,d,{authorization:BASIC,...k}),put:(p,d,k)=>b.put(p,d,{authorization:BASIC,...k})});
const db=await import(process.cwd()+'/server/db.js'), konten=await import(process.cwd()+'/server/konten.js'); await db.dbOeffnen();
const sag=(t,x)=>console.log(x?'ok  ':'FEHL',t), M='probelauf@example.org';
for(let i=0;i<40;i++){const r=await fetch(A+'/api/status');if(r.status===200)break;await new Promise(r=>setTimeout(r,6000));}
sag('ohne Passwort geschlossen',(await fetch(A+'/kl26')).status===401);
const gast=mit(browser(A)), admin=mit(browser(A)); let t=Date.now();
for(const p of ['/','/KL26','/admin','/produkte']){const r=await gast.get(p);sag(`${p} ${r.status} ${Date.now()-t} ms`,r.status===200);t=Date.now();}
sag('404 für Unbekanntes',(await gast.get('/gibtsnicht')).status===404);
console.log('Konten vorher:',(await db.q.eine('select count(*)::int n from konten where passwort is not null')).n);
try{
  const token=(await konten.einladen({email:M,name:'Probelauf'},'Probelauf')).link.split('einladung=')[1];
  sag('Testkonto',(await admin.post('/api/admin/einladung',{token,passwort:crypto.randomUUID()})).status===200);
  const m=ordner('beispiele/materialschrank'), d=JSON.parse(m.get('produkt.json')); Object.assign(d,{id:'probelauf',adresse:'probelauf',name:'Probelauf'}); m.set('produkt.json',Buffer.from(JSON.stringify(d)));
  const g=Buffer.concat([m.get('modelle/schrank.glb'),crypto.randomBytes(9*1024*1024)]); g.writeUInt32LE(g.length,8); m.set('modelle/gross.glb',g);
  t=Date.now(); const h=await hochladen(admin,m); sag(`Upload und Prüfung, ${h.uebertragen} Dateien, ${Date.now()-t} ms ${h.pruefung.ok?'':JSON.stringify(h.pruefung).slice(0,400)}`,h.pruefung.ok);
  sag('Entwurf unsichtbar für Besucher',(await h.uebernehmen({})).status===200&&(await gast.get('/probelauf')).status===404);
  sag('veröffentlicht',(await admin.post('/api/admin/produkte/probelauf/veroeffentlichen',{version:1})).status===200);
  t=Date.now(); let da=false; while(!da&&Date.now()-t<40000){da=(await gast.get('/api/katalog')).j.produkte.some(p=>p.id==='probelauf');if(!da)await new Promise(r=>setTimeout(r,2000));} sag(`für andere Geräte sichtbar nach ${Math.round((Date.now()-t)/1000)} s`,da);
  const p=(await gast.get('/api/produkt/probelauf')).j.produkt; sag('Seite /probelauf',(await gast.get('/probelauf')).status===200);
  const lade=async f=>{const r=await fetch(A+p.basis+f,{headers:{authorization:BASIC}});return{r,b:Buffer.from(await r.arrayBuffer())}};
  sag('aufbau.js von eigener Adresse',(await lade('aufbau.js')).r.url.startsWith(A)); const x=await lade('modelle/gross.glb'); sag('9-MB-Modell unverändert aus '+new URL(x.r.url).host.split('.').slice(1).join('.')+', CORS '+x.r.headers.get('access-control-allow-origin'),x.b.equals(g));
  const a=await gast.post('/api/anfrage',{einwilligung:true,kontakt:{name:'Probe',email:M},positionen:[{produkt:'probelauf',werte:{breite:'1200'},menge:1}]}); sag('Anfrage '+a.status+', Mail versendet: '+a.j.bestaetigung,a.status===200);
  sag('Anfrage mit PDF im Admin',(await admin.get(`/api/admin/anfragen/${a.j.vorgang}/pdf/0`)).buf.subarray(0,4).toString()==='%PDF');
}catch(e){console.log('FEHL',e.message)}
finally{
  await db.tx(async()=>{await db.q.tun("delete from anfragen where kontakt->>'email'=$1",M);for(const s of ["delete from nummern where produkt='probelauf'","delete from versionen where produkt='probelauf'","delete from produkte where id='probelauf'","delete from protokoll where wer in ('Probelauf','probelauf@example.org')","delete from konten where email='probelauf@example.org'"])await db.q.tun(s);});
  console.log('aufgeräumt; Produkte:',(await db.q.alle('select id from produkte')).map(x=>x.id),'Konten:',(await db.q.eine('select count(*)::int n from konten')).n,'Link offen:',!!(await db.q.eine("select 1 from werte where name='erster_zugang'"))); await db.dbSchliessen();
}
