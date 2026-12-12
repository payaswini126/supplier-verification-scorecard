import Lenis from 'lenis';

let lenis: Lenis | null = null;
export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lenis smooth scroll driven by one rAF loop; disabled when the visitor prefers reduced motion. */
export function startLenis(): void {
  if (lenis || reducedMotion()) return;
  lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
  const raf = (time: number) => { lenis?.raf(time); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}
export function scrollToTop(): void {
  if (lenis) lenis.scrollTo(0, { immediate: true }); else window.scrollTo(0, 0);
}
export function onScroll(cb: (y: number) => void): () => void {
  const h = () => cb(window.scrollY);
  window.addEventListener('scroll', h, { passive: true });
  return () => window.removeEventListener('scroll', h);
}

/** View Transitions API wrapper (falls back to an instant update). */
export function withTransition(update: () => void): void {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !reducedMotion()) d.startViewTransition(update); else update();
}
