/* ZIP ohne Komprimierung: zip([[Name, Text] …]) → Uint8Array */
const TAB = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = TAB[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export function zip(l) { const e = new TextEncoder(), teile = [], mitte = []; let pos = 0;
  for (const [name, text] of l) { const n = e.encode(name), d = e.encode(text), c = crc(d), kopf = (sig, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const s = (w, x) => { w === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += w; }; s(4, sig); if (extra) s(2, 20); s(2, 20); s(2, 0x800); s(2, 0); s(2, 0); s(2, 0x21); s(4, c); s(4, d.length); s(4, d.length); s(2, n.length); s(2, 0); if (extra) { s(2, 0); s(2, 0); s(2, 0); s(4, 0); s(4, pos); } return new Uint8Array(v.buffer); };
    const k = kopf(0x04034b50, false); mitte.push(kopf(0x02014b50, true), n); teile.push(k, n, d); pos += k.length + n.length + d.length; }
  const g = mitte.reduce((s, x) => s + x.length, 0), v = new DataView(new ArrayBuffer(22)); v.setUint32(0, 0x06054b50, true); v.setUint16(8, l.length, true); v.setUint16(10, l.length, true); v.setUint32(12, g, true); v.setUint32(16, pos, true);
  const alle = [...teile, ...mitte, new Uint8Array(v.buffer)], r = new Uint8Array(pos + g + 22); let p = 0; for (const x of alle) { r.set(x, p); p += x.length; } return r; }
