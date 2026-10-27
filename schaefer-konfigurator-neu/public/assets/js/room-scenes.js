/* =====================================================================
   RÄUME – bewusst gestaltete Umgebungen im menschlichen Maßstab
   Inhalt: ruhiges Studio, Umkleide (Fliesen, Bank, Garderobe), Werkhalle (Beschichtung,
   Gehwegmarkierung, Stahlstütze), Personalraum und Sichtbeton; jeder Raum als offene Ecke
   (Rück- und Seitenwand, einseitig – von außen unsichtbar), groß genug für jede Kameraweite.
   Wiederverwendete Materialien, gebündelte Geometrie, atomar geladene PBR-Karten.
   ===================================================================== */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PROFILES = {
  werkstatt: { wall: '#e4e6e3', floor: 'concrete_floor_02', tile: 3, height: 4.2, background: '#d9dddd', side: true },
  buero: { wall: '#ebe8e1', floor: 'laminate_floor_02', tile: 2.9, height: 3.1, background: '#e7e4dd', side: true },
  umkleide: { wall: '#eef0ee', floor: null, tile: 2.4, height: 3.0, background: '#e2e6e5', side: true },
  beton: { wall: '#bfc1bd', floor: 'concrete_floor_02', tile: 3, height: 3.5, background: '#ced0cb', side: false },
};
const UP = new THREE.Vector3(0, 1, 0);
const textures = new Map();
function canvasMap(key, draw, w = 512, h = 512, color = true) {
  if (textures.has(key)) return textures.get(key);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas); if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; textures.set(key, tex); return tex;
}
function grain() {
  return canvasMap('oak-grain', (x,w,h) => {
    x.fillStyle='#b69b75'; x.fillRect(0,0,w,h);
    for(let j=0;j<120;j++){ x.strokeStyle=`rgba(82,58,33,${.035+(j%7)*.008})`; x.lineWidth=.4+(j%3)*.3; x.beginPath(); const y=j*h/120; x.moveTo(0,y); x.bezierCurveTo(w*.3,y+Math.sin(j)*3,w*.7,y+Math.cos(j)*2,w,y); x.stroke(); }
  },512,128);
}
function noise(key, base, amount = 5) {
  return canvasMap(key,(x,w,h)=>{
    const im=x.createImageData(w,h); let seed=42;
    for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)|0; const d=((seed>>>24)/255-.5)*amount; for(let c=0;c<3;c++)im.data[i+c]=base[c]+d;im.data[i+3]=255;}x.putImageData(im,0,0);
  },256,256);
}
function terrazzo() {
  return canvasMap('terrazzo',(x,w,h)=>{
    x.fillStyle='#b8beb5';x.fillRect(0,0,w,h);let seed=73;
    for(let i=0;i<3200;i++){seed=(Math.imul(seed,1664525)+1013904223)|0;const a=(seed>>>0)/4294967296;seed=(Math.imul(seed,1664525)+1013904223)|0;const b=(seed>>>0)/4294967296;x.fillStyle=['#d6d8cd','#989e94','#c4c7bc','#e3e3d8'][i%4];x.beginPath();x.ellipse(a*w,b*h,.5+i%3,.7+i%2,a*6,0,Math.PI*2);x.fill();}
    x.strokeStyle='#9da69a';x.lineWidth=1;x.strokeRect(0,0,w,h);
  });
}
function sky() {
  return canvasMap('window-sky',(x,w,h)=>{
    const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#c3d6df');g.addColorStop(.6,'#e6ebdf');g.addColorStop(1,'#a9b9a3');x.fillStyle=g;x.fillRect(0,0,w,h);
    x.filter='blur(16px)';for(let i=0;i<12;i++){x.fillStyle=i%2?'#8eaa8d':'#b3c3a7';x.beginPath();x.ellipse(i*54-30,h-20-(i%4)*32,53,65,0,0,Math.PI*2);x.fill();}x.filter='none';
  });
}
// Fliesenraster als Farb- und Reliefkarte: Fugen vertieft, jede Fliese minimal unterschiedlich (keine Musterwiederholung sichtbar)
function tiles(key, { cols, rows, base, grout, gap = 4, vary = 5, w = 512, h = 512, relief = false }) {
  return canvasMap(key + (relief ? ':r' : ''), (x, W, H) => {
    x.fillStyle = relief ? '#3a3a3a' : grout; x.fillRect(0, 0, W, H);
    const tw = W / cols, th = H / rows; let seed = 11;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0; const d = ((seed >>> 24) / 255 - .5) * vary;
      if (relief) { x.fillStyle = '#d8d8d8'; }
      else { const [R, G, B] = base; x.fillStyle = `rgb(${R + d},${G + d},${B + d})`; }
      x.fillRect(c * tw + gap / 2, r * th + gap / 2, tw - gap, th - gap);
      if (!relief) { const g = x.createLinearGradient(0, r * th, 0, (r + 1) * th); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(0,0,0,.035)'); x.fillStyle = g; x.fillRect(c * tw + gap / 2, r * th + gap / 2, tw - gap, th - gap); }
    }
  }, w, h, !relief);
}
// Sandwichpaneel der Hallenwand: liegende Sicken als Reliefkarte
function ribs() {
  return canvasMap('ribs', (x, w, h) => {
    x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const y = i * h / 8; const g = x.createLinearGradient(0, y, 0, y + h / 8); g.addColorStop(0, '#9a9a9a'); g.addColorStop(.12, '#d4d4d4'); g.addColorStop(.88, '#cfcfcf'); g.addColorStop(1, '#8e8e8e'); x.fillStyle = g; x.fillRect(0, y, w, h / 8); }
  }, 64, 512, false);
}
// Gelb-schwarze Warnmarkierung für den Hallenboden
function hazard() {
  return canvasMap('hazard', (x, w, h) => { x.fillStyle = '#e9b627'; x.fillRect(0, 0, w, h); x.fillStyle = '#26282a'; for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 64, h); x.lineTo(i * 64 + 32, h); x.lineTo(i * 64 + 32 + h, 0); x.lineTo(i * 64 + h, 0); x.fill(); } }, 512, 64);
}
// Statische Details nach Material zusammenfassen: viele kleine Teile ergeben wenige Zeichenaufrufe.
function batch(group) {
  group.updateMatrixWorld(true); const sets=new Map();
  for(const o of [...group.children]){
    if(!o.isMesh || o.material.transparent || o.userData.keep)continue;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);
    for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);
    if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    if(!sets.has(o.material))sets.set(o.material,[]);sets.get(o.material).push(g);o.geometry.dispose();group.remove(o);
  }
  for(const [mat,geos] of sets){const geom=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());if(!geom)continue;const m=new THREE.Mesh(geom,mat);m.castShadow=m.receiveShadow=true;group.add(m);}
}
function dressRoom(kind, box, z, span = 30, height = 3.1, wallColor = '#e8e8e4') {
  const group=new THREE.Group();group.name='Raumdetails';const owned=new Set();
  const mat=(name,color,roughness=.7,metalness=0,extra={})=>{const m=new THREE.MeshStandardMaterial({name,color,roughness,metalness,...extra});owned.add(m);return m;};
  const oak=mat('Eiche natur','#ffffff',.58,0,{map:grain(),bumpMap:grain(),bumpScale:.0003});
  const dark=mat('Graphit pulverbeschichtet','#343b3a',.6),metal=mat('Edelstahl gebürstet','#a6aeae',.32,.8);
  const chalk=mat('Warmes Weiß','#ecebe4',.85),sage=mat('Salbei Textil','#899582',.96,0,{bumpMap:noise('weave',[125,125,125],25),bumpScale:.0006});
  const navy=mat('Nachtblau Textil','#273d4a',.95,0,{bumpMap:noise('weave',[125,125,125],25),bumpScale:.0006});
  const paper=mat('Papier und Baumwolle','#e7e4d8',.94),clay=mat('Keramik','#bc9e83',.84),rubber=mat('Gummi','#454945',.96);
  function add(geom,m,x,y,zz){const o=new THREE.Mesh(geom,m);o.position.set(x,y,zz);o.castShadow=o.receiveShadow=true;group.add(o);return o;}
  const block=(w,h,d,x,y,zz,m,r=.004)=>add(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w*.25,h*.25,d*.25)),m,x,y,zz);
  const cylinder=(r,h,x,y,zz,m,rTop=r)=>add(new THREE.CylinderGeometry(rTop,r,h,20),m,x,y,zz);
  const rod=(a,b,r,m)=>{const aa=new THREE.Vector3(...a),bb=new THREE.Vector3(...b),d=bb.clone().sub(aa);const o=add(new THREE.CylinderGeometry(r,r,d.length(),8),m,...aa.clone().add(bb).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(UP,d.normalize());return o;};
  const ring=(r,t,x,y,zz,m)=>add(new THREE.TorusGeometry(r,t,6,24),m,x,y,zz);
  const c=box.getCenter(new THREE.Vector3()),width=box.max.x-box.min.x,left=c.x-Math.max(1.65,width/2+.95),right=c.x+Math.max(1.5,width/2+.82);
  function sign(text,x,y,zz,w=.4,h=.11,background='#e6e8df',ink='#4e5d53'){
    const map=canvasMap(`sign:${text}`,ctx=>{ctx.fillStyle=background;ctx.fillRect(0,0,512,128);ctx.fillStyle=ink;ctx.font='500 36px Arial';ctx.textBaseline='middle';ctx.fillText(text,28,65);},512,128);
    block(w,h,.012,x,y,zz,mat('Beschriftung','#ffffff',.8,0,{map}),.002);
  }
  function window(x,y,w=1.35,h=1.65,industrial=false){
    const surround=industrial?dark:chalk,frame=industrial?dark:metal;
    block(w+.14,h+.14,.10,x,y,z+.035,surround,.005);
    const glass=mat('Tageslicht hinter Glas','#ffffff',.9,0,{map:sky(),emissive:'#c3d1cb',emissiveIntensity:.12});
    block(w,h,.015,x,y,z+.091,glass,.001);
    for(const dx of [-w/2,0,w/2])block(.026,h+.035,.07,x+dx,y,z+.12,frame,.002);
    for(const yy of [y-h/2,y+h/2])block(w+.03,.026,.07,x,yy,z+.12,frame,.002);
    block(w+.19,.035,.20,x,y-h/2-.025,z+.16,surround,.004);
    if(industrial)for(let i=1;i<4;i++)block(w,.012,.03,x,y-h/2+i*h/4,z+.13,dark,.001);
  }
  function plant(x,zz,scale=1){
    const leaf=mat('Blattgrün','#567351',.62,0,{side:THREE.DoubleSide}),leafLight=mat('Blattgrün hell','#758965',.68,0,{side:THREE.DoubleSide}),soil=mat('Pflanzerde','#454337',1);
    cylinder(.17*scale,.32*scale,x,.16*scale,zz,clay,.145*scale);cylinder(.143*scale,.015,x,.307*scale,zz,soil);
    rod([x,.3*scale,zz],[x+.03*scale,1.15*scale,zz],.008*scale,dark);
    for(let i=0;i<24;i++){
      const a=i*2.399,y=(.46+i*.032)*scale,r=(.12+(i%4)*.033)*scale;
      const end=[x+Math.cos(a)*r,y,zz+Math.sin(a)*r];rod([x+.015*scale,y-.1*scale,zz],end,.0025*scale,dark);
      const shape=new THREE.Shape();shape.moveTo(0,0);shape.bezierCurveTo(-.045*scale,.04*scale,-.055*scale,.13*scale,0,.18*scale);shape.bezierCurveTo(.055*scale,.13*scale,.045*scale,.04*scale,0,0);
      const l=add(new THREE.ShapeGeometry(shape,6),i%3?leaf:leafLight,...end);l.rotation.set(.35+Math.sin(a)*.35,a,-.7+Math.cos(a)*.4);
    }
  }
  function bench(x,zz,w=1.35){
    for(let i=0;i<4;i++)block(w,.034,.085,x,.46,zz+i*.095,oak,.006);
    for(const dx of [-w*.38,w*.38]){rod([x+dx,.02,zz+.01],[x+dx,.425,zz+.055],.014,dark);rod([x+dx,.02,zz+.32],[x+dx,.425,zz+.28],.014,dark);rod([x+dx,.41,zz+.045],[x+dx,.41,zz+.29],.012,dark);}
    rod([x-w*.38,.19,zz+.16],[x+w*.38,.19,zz+.16],.012,dark);
  }
  if(kind==='umkleide'){
    window(left,2.03,1.22,1.22);
    // Eine durchgehende Bank, schmale Eichenleisten, gebürstete Haken und textile Details.
    bench(right,z+.25,1.45);
    block(1.5,.09,.027,right,1.68,z+.035,oak);
    for(let i=0;i<5;i++){const x=right-.6+i*.3;rod([x,1.66,z+.07],[x,1.66,z+.125],.006,metal);rod([x,1.66,z+.125],[x,1.71,z+.13],.006,metal);}
    // Gefaltete Handtücher mit sichtbarer Umschlagkante.
    for(let i=0;i<3;i++){block(.31,.042,.23,right+.46,.507+i*.042,z+.4,i===1?sage:paper,.014);block(.30,.009,.018,right+.46,.524+i*.042,z+.515,i===1?sage:paper,.003);}
    const bottle=cylinder(.037,.22,right-.50,.59,z+.43,metal);cylinder(.031,.025,right-.5,.712,z+.43,dark);ring(.024,.004,right-.5,.75,z+.43,dark);
    // Sportschuhe unter der Bank, getrennte Sohle und Obermaterial.
    for(const dx of [-.08,.08]){block(.095,.022,.25,right+dx,.027,z+.40,rubber,.01);block(.092,.066,.23,right+dx,.067,z+.41,navy,.025);for(let i=0;i<4;i++)block(.06,.003,.006,right+dx,.102,z+.37+i*.021,paper,.001);}
    block(.43,.43,.008,left,1.05,z+.015,mat('Wandfliese dunkel','#798a7e',.85));
    sign('UMKLEIDE  /  01',left,1.05,z+.027,.43,.11,'#798a7e','#f2f4eb');
    plant(left-.52,z+.48,.65);
  } else if(kind==='werkstatt'){
    window(left,2.15,1.65,1.0,true);
    const bx=right,front=z+.63;
    block(1.5,.045,.66,bx,.91,z+.39,oak,.006);
    for(const dx of [-.56,.56])block(.035,.87,.035,bx+dx,.445,z+.18,dark);
    const cabinet=mat('Werkstattgrau','#7f8b8c',.6,.15);
    block(.48,.74,.53,bx+.46,.45,z+.37,cabinet);
    for(let i=0;i<4;i++){block(.445,.17,.024,bx+.46,.16+i*.18,front,cabinet,.004);block(.17,.016,.022,bx+.46,.205+i*.18,front+.024,metal,.003);}
    block(.70,.009,.43,bx-.25,.94,z+.40,rubber,.003);
    block(1.5,.74,.035,bx,1.55,z+.04,dark);
    // Lochraster und tatsächlich erkennbare Werkzeuge, farblich zurückgenommen.
    const holes=mat('Lochraster','#192b2e',1);
    for(let ix=0;ix<21;ix++)for(let iy=0;iy<9;iy++)cylinder(.004,.002,bx-.69+ix*.069,1.28+iy*.067,z+.061,holes).rotation.x=Math.PI/2;
    for(let i=0;i<5;i++){const x=bx-.50+i*.105,y=1.45+i*.015;rod([x,y,z+.09],[x,y+.23,z+.09],.008,metal);ring(.028,.007,x,y+.25,z+.09,metal);block(.04,.045,.01,x,y-.015,z+.09,metal,.003);}
    for(let i=0;i<3;i++){const x=bx+.18+i*.10;block(.036,.12,.028,x,1.56,z+.10,i%2?navy:rubber,.008);rod([x,1.62,z+.10],[x,1.78,z+.10],.004,metal);}
    // Schraubstock mit festen und beweglichen Backen, Spindel und Knebel.
    block(.21,.045,.16,bx-.37,.977,z+.42,dark);block(.15,.10,.14,bx-.37,1.04,z+.42,cabinet);
    for(const zz of [z+.36,z+.5])block(.17,.07,.026,bx-.37,1.10,zz,metal);
    rod([bx-.37,1.04,z+.50],[bx-.37,1.04,z+.64],.013,metal);rod([bx-.44,1.04,z+.64],[bx-.30,1.04,z+.64],.006,metal);
    // Verstellbare Arbeitsleuchte mit zwei Armen und kleinen Gelenken.
    const lx=bx+.03;rod([lx,.96,z+.13],[lx+.12,1.25,z+.20],.009,dark);rod([lx+.12,1.25,z+.20],[lx-.04,1.42,z+.39],.009,dark);for(const q of [[lx,.96,z+.13],[lx+.12,1.25,z+.20]])cylinder(.025,.024,...q,metal).rotation.x=Math.PI/2;
    const shade=add(new THREE.ConeGeometry(.07,.10,24,1,true),dark,lx-.04,1.42,z+.39);shade.rotation.z=.3;
    for(let i=0;i<3;i++){block(.17,.12,.18,bx-.48+i*.22,1.14,z+.14,navy,.006);block(.07,.026,.002,bx-.48+i*.22,1.14,z+.232,paper,.001);}
    sign('WERKSTATT  /  02',left,1.16,z+.03,.5,.105);
  } else if(kind==='buero'){
    window(left-.12,1.88,1.55,1.88);
    // Lounge-Nische mit Akustikfilz, Eichenlamellen und einer niedrigen Anrichte.
    block(1.36,2.65,.035,right,1.45,z+.025,mat('Akustikfilz','#747e73',.98));
    for(let i=0;i<20;i++)block(.035,2.65,.035,right-.64+i*.067,1.45,z+.062,oak,.003);
    block(1.30,.32,.42,right,.44,z+.31,chalk,.01);
    for(const dx of [-.51,.51])for(const zz of [z+.18,z+.44])cylinder(.011,.27,right+dx,.135,zz,dark);
    for(const dx of [-.325,.325])block(.63,.295,.016,right+dx,.44,z+.529,chalk,.002);
    for(const dx of [-.10,.10])block(.10,.008,.012,right+dx,.55,z+.544,metal,.002);
    for(let i=0;i<3;i++)block(.22,.032,.16,right-.36,.622+i*.035,z+.32,i===1?navy:paper,.004);
    const vase=add(new THREE.LatheGeometry([new THREE.Vector2(.045,0),new THREE.Vector2(.062,.035),new THREE.Vector2(.047,.12),new THREE.Vector2(.025,.18)],24),clay,right+.35,.60,z+.30);
    for(let i=0;i<5;i++)rod([right+.35,.72,z+.30],[right+.35+(i-2)*.025,1.1+Math.sin(i)*.08,z+.30+Math.cos(i)*.04],.0015,oak);
    plant(left+.52,z+.39,.85);
    sign('ARBEITEN  /  ANKOMMEN',left,2.95,z+.02,.66,.09);
  } else {
    // Architektonischer Raum: Stahlfenster, schwebende Ablage, Keramik und Skizzenbücher.
    window(left-.12,1.88,1.62,2.20,true);
    block(1.18,.065,.38,right,.76,z+.25,oak,.008);
    for(const dx of [-.42,.42])block(.028,.56,.028,right+dx,.445,z+.37,dark,.003);
    block(1.15,.018,.31,right,.16,z+.25,dark,.004);
    for(let i=0;i<4;i++)block(.26,.035,.20,right-.30,.81+i*.038,z+.26,i%2?paper:navy,.003);
    const profile=[new THREE.Vector2(.065,0),new THREE.Vector2(.10,.06),new THREE.Vector2(.085,.17),new THREE.Vector2(.032,.26),new THREE.Vector2(.035,.28)];
    add(new THREE.LatheGeometry(profile,32),clay,right+.29,.795,z+.24);
    for(let i=0;i<8;i++){const ex=right+.29+(i-3)*.02,ey=1.55+Math.sin(i)*.12;rod([right+.29,1.03,z+.24],[ex,ey,z+.24+Math.cos(i)*.025],.001,oak);for(let j=0;j<5;j++)rod([ex,ey-j*.018,z+.24],[ex+.015,ey+.025-j*.018,z+.25],.0007,oak);}
    block(.68,.84,.025,right,1.73,z+.035,dark,.002);
    const art=canvasMap('art',(x,w,h)=>{x.fillStyle='#e7e4d9';x.fillRect(0,0,w,h);x.strokeStyle='#727b72';x.lineWidth=2;for(let i=0;i<7;i++){x.beginPath();x.ellipse(w*.5,h*.55,w*(.15+i*.035),h*.28,-.25,Math.PI*.15,Math.PI*1.5);x.stroke();}},384,512);
    block(.64,.80,.008,right,1.73,z+.053,mat('Grafik','#ffffff',.9,0,{map:art}),.001);
    plant(left+.58,z+.48,.6);
  }
  /* Raumecke: Seitenwand links (einseitig, wirft keinen Schatten – von außen gesehen verschwindet sie),
     Sockelleisten und raumtypische Wandbekleidung. */
  const sideX=c.x-Math.max(2.9,width/2+1.95),depth=8.5,profile=PROFILES[kind]||{};
  function plane(w,h,m,x,y,zz,ry=0,shadow=false){const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);o.position.set(x,y,zz);o.rotation.y=ry;o.receiveShadow=true;o.castShadow=shadow;group.add(o);return o;}
  function floorStripe(w,d,x,zz,m){const o=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),m);o.position.set(x,.0015,zz);o.receiveShadow=true;o.userData.keep=true;group.add(o);return o;}
  if(profile.side){
    const sideMap=noise('wall-'+kind,[230,232,225],3);
    const side=plane(depth,height,mat('Seitenwand',wallColor,.92,0,{map:sideMap,bumpMap:sideMap,bumpScale:.0004,envMapIntensity:.4}),sideX,height/2,z+depth/2,Math.PI/2);side.userData.keep=true;
    block(.015,.07,depth,sideX+.008,.035,z+depth/2,mat('Sockelleiste',kind==='werkstatt'?'#6f7774':kind==='umkleide'?'#7d8a87':'#d6d4cc',.8),.002).userData.keep=true;
  }
  if(kind==='umkleide'){
    // Wandfliesen 60 × 30 cm bis 2,10 m mit Abschlussprofil, an Rück- und Seitenwand
    const tileMap=tiles('wall-tiles',{cols:2,rows:4,base:[241,243,242],grout:'#c9cecd',gap:3,vary:4});
    const tileBump=tiles('wall-tiles',{cols:2,rows:4,base:[0,0,0],grout:'#000',gap:3,relief:true});
    const tileMat=mat('Wandfliese glasiert','#ffffff',.32,0,{map:tileMap,bumpMap:tileBump,bumpScale:.0012,envMapIntensity:.9});
    tileMap.repeat.set(span/1.2,2.1/1.2);tileBump.repeat.copy(tileMap.repeat);
    plane(span,2.1,tileMat,c.x,1.05,z+.006).userData.keep=true;
    const edge=mat('Abschlussprofil Aluminium','#c4c9ca',.35,.85);
    block(span,.012,.014,c.x,2.106,z+.012,edge,.002).userData.keep=true;
    if(profile.side){
      const sideTiles=tiles('wall-tiles-side',{cols:2,rows:4,base:[241,243,242],grout:'#c9cecd',gap:3,vary:4});
      const sideBump=tiles('wall-tiles-side',{cols:2,rows:4,base:[0,0,0],grout:'#000',gap:3,relief:true});
      sideTiles.repeat.set(depth/1.2,2.1/1.2);sideBump.repeat.copy(sideTiles.repeat);
      plane(depth,2.1,mat('Wandfliese glasiert','#ffffff',.32,0,{map:sideTiles,bumpMap:sideBump,bumpScale:.0012,envMapIntensity:.9}),sideX+.006,1.05,z+depth/2,Math.PI/2).userData.keep=true;
      block(.014,.012,depth,sideX+.012,2.106,z+depth/2,edge,.002).userData.keep=true;
    }
    // Spiegel mit schmalem Rahmen an der Seitenwand, Deckenleuchte als Lichtband
    if(profile.side){block(.03,.92,.62,sideX+.02,1.55,z+2.6,metal,.004);block(.006,.88,.58,sideX+.037,1.55,z+2.6,mat('Spiegel','#dfe6ea',.04,1,{envMapIntensity:1.4}),.002);}
  } else if(kind==='werkstatt'){
    // Hallenwand: Sandwichpaneele oben, robuster Anstrich unten; Gehwegmarkierung, Stahlstütze, Feuerlöscher
    block(span,1.2,.018,c.x,.6,z+.009,mat('Wandanstrich Lichtgrau','#b8bdbb',.8),.002).userData.keep=true;
    const line=mat('Bodenmarkierung Gelb','#e3b126',.6,0,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    const front=box.max.z;
    floorStripe(span,.08,c.x,front+.75,line);floorStripe(span,.08,c.x,front+2.45,line);
    const haz=hazard();haz.repeat.set(1.6/1.2,1);
    const hazMat=mat('Warnmarkierung','#ffffff',.6,0,{map:haz,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    const colX=right+1.35,colZ=z+.32;
    for(const [dx,dz,w,d] of [[0,-.29,.62,.08],[0,.29,.62,.08]])floorStripe(w,d,colX+dx,colZ+dz,hazMat);
    const steel=mat('Stahl RAL 7016','#3f4a52',.5,.35);
    block(.30,height,.02,colX,height/2,colZ-.14,steel,.003);block(.30,height,.02,colX,height/2,colZ+.14,steel,.003);block(.012,height,.26,colX,height/2,colZ,steel,.002);
    block(.42,.025,.42,colX,.0125,colZ,steel,.004);
    // Feuerlöscher mit Halter und Schild
    const red=mat('Feuerlöscher Rot','#b3261e',.38,.1);
    cylinder(.085,.52,colX+.55,.56,z+.12,red,.08);cylinder(.03,.05,colX+.55,.845,z+.12,dark);
    rod([colX+.55,.86,z+.12],[colX-.52,.75,z+.17],.006,dark);block(.12,.05,.06,colX+.55,.40,z+.05,dark);
    const sm=canvasMap('fire-sign',(x,w,h)=>{x.fillStyle='#c62a22';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='600 30px Arial';x.textAlign='center';x.fillText('FEUERLÖSCHER',w/2,h*.62);},256,64);
    block(.30,.075,.006,colX+.55,1.25,z+.012,mat('Schild','#ffffff',.7,0,{map:sm}),.001);
  } else if(kind==='buero'){
    // Personalraum: warmes Sockelprofil an der Rückwand
    block(span,.07,.015,c.x,.035,z+.012,mat('Sockelleiste Eiche','#b49a74',.6),.002).userData.keep=true;
  }
  // Nur Geometrie, die den Raum tatsächlich beschreibt. Keine zusätzlichen Schattenbilder.
  batch(group);group.userData.materials=owned;return group;
}

export function createRoomScenery({ container, maxAnisotropy, onChange }) {
  const rooms=new Map(),loader=new THREE.TextureLoader();let current='studio',lastBox=null;
  // Hohlkehle wie im Fotostudio: der Boden hat exakt die Hintergrundfarbe (ungeleuchtet), Schatten liegen als eigene
  // Schattenebene darüber – es gibt keinen Horizont, das Produkt steht auch ganz herausgezoomt im endlosen Raum.
  const studio=new THREE.Mesh(new THREE.PlaneGeometry(200,200).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ECEEF0'}));
  studio.position.y=-.002;studio.name='Nahtloser Studioboden';studio.userData.noAO=true;   // keine Umgebungsverdeckung: sonst entsteht am Horizont ein graues Band
  container.add(studio);
  function room(name){
    if(rooms.has(name))return rooms.get(name);const profile=PROFILES[name]||PROFILES.buero;
    const g=new THREE.Group();g.name=name;container.add(g);
    const floorMat=new THREE.MeshStandardMaterial({name:'Boden',color:profile.floor?'#bfc1b9':'#ffffff',roughness:.85,envMapIntensity:.45,map:profile.floor?null:name==='umkleide'?tiles('floor-umk',{cols:4,rows:4,base:[104,110,112],grout:'#55595b',gap:3,vary:7}):terrazzo()});
    if(name==='umkleide'){floorMat.roughness=.62;floorMat.bumpMap=tiles('floor-umk',{cols:4,rows:4,base:[0,0,0],grout:'#000',gap:3,relief:true});floorMat.bumpScale=.0015;}
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),floorMat);floor.receiveShadow=true;floor.position.y=-.002;g.add(floor);
    const wallMap=noise('wall-'+name,name==='beton'?[184,186,180]:[230,232,225],name==='beton'?14:3);
    const wallMat=new THREE.MeshStandardMaterial({color:profile.wall,roughness:name==='werkstatt'?.7:.92,map:wallMap,bumpMap:name==='werkstatt'?ribs():wallMap,bumpScale:name==='beton'?.001:name==='werkstatt'?.004:.0004,envMapIntensity:.4,metalness:name==='werkstatt'?.15:0});
    const wall=new THREE.Mesh(new THREE.PlaneGeometry(1,1),wallMat);wall.receiveShadow=true;g.add(wall);
    const baseMat=new THREE.MeshStandardMaterial({color:name==='werkstatt'?'#78817d':name==='umkleide'?'#829280':'#d9dad1',roughness:.85});
    const base=new THREE.Mesh(new THREE.BoxGeometry(1,.06,.015),baseMat);base.receiveShadow=true;g.add(base);
    const obj={g,floor,wall,base,profile,details:null,key:null,span:1};rooms.set(name,obj);
    if(profile.floor){
      Promise.all(['Diffuse','Rough','nor_gl'].map(role=>new Promise((resolve,reject)=>loader.load(`/assets/materials/rooms/${profile.floor}_${role}.jpg`,resolve,undefined,reject)))).then(maps=>{
        maps.forEach((t,i)=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=maxAnisotropy();t.repeat.set(obj.span/profile.tile,obj.span/profile.tile);if(i===0)t.colorSpace=THREE.SRGBColorSpace;});
        if (profile.floor === 'concrete_floor_02') {
          // Ruhiger geschliffener Beton: dieselbe Fototextur, entsättigt und mit zurückgenommener Patina.
          const source=maps[0].image, canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
          const ctx=canvas.getContext('2d');ctx.filter='grayscale(1) contrast(.42) brightness(1.15)';ctx.drawImage(source,0,0);ctx.filter='none';
          ctx.globalAlpha=.32;ctx.fillStyle='#b0b6b5';ctx.fillRect(0,0,canvas.width,canvas.height);maps[0].image=canvas;maps[0].needsUpdate=true;
        }
        [floorMat.map,floorMat.roughnessMap,floorMat.normalMap]=maps;floorMat.color.set('#ffffff');floorMat.normalScale=new THREE.Vector2(.10,.10);floorMat.needsUpdate=true;onChange();
      }).catch(()=>{});
    }
    return obj;
  }
  function fitRoom(obj,box){
    const key=[...box.min.toArray(),...box.max.toArray()].map(n=>n.toFixed(3)).join('|');if(obj.key===key)return;obj.key=key;
    const c=box.getCenter(new THREE.Vector3()),w=box.max.x-box.min.x,span=Math.max(30,w+22),z=box.min.z-.045,h=obj.profile.height;obj.span=span;
    obj.floor.scale.set(span,1,span);obj.floor.position.set(c.x,-.002,z+span*.38);
    for(const slot of ['map','roughnessMap','normalMap','bumpMap'])obj.floor.material[slot]?.repeat.set(span/obj.profile.tile,span/obj.profile.tile);
    obj.wall.scale.set(span,h,1);obj.wall.position.set(c.x,h/2,z);obj.wall.material.map.repeat.set(span/3,h/3);if(obj.wall.material.bumpMap!==obj.wall.material.map)obj.wall.material.bumpMap.repeat.set(1,h/1.6);
    obj.base.scale.x=span;obj.base.position.set(c.x,.03,z+.009);
    if(obj.details){obj.g.remove(obj.details);obj.details.traverse(o=>o.geometry?.dispose());obj.details.userData.materials.forEach(m=>m.dispose());}
    obj.details=dressRoom(obj.g.name,box,z,span,h,obj.profile.wall);obj.g.add(obj.details);
    if(obj.g.name==='beton'){
      // Feine Schaltafelfugen und kleine Ankerpunkte statt einer aufgemalten groben Betonwand.
      const seam=new THREE.MeshStandardMaterial({color:'#a7aaa3',roughness:1});obj.details.userData.materials.add(seam);
      for(let x=c.x-14.4;x<c.x+15;x+=1.6){const line=new THREE.Mesh(new THREE.BoxGeometry(.002,h,.002),seam);line.position.set(x,h/2,z+.002);obj.details.add(line);}
    }
  }
  return {
    set(name){current=PROFILES[name]?name:'studio';studio.visible=current==='studio';for(const [k,r]of rooms)r.g.visible=k===current;if(current!=='studio'){const r=room(current);r.g.visible=true;if(lastBox)fitRoom(r,lastBox);} },
    fit(box){lastBox=box.clone();if(current!=='studio')fitRoom(room(current),box);},
  };
}
