import { useEffect, useRef } from 'react';
import { reducedMotion } from '../lib/smooth';

const CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function check(first14: string) {
  let s = 0;
  for (let i = 0; i < 14; i++) { const p = CH.indexOf(first14[i]) * (i % 2 ? 2 : 1); s += Math.floor(p / 36) + (p % 36); }
  return CH[(36 - (s % 36)) % 36];
}
const STATES = ['29', '27', '33', '36', '07', '24', '32', '19'];
const ISSUES = ['BAD CHECK DIGIT', 'PAN MISMATCH', 'SHARED BANK A/C', 'PAYEE NAME ≠', 'GST CANCELLED'];
const rnd = (n: number) => Math.floor(Math.random() * n);
const L = () => String.fromCharCode(65 + rnd(26));

interface Chip { x: number; y: number; vx: number; vy: number; w: number; h: number; text: string; bad: boolean; issue: string; seen: boolean; rot: number }

function makeChip(W: number, H: number): Chip {
  const pan = L() + L() + L() + 'CFP'[rnd(3)] + L() + String(1000 + rnd(9000)) + L();
  const first = STATES[rnd(STATES.length)] + pan + '1Z';
  const bad = Math.random() < 0.28;
  let d = check(first);
  if (bad) d = CH[(CH.indexOf(d) + 1 + rnd(30)) % 36];
  return { x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, w: 168, h: 40,
    text: first + d, bad, issue: ISSUES[rnd(ISSUES.length)], seen: false, rot: (Math.random() - 0.5) * 0.25 };
}

