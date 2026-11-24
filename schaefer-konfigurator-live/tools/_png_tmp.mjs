import sharp from 'sharp';
const [src, out, crop] = process.argv.slice(2);
let img = sharp(src, { density: 144 });
if (crop) { const [l,t,w,h] = crop.split(',').map(Number); img = img.extract({ left:l, top:t, width:w, height:h }); }
await img.png().toFile(out); console.log('ok');
