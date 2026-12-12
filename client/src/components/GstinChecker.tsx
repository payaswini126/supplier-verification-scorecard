import { useEffect, useState } from 'react';
import { api, type GstinAnalysis } from '../lib/api';

const SAMPLES = [
  { label: 'GSTN sample', value: '27AAPFU0939F1ZV' },
  { label: 'One typo', value: '27AAPFU0939F1ZA' },
  { label: 'Too short', value: '29AAKCK4821' },
];

/** Live GSTIN check: format, state, embedded PAN and GSTN check digit (server-side, no third-party lookup). */
export default function GstinChecker({ compact = false, value, onChange }: { compact?: boolean; value?: string; onChange?: (v: string) => void }) {
  const [own, setOwn] = useState('27AAPFU0939F1ZV');
  const g = value ?? own;
  const set = onChange ?? setOwn;
  const [res, setRes] = useState<GstinAnalysis | null>(null);
  useEffect(() => {
    if (!g.trim()) { setRes(null); return; }
    const t = setTimeout(() => { api<GstinAnalysis>('/api/check/gstin', { method: 'POST', body: JSON.stringify({ gstin: g }) }).then(setRes).catch(() => setRes(null)); }, 180);
    return () => clearTimeout(t);
  }, [g]);
  const tone = !res ? 'idle' : res.valid ? 'ok' : 'bad';
  return (
    <div className={`checker ${tone}${compact ? ' compact' : ''}`}>
      {!compact && (
        <>
          <label htmlFor="gstin-try" className="mono hud">GSTIN · TRY ANY 15-CHARACTER NUMBER</label>
          <input id="gstin-try" className="gst-input mono" value={g} maxLength={20} spellCheck={false} autoComplete="off"
            onChange={(e) => set(e.target.value.toUpperCase())} />
          <div className="chip-row">
            {SAMPLES.map((s) => <button type="button" className="chip" key={s.value} onClick={() => set(s.value)}>{s.label}</button>)}
          </div>
        </>
      )}
      <div className="checker-out" aria-live="polite">
        {!res ? <p className="mono small">Type a GSTIN to check it.</p> : res.valid ? (
          <>
            <p className="verdict-line"><span className="sticker ok">✓ Structurally valid</span></p>
            <ul className="facts mono">
              <li><b>State</b> {res.stateCode} · {res.stateName}</li>
              <li><b>PAN</b> {res.pan} · {res.panHolder}</li>
              <li><b>Check digit</b> {res.expectedCheckDigit} ✓</li>
            </ul>
            <p className="small">Valid structure only. Still confirm “Active” status on the GST portal before you pay.</p>
          </>
        ) : (
          <>
            <p className="verdict-line"><span className="sticker bad">✕ Does not add up</span></p>
            <ul className="facts">{res.problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