/** Interactive hero: drifting GSTIN chips; the cursor is a verification lens that reveals which ones are fake. Drag chips to fling them; scroll widens the lens. */
export default function LensHero({ onStats }: { onStats?: (scanned: number, flagged: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const reduce = reducedMotion();
    let W = 0, H = 0, dpr = 1, raf = 0, visible = true;
    let chips: Chip[] = [];
    const lens = { x: -999, y: -999, tx: -999, ty: -999, r: 92 };
    let drag: { chip: Chip; dx: number; dy: number; lx: number; ly: number; vx: number; vy: number } | null = null;
    let scanned = 0, flagged = 0;

    const resize = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(14, Math.min(40, Math.round((W * H) / 26000)));
      if (chips.length !== n) chips = Array.from({ length: n }, () => makeChip(W, H));
      if (lens.tx < 0) { const m = W < 700; lens.tx = lens.x = W * (m ? 0.7 : 0.72); lens.ty = lens.y = H * (m ? 0.86 : 0.5); }
    };
    const rr = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

    const drawChip = (c: Chip, revealed: boolean) => {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      if (!revealed) {
        rr(-c.w / 2, -c.h / 2, c.w, c.h, 20); ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(21,19,31,.18)'; ctx.stroke();
        ctx.fillStyle = 'rgba(21,19,31,.35)'; ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(c.text.slice(0, 2) + ' •••••••••• ' + c.text.slice(12), 0, 1);
      } else {
        rr(-c.w / 2, -c.h / 2 - 8, c.w, c.h + 16, 22); ctx.fillStyle = c.bad ? '#F26B5B' : '#BDEFD5'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#15131F'; ctx.stroke();
        ctx.fillStyle = '#15131F'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 12px "JetBrains Mono", monospace'; ctx.fillText(c.text, 0, -6);
        ctx.font = '700 10px "JetBrains Mono", monospace'; ctx.fillText(c.bad ? '✕ ' + c.issue : '✓ VERIFIED', 0, 10);
      }
      ctx.restore();
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const sy = window.scrollY;
      lens.r = 92 + Math.min(sy, 500) * 0.12;
      lens.x += (lens.tx - lens.x) * (reduce ? 1 : 0.16); lens.y += (lens.ty - lens.y) * (reduce ? 1 : 0.16);
      ctx.clearRect(0, 0, W, H);
      const par = reduce ? 0 : sy * 0.25;
      for (const c of chips) {
        if (drag?.chip !== c && !reduce) {
          c.x += c.vx; c.y += c.vy; c.vx *= 0.995; c.vy *= 0.995;
          if (Math.abs(c.vx) < 0.12) c.vx += (Math.random() - 0.5) * 0.04;
          if (Math.abs(c.vy) < 0.12) c.vy += (Math.random() - 0.5) * 0.04;
          if (c.x < -90) c.x = W + 90; if (c.x > W + 90) c.x = -90;
          if (c.y < -40) c.y = H + 40; if (c.y > H + 40) c.y = -40;
        }
      }
      // base layer
      for (const c of chips) {
        const y0 = c.y; c.y = ((y0 - par) % (H + 80) + H + 80) % (H + 80) - 40;
        ctx.globalAlpha = W < 700 ? 0.4 : c.x < W * 0.52 ? 0.4 : 1; drawChip(c, false); ctx.globalAlpha = 1; c.y = y0;
      }
      // lens layer (clipped)
      ctx.save(); ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#DFFF3A'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(21,19,31,.12)'; ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy < H; gy += 24) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      for (const c of chips) {
        const y0 = c.y; c.y = ((y0 - par) % (H + 80) + H + 80) % (H + 80) - 40;
        if (Math.hypot(c.x - lens.x, c.y - lens.y) < lens.r + 90) {
          drawChip(c, true);
          if (!c.seen && Math.hypot(c.x - lens.x, c.y - lens.y) < lens.r) { c.seen = true; scanned++; if (c.bad) flagged++; onStats?.(scanned, flagged); }
        }
        c.y = y0;
      }
      ctx.restore();
      // lens ring + handle + crosshair
      ctx.save(); ctx.lineWidth = 6; ctx.strokeStyle = '#15131F';
      ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r, 0, Math.PI * 2); ctx.stroke();
      const a = Math.PI / 4; ctx.lineCap = 'round'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(lens.x + Math.cos(a) * (lens.r + 4), lens.y + Math.sin(a) * (lens.r + 4)); ctx.lineTo(lens.x + Math.cos(a) * (lens.r + 54), lens.y + Math.sin(a) * (lens.r + 54)); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(21,19,31,.5)';
      ctx.beginPath(); ctx.moveTo(lens.x - 10, lens.y); ctx.lineTo(lens.x + 10, lens.y); ctx.moveTo(lens.x, lens.y - 10); ctx.lineTo(lens.x, lens.y + 10); ctx.stroke();
      ctx.restore();
    };

    const local = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const hit = (x: number, y: number) => {
      const par = reduce ? 0 : window.scrollY * 0.25;
      for (let i = chips.length - 1; i >= 0; i--) {
        const c = chips[i]; const cy = ((c.y - par) % (H + 80) + H + 80) % (H + 80) - 40;
        if (Math.abs(x - c.x) < c.w / 2 && Math.abs(y - cy) < c.h / 2 + 6) return { c, cy };
      }
      return null;
    };
    const move = (e: PointerEvent) => {
      const p = local(e);
      lens.tx = p.x; lens.ty = p.y;
      if (drag) {
        drag.vx = p.x - drag.lx; drag.vy = p.y - drag.ly; drag.lx = p.x; drag.ly = p.y;
        drag.chip.x = p.x - drag.dx; drag.chip.y += drag.vy;
      }
      cv.style.cursor = drag ? 'grabbing' : hit(p.x, p.y) ? 'grab' : 'none';
    };
    const down = (e: PointerEvent) => {
      const p = local(e); const h = hit(p.x, p.y);
      if (h) { drag = { chip: h.c, dx: p.x - h.c.x, dy: 0, lx: p.x, ly: p.y, vx: 0, vy: 0 }; cv.setPointerCapture(e.pointerId); }
    };
    const up = () => { if (drag) { drag.chip.vx = drag.vx * 0.5; drag.chip.vy = drag.vy * 0.5; drag = null; } };

    resize();
    const ro = new ResizeObserver(resize); ro.observe(cv);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }); io.observe(cv);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', down); window.addEventListener('pointerup', up);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); };
  }, [onStats]);
  return <canvas ref={ref} className="lens-canvas" aria-hidden="true" />;
}
