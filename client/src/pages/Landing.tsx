import { useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import LensHero from '../components/LensHero';
import GstinChecker from '../components/GstinChecker';
import { CountUp, Magnetic, Marquee, Reveal, TextRise, Tilt } from '../lib/motion';

const CHECKS = ['GSTIN check digit', 'State code ↔ address', 'PAN inside GSTIN', 'PAN holder type', 'Udyam format', 'IFSC format', 'Payee name match', 'Shared bank accounts', 'GST portal status', 'Reference calls', 'Trial order', 'Site visit'];

const STEPS = [
  { n: '01', t: 'Desk checks run instantly', d: 'Paste the GSTIN, PAN and Udyam number. VendorVet validates the GSTN check digit, decodes the state and PAN holder type, and spots a PAN that does not belong to that GSTIN.', w: 'Identity · 40 pts', c: 'lilac' },
  { n: '02', t: 'Follow the money', d: 'Payee name is matched to the legal name (ignoring “Pvt Ltd”, “M/s”), IFSC is validated and any bank account shared with another supplier in your register is flagged as a possible duplicate or collusive vendor.', w: 'Bank · 15 pts', c: 'sky' },
  { n: '03', t: 'Log real-world evidence', d: 'GST portal status, cancelled cheque or penny-drop, two reference calls, a trial order and a site visit. Each one moves the score, and any failure caps it.', w: 'Evidence · 35 pts', c: 'pink' },
  { n: '04', t: 'Get a verdict and safe terms', d: 'Green means normal credit. Amber means at most 20% advance and a capped first order. Red means no advance, and the app will not let you mark the supplier approved.', w: 'Verdict + terms', c: 'lime' },
];

export default function Landing() {
  const scanRef = useRef<HTMLSpanElement>(null);
  const flagRef = useRef<HTMLSpanElement>(null);
  const onStats = useCallback((s: number, f: number) => {
    if (scanRef.current) scanRef.current.textContent = String(s).padStart(3, '0');
    if (flagRef.current) flagRef.current.textContent = String(f).padStart(2, '0');
  }, []);
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const heroY = useTransform(scrollY, [0, 600], [0, reduce ? 0 : -60]);
  const heroO = useTransform(scrollY, [0, 500], [1, reduce ? 1 : 0.4]);

  return (
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <LensHero onStats={onStats} />
        <motion.div className="hero-copy" style={{ y: heroY, opacity: heroO }}>
          <p className="mono hud">FIX MY ITCH · B2B · ITCH SCORE 76 &nbsp;/&nbsp; 2026 EDITION</p>
          <h1 id="hero-title" className="display">
            <TextRise text="Know who you’re paying" /> <em className="serif"><TextRise text="before" delay={0.25} /></em> <TextRise text="you pay." delay={0.32} />
          </h1>
          <p className="lede">VendorVet turns a new supplier’s GSTIN, PAN, bank details and your own checks into a 0–100 trust score, red flags and safe payment terms, so a fake firm never gets your advance.</p>
          <div className="cta-row">
            <Magnetic><Link className="btn primary" to="/app">Open the supplier register →</Link></Magnetic>
            <Magnetic><Link className="btn ghost" to="/app/new">Vet a new supplier</Link></Magnetic>
          </div>
          <ol className="mono directions" aria-label="How to play with the hero">
            <li>1. Move the lens over the chips</li><li>2. Drag a chip to fling it</li><li>3. Scroll to widen the lens</li>
          </ol>
        </motion.div>
        <div className="hud-box mono" aria-live="off">
          <span>SCANNED <b ref={scanRef}>000</b></span><span>FLAGGED <b ref={flagRef} className="coral-t">00</b></span><span className="hide-sm">12.97°N 77.59°E</span>
        </div>
        <span className="sticker s1" aria-hidden="true">GSTIN ✓</span>
        <span className="sticker s2" aria-hidden="true">PAN = PAN?</span>
        <span className="sticker s3" aria-hidden="true">no 50% advance!</span>
        <a href="#why" className="scroll-cue mono">Scroll to continue <span aria-hidden="true">↓</span></a>
      </section>

      <Marquee items={CHECKS.map((c) => <><span className="dot" aria-hidden="true">✦</span>{c}</>)} />

      <section id="why" className="section">
        <Reveal><p className="mono hud">WHY IT MATTERS</p></Reveal>
        <Reveal><h2 className="h2">Fake suppliers are not rare. They are an industry.</h2></Reveal>
        <div className="bento">
          <Reveal className="tile coral big"><Tilt className="tile-in">
            <p className="kpi"><CountUp to={25009} /></p>
            <p>fake firms caught by Central and State GST officers in 2024-25, passing <b>₹61,545 crore</b> of fraudulent input tax credit.</p>
            <p className="src mono">The Hindu / PTI, Apr 2025</p>
          </Tilt></Reveal>
          <Reveal className="tile lime" delay={0.05}><Tilt className="tile-in">
            <p className="kpi"><CountUp to={59} suffix="%" /></p>
            <p>of Indian organisations faced financial or economic fraud in the past 24 months.</p>
            <p className="src mono">PwC Global Economic Crime Survey 2024, India</p>
          </Tilt></Reveal>
          <Reveal className="tile lilac" delay={0.1}><Tilt className="tile-in">
            <p className="kpi"><CountUp to={50} suffix="%" /></p>
            <p>of Indian executives call procurement fraud the biggest problem businesses face (vs 29% globally).</p>
            <p className="src mono">PwC GECS 2024, India</p>
          </Tilt></Reveal>
          <Reveal className="tile mint" delay={0.15}><Tilt className="tile-in">
            <p className="kpi"><CountUp to={42140} /></p>
            <p>fake firms detected over 2023-24 and 2024-25, generating over ₹1.01 lakh crore of fake ITC.</p>
            <p className="src mono">The Hindu / PTI, Apr 2025</p>
          </Tilt></Reveal>
          <Reveal className="tile sky" delay={0.2}><Tilt className="tile-in">
            <p className="kpi"><CountUp to={34} suffix="%" /></p>
            <p>of Indian companies had not run anti-corruption audits of their third-party vendors.</p>
            <p className="src mono">PwC GECS 2024, India</p>
          </Tilt></Reveal>
          <Reveal className="tile yellow wide" delay={0.25}><div className="tile-in">
            <p className="quote"><span className="serif">“Why can’t businesses verify new suppliers before purchasing?”</span></p>
            <p className="src mono">Razorpay Fix My Itch · B2B Services · Itch score 76</p>
          </div></Reveal>
        </div>
      </section>

      <section className="section try" aria-labelledby="try-title">
        <div className="try-grid">
          <Reveal>
            <p className="mono hud">TRY IT · NO SIGN-UP</p>
            <h2 id="try-title" className="h2">One typo in a GSTIN is enough to tell.</h2>
            <p className="lede">The 15th character of every GSTIN is a check digit computed from the first 14. Made-up numbers usually fail it. VendorVet also decodes the state and the PAN hidden inside.</p>
          </Reveal>
          <Reveal delay={0.1}><GstinChecker /></Reveal>
        </div>
      </section>

      <section id="how" className="section how" aria-labelledby="how-title">
        <div className="how-sticky">
          <p className="mono hud">HOW IT WORKS</p>
          <h2 id="how-title" className="h2">Four steps from <em className="serif">stranger</em> to supplier.</h2>
          <p className="small">Weights are shown as points out of 100. Checks that do not apply (like the PAN-initial check for proprietors) are left out and the score is re-based.</p>
        </div>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.n} delay={i * 0.05} className={`step ${s.c}`}>
              <span className="step-n mono">{s.n}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
              <span className="chip dark mono">{s.w}</span>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="section">
        <Reveal className="wipe-card">
          <h2 className="h2">Ten demo suppliers are waiting for a verdict.</h2>
          <p>Shell firms, borrowed GST numbers, shared bank accounts and one genuinely great box maker. Your own workspace, reset anytime.</p>
          <Magnetic><Link className="btn primary" to="/app">Open the register →</Link></Magnetic>
        </Reveal>
      </section>
    </main>
  );
}
