/* Laserpointer und Stift über der Präsentation: <${Malen} werkzeug="laser" | "stift" | "" nr=${Zähler: ändert er sich, ist die Zeichnung weg} />
   Der Laser zieht eine kurze Spur, die verblasst. Der Stift malt, bis die Szene wechselt oder E gedrückt wird. */
import { html, useEffect, useRef } from '../ui.js';

const SPUR_MS = 420;

export function Malen({ werkzeug, nr }) {
  const el = useRef();
  const alles = useRef({ spur: [], striche: [], uhr: 0 });

  function zeichnen() {
    const c = el.current;
    const s = alles.current;
    s.uhr = 0;
    if (!c) return;
    const d = Math.min(2, devicePixelRatio);
    const [b, h] = [c.clientWidth * d, c.clientHeight * d];
    if (c.width !== b || c.height !== h) Object.assign(c, { width: b, height: h });
    const x = c.getContext('2d');
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, b, h);
    x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = '#009FE3';
    x.lineWidth = 5;
    for (const l of s.striche) {
      x.beginPath();
      l.forEach(([px, py], i) => {
        const v = l[i - 1];
        if (!i) x.moveTo(px, py);
        else x.quadraticCurveTo(v[0], v[1], (v[0] + px) / 2, (v[1] + py) / 2);
      });
      if (l.length === 1) x.lineTo(l[0][0] + 0.1, l[0][1]);
      x.stroke();
    }
    const jetzt = performance.now();
    s.spur = s.spur.filter((q, i) => i === s.spur.length - 1 || jetzt - q.t < SPUR_MS);
    for (let i = 1; i < s.spur.length; i++) {
      const [a, q] = [s.spur[i - 1], s.spur[i]];
      const k = 1 - (jetzt - q.t) / SPUR_MS;
      if (k <= 0) continue;
      x.strokeStyle = `rgba(255,38,28,${0.55 * k})`;
      x.lineWidth = 9 * k;
      x.beginPath();
      x.moveTo(a.x, a.y);
      x.lineTo(q.x, q.y);
      x.stroke();
    }
    const punkt = s.spur.at(-1);
    if (punkt) {
      const g = x.createRadialGradient(punkt.x, punkt.y, 0, punkt.x, punkt.y, 22);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.16, '#FF5A4D');
      g.addColorStop(0.3, 'rgba(255,32,24,.75)');
      g.addColorStop(1, 'rgba(255,32,24,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(punkt.x, punkt.y, 22, 0, 7);
      x.fill();
    }
    if (s.spur.length > 1) anwerfen();
  }
  const anwerfen = () => { alles.current.uhr ||= requestAnimationFrame(zeichnen); };

  useEffect(() => {
    alles.current.striche = [];
    anwerfen();
  }, [nr]);
  useEffect(() => {
    if (werkzeug !== 'laser') alles.current.spur = [];
    anwerfen();
  }, [werkzeug]);
  useEffect(() => () => cancelAnimationFrame(alles.current.uhr), []);

  const ort = e => {
    const r = el.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const bewegt = e => {
    const [x, y] = ort(e);
    if (werkzeug === 'laser') alles.current.spur.push({ x, y, t: performance.now() });
    else if (werkzeug === 'stift' && e.buttons & 1) alles.current.striche.at(-1)?.push([x, y]);
    else return;
    anwerfen();
  };
  const gedrueckt = e => {
    if (werkzeug !== 'stift') return;
    el.current.setPointerCapture(e.pointerId);
    alles.current.striche.push([ort(e)]);
    anwerfen();
  };
  const raus = () => {
    alles.current.spur = [];
    anwerfen();
  };
  return html`<canvas class="pz-malen" data-werkzeug=${werkzeug} ref=${el} onPointerMove=${bewegt} onPointerDown=${gedrueckt} onPointerLeave=${raus} aria-hidden="true" />`;
}
