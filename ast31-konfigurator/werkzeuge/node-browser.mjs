// Minimale Browser-Ersatzteile für den GLB-Export in Node: OffscreenCanvas (nur putImageData + PNG), ImageData, FileReader
import { deflateSync } from 'node:zlib';

const crcTab = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcTab[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function chunk(typ, daten) { const l = Buffer.alloc(4); l.writeUInt32BE(daten.length); const t = Buffer.from(typ, 'ascii'); const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([t, daten]))); return Buffer.concat([l, t, daten, c]); }
export function png(w, h, rgba) {
  const roh = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { roh[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(roh, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(roh)), chunk('IEND', Buffer.alloc(0))]);
}
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.OffscreenCanvas ??= class {
  constructor(w, h) { this.width = w; this.height = h; this.px = null; }
  getContext() { const c = this; return { translate() {}, scale() {}, putImageData(img) { c.px = new Uint8Array(img.data.buffer.slice(0)); }, getImageData(x, y, w, h) { return new ImageData(new Uint8ClampedArray(c.px ?? w * h * 4), w, h); }, drawImage() {} }; }
  async convertToBlob() { return new Blob([png(this.width, this.height, this.px ?? new Uint8Array(this.width * this.height * 4))], { type: 'image/png' }); }
};
globalThis.FileReader ??= class {
  readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); this.onload?.(); }); }
  readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = `data:${b.type || 'application/octet-stream'};base64,${Buffer.from(r).toString('base64')}`; this.onloadend?.(); this.onload?.(); }); }
};
