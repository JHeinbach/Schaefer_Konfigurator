/* Gestaltung dieses Ordners laden: stilDa ist fertig, sobald ausgabe.css gilt (vor dem Drucken abwarten) */
let el = document.getElementById('au-stil');
export const stilDa = el ? Promise.resolve() : new Promise(ja => {
  el = Object.assign(document.createElement('link'), { id: 'au-stil', rel: 'stylesheet', href: new URL('./ausgabe.css', import.meta.url).href });
  el.onload = el.onerror = () => ja();
  document.head.append(el);
});
