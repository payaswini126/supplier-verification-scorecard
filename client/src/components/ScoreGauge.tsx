import { motion, useReducedMotion } from 'motion/react';
import type { Verdict } from '../lib/api';

const FILL: Record<Verdict, string> = { green: '#BDEFD5', amber: '#F9D65C', red: '#F26B5B' };

export default function ScoreGauge({ score, verdict, size = 168 }: { score: number; verdict: Verdict; size?: number }) {
  const reduce = useReducedMotion();
  const r = 70, C = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 180 180" role="img" aria-label={`Trust score ${score} out of 100`}>
      <circle cx="90" cy="90" r={r} fill="#fff" stroke="#15131F" strokeOpacity=".1" strokeWidth="18" />
      <motion.circle cx="90" cy="90" r={r} fill="none" stroke={FILL[verdict]} strokeWidth="18" strokeLinecap="round"
        transform="rotate(-90 90 90)" strokeDasharray={C}
        initial={reduce ? false : { strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - score / 100) }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
      <circle cx="90" cy="90" r={r + 9} fill="none" stroke="#15131F" strokeWidth="2" />
      <text x="90" y="98" textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontWeight="700" fontSize="46" fill="#15131F">{score}</text>
      <text x="90" y="122" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="11" fill="#15131F">/ 100 TRUST</text>
    </svg>
  );
}
