/* =====================================================================
   Angefangene Konfigurationen
   Inhalt: sofortige Gerätesicherung, verzögerte Kontosicherung, getrennte Liste,
   Versionskonflikte ohne Überschreiben, Übernahme in den Produktkonfigurator.
   ===================================================================== */
import { requestJson } from './request.js';
const PREFIX = 'skp:angefangen:', esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const owner = u => u ? `${u.kind}:${u.id}` : 'gast';
const read = id => { try { return JSON.parse(localStorage.getItem(PREFIX + id) || 'null'); } catch { return null; } };
function all(u, finished = false) { return Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).map(k => read(k.slice(PREFIX.length))).filter(r => r && (r.owner === owner(u) || r.owner === 'gast') && (finished || !r.fertig)).sort((a,b) => b.zeit - a.zeit); }
function write(r) { localStorage.setItem(PREFIX + r.id, JSON.stringify(r)); }
const url = r => `${r.bereich === 'rack' ? '/rack' : '/konfigurator'}?p=${encodeURIComponent(r.productId)}&anfang=${r.id}`;
export function angefangeneKonfigurationen({ lesen, anwenden, user, scope, toast, aktiv = () => true }) {
  let bereit = false, timer, flight = Promise.resolve(), current = null, button, warned = false;
  const warn = e => { if (!warned) { warned = true; toast(e.message || 'Arbeitsstand konnte nicht gesichert werden.', {kind:'err',ms:10000}); } };
  function snapshot() {
    if (!bereit || !aktiv()) return null;
    const d = lesen(), key = scope(); if (!d?.productId || !key) return null;
    const u = user(), own = owner(u);
    if (current?.fertig && current.signature === JSON.stringify(d)) return null;
    if (!current || current.scope !== key || current.owner !== own || current.fertig) current = all(u).find(r => r.scope === key && r.owner === own) || {id:crypto.randomUUID(),owner:own,scope:key,version:0};
    const other=read(current.id);
    if(other && other.signature!==current.signature && other.zeit>current.zeit){current={id:crypto.randomUUID(),owner:own,scope:key,version:0};warn(new Error('Ein anderer Tab hat diesen Arbeitsstand geändert. Ihre Auswahl wird als eigener Arbeitsstand gesichert.'));}
    const next = {...current,...d,zeit:Date.now()};
    if (current.signature === JSON.stringify(d)) return current;
    next.signature = JSON.stringify(d); write(next); current = next;
    if (button) button.title = 'Automatisch auf diesem Gerät gesichert';
    return next;
  }
  async function upload(r) {
    if (!r || owner(user()) !== r.owner || r.owner === 'gast' || r.conflict) return;
    const stored = read(r.id); if (!stored || stored.synced === stored.signature && !stored.fertig) return;
    try {
      const result = await requestJson(`/api/meine/entwuerfe/${r.id}`, {method:'PUT', body:{...stored, daten:stored.daten}});
      const latest = read(r.id); if (!latest) return;
      latest.version = result.item.version; latest.synced = stored.signature; latest.finishedSynced = result.item.fertig; write(latest);
      if (current?.id === r.id) current = latest;
      if (button) button.title = latest.signature === latest.synced ? 'Automatisch auf Gerät und im Konto gesichert' : 'Änderungen werden im Konto gesichert';
    } catch (e) {
      if (e.status === 409 || e.code === 'veraltet') { const latest=read(r.id); if(latest){latest.conflict=true;write(latest);} warn(e); }
      else if (button) button.title = 'Auf diesem Gerät gesichert · Kontosicherung ausstehend';
    }
  }
  function mark() { try { const r=snapshot(); clearTimeout(timer); timer=setTimeout(()=>{flight=flight.then(()=>upload(r)).catch(warn);},900); } catch(e){warn(e);} }
  async function flush() { clearTimeout(timer); let r; try{r=snapshot();}catch(e){warn(e);return false;} flight=flight.then(async()=>{for(const item of all(user(),true).filter(x=>x.owner===owner(user())&&(!x.synced||x.signature!==x.synced||x.fertig&&!x.finishedSynced)))await upload(item);}); await flight; return true; }
  async function fertig() { await flush(); if(!current)return; const r={...current,fertig:true};write(r);current=r;flight=flight.then(()=>upload(r));await flight; }
  async function liste() {
    const d=document.createElement('dialog');d.className='angefangen-dialog';
    d.innerHTML='<form method="dialog"><button class="btn" aria-label="Schließen">Schließen</button></form><h2>Angefangene Konfigurationen</h2><p>Ihre automatischen Arbeitsstände. Bewusst gespeicherte Konfigurationen finden Sie in „Meine Konfigurationen“.</p><div data-liste>Laden …</div>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();
    try {
      await flush(); const local=all(user()), merged=new Map(local.map(x=>[x.id,x])); let offline=false;
      if(user())try{const remote=await requestJson('/api/meine/entwuerfe');for(const x of remote.items){if(!merged.has(x.id))merged.set(x.id,{...x,zeit:Date.parse(x.geaendert),owner:owner(user()),remote:true});}}catch{offline=true;}
      const rows=[...merged.values()].sort((a,b)=>b.zeit-a.zeit);
      d.querySelector('[data-liste]').innerHTML=(offline?'<p>Kontosicherung derzeit nicht erreichbar. Lokale Arbeitsstände bleiben verfügbar.</p>':'')+(rows.length?rows.map(r=>`<a class="angefangen-item" href="${url(r)}"><strong>${esc(r.name||r.productId)}</strong><span>${r.bereich==='rack'?'IT-Systems':'Betriebseinrichtungen'} · ${new Date(r.zeit).toLocaleString('de-DE')} · ${r.remote||r.synced===r.signature?'Konto':'dieses Gerät'}</span>${r.conflict?'<span>Abweichender Kontostand – lokale Fassung bleibt erhalten</span>':''}</a>`).join(''):'<p>Noch keine angefangenen Konfigurationen.</p>');
    }catch(e){d.querySelector('[data-liste]').textContent=e.message;}
  }
  async function init() {
    const id=new URLSearchParams(location.search).get('anfang');
    if(id){try{
      let r=read(id);if(r&&r.owner!==owner(user())&&r.owner!=='gast')r=null;
      if(user())try{const x=(await requestJson('/api/meine/entwuerfe/'+encodeURIComponent(id))).item;if(!r || r.signature===r.synced && x.version>=r.version)r={...x,scope:scope(),owner:owner(user()),zeit:Date.parse(x.geaendert)};else if(x.version>r.version){r.conflict=true;warn(new Error('Im Konto liegt eine neuere Fassung. Ihre ungesicherte lokale Auswahl bleibt als eigener Arbeitsstand erhalten.'));}}catch(e){if(!r)throw e;}
      if(!r)throw new Error('Dieser Arbeitsstand ist auf diesem Gerät oder in diesem Konto nicht verfügbar.');
      if(r.productId!==lesen().productId)throw new Error('Dieser Arbeitsstand gehört zu einem anderen Produkt.');
      await anwenden(r);r={...r,scope:scope(),owner:owner(user())};write(r);current=r;
    }catch(e){warn(e);}}
    bereit=true;
    button=document.createElement('button');button.type='button';button.className='angefangen-button';button.textContent='Angefangene Konfigurationen';button.onclick=liste;
    (document.querySelector('.p-meta')||document.querySelector('#panel'))?.insertAdjacentElement('afterend',button);
    document.addEventListener('click',e=>{if(e.target.closest('[data-angefangen]')){e.preventDefault();liste();}});
    window.addEventListener('pagehide',()=>{try{snapshot();}catch(e){warn(e);}});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
    window.addEventListener('online',()=>flush());
    mark();
  }
  return {init,mark,flush,fertig,liste};
}
