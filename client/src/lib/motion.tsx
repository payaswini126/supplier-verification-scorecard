import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Framer "appear": fade + rise + blur-in when scrolled into view. */
export function Reveal({ children, delay = 0, className, as = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'section' | 'li' | 'article' }) {
  const reduce = useReducedMotion();
  const M = motion[as];
  return (
    <M className={className} initial={reduce ? false : { opacity: 0, y: 26, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }} viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: EASE }}>
      {children}
    </M>
  );
}

/** Per-word text reveal (adapted from Motion Primitives "TextEffect", MIT). */
export function TextRise({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const words = text.split(' ');
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      {words.map((w, i) => (
        <motion.span key={i} aria-hidden="true" style={{ display: 'inline-block', whiteSpace: 'pre' }}
          initial={reduce ? false : { opacity: 0, y: '0.6em', filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.6, delay: delay + i * 0.06, ease: EASE }}>
          {w + (i < words.length - 1 ? ' ' : '')}
        </motion.span>
      ))}
    </span>
  );
}

/** Count-up number that starts when visible. */
export function CountUp({ to, prefix = '', suffix = '', decimals = 0 }: { to: number; prefix?: string; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  useEffect(() => {
    if (!inView || reduce) { if (reduce) setV(to); return; }
    const c = animate(0, to, { duration: 1.4, ease: EASE, onUpdate: setV });
    return () => c.stop();
  }, [inView, to, reduce]);
  return <span ref={ref}>{prefix}{v.toLocaleString('en-IN', { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}{suffix}</span>;
}

/** Magnetic hover (adapted from Motion Primitives "Magnetic", MIT). */
export function Magnetic({ children, strength = 0.3 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 260, damping: 18 });
  const y = useSpring(0, { stiffness: 260, damping: 18 });
  return (
    <motion.span ref={ref} style={{ x, y, display: 'inline-block' }}
      onPointerMove={(e) => {
        if (reduce || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * strength); y.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onPointerLeave={() => { x.set(0); y.set(0); }}>
      {children}
    </motion.span>
  );
}

/** Tilt card with spotlight (adapted from Motion Primitives "Tilt" + "Spotlight", MIT). */
export function Tilt({ children, className, max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [max, -max]), { stiffness: 200, damping: 20 });
  const ry = useSpring(useTransform(mx, [0, 1], [-max, max]), { stiffness: 200, damping: 20 });
  const bg = useTransform([mx, my], ([a, b]) => `radial-gradient(300px circle at ${Number(a) * 100}% ${Number(b) * 100}%, rgba(255,255,255,.55), transparent 60%)`);
  return (
    <motion.div className={className} style={reduce ? undefined : { rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width); my.set((e.clientY - r.top) / r.height); }}
      onPointerLeave={() => { mx.set(0.5); my.set(0.5); }}>
      {!reduce && <motion.span className="spot" style={{ background: bg }} aria-hidden="true" />}
      {children}
    </motion.div>
  );
}

/** Infinite marquee (adapted from the 21st.dev / Motion Primitives "Infinite Slider" by ibelick, MIT). CSS-driven so it pauses on hover. */
export function Marquee({ items, reverse = false }: { items: ReactNode[]; reverse?: boolean }) {
  return (
    <div className={`marquee${reverse ? ' rev' : ''}`}>
      <div className="marquee-track">
        {[0, 1].map((k) => (
          <div className="marquee-group" key={k} aria-hidden={k === 1}>
            {items.map((it, i) => <span className="marquee-item" key={i}>{it}</span>)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Segmented pill toggle with a sliding thumb (21st.dev "animated tabs" pattern, restyled). */
export function PillToggle<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="pills" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`pill-opt${value === o.value ? ' on' : ''}`} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.span layoutId={`thumb-${label}`} className="pill-thumb" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
          <span className="pill-label">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
