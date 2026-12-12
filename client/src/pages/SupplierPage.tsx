import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import ScoreGauge from '../components/ScoreGauge';
import SupplierForm, { type FormValues } from '../components/SupplierForm';
import { api, ApiError, inr, type Detail, type Meta } from '../lib/api';
import { PillToggle, Reveal } from '../lib/motion';

const ICON = { pass: '✓', fail: '✕', partial: '◐', missing: '○', na: '–' } as const;
const STATUSES = ['prospect', 'trial', 'approved', 'blocked'] as const;
type Status = (typeof STATUSES)[number];

export default function SupplierPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState<Detail | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [toast, setToast] = useState<{ tone: 'bad' | 'ok'; text: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState(false);

  const load = useCallback(() => api<Detail>(`/api/suppliers/${id}`).then(setD).catch((e) => { if (e instanceof ApiError && e.status === 404) setNotFound(true); }), [id]);
  useEffect(() => { load(); api<Meta>('/api/meta').then(setMeta).catch(() => null); }, [load]);
  useEffect(() => { if (d) document.title = `${d.supplier.legal_name} · VendorVet`; }, [d]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t); }, [toast]);

  const formInitial = useMemo<FormValues | null>(() => {
    if (!d) return null;
    const { id: _i, status: _s, created_at: _c, updated_at: _u, ...rest } = d.supplier;
    return rest;
  }, [d]);

  if (notFound) return <main id="main" className="page narrow center"><h1 className="h1">Supplier not found</h1><p><Link className="btn primary" to="/app">Back to the register</Link></p></main>;
  if (!d) return <main id="main" className="page"><p className="mono">Loading supplier…</p></main>;
  const { supplier: s, scorecard: sc } = d;

  const setStatus = async (status: Status) => {
    try { setD(await api<Detail>(`/api/suppliers/${s.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })); setToast({ tone: 'ok', text: `Marked ${status}.` }); }
    catch (e) { setToast({ tone: 'bad', text: (e as Error).message }); }
  };
  const removeEvidence = async (eid: number) => setD(await api<Detail>(`/api/evidence/${eid}`, { method: 'DELETE' }));
  const removeSupplier = async () => {
    if (!window.confirm(`Delete ${s.legal_name} and all its evidence?`)) return;
    await api(`/api/suppliers/${s.id}`, { method: 'DELETE' }); nav('/app');
  };
  const kindLabel = (k: string) => meta?.evidenceKinds.find((x) => x.key === k)?.label ?? k;

  return (
    <main id="main" className="page">
      <p><Link to="/app" className="back mono">← Register</Link></p>
      <div className="detail-head">
        <div>
          <p className="mono hud">{s.category.toUpperCase()} · {s.city.toUpperCase()}</p>
          <h1 className="h1">{s.legal_name}</h1>
          <div className="chip-row">
            <span className="chip mono">{s.gstin}</span>
            <span className="chip">{d.gstin.stateName ?? 'Unknown state'}</span>
            <span className="chip">{s.years_trading} yrs trading</span>
            <span className="chip">{inr(s.est_order_value)} / order</span>
          </div>
        </div>
        <div className="status-box">
          <span className="mono small">STATUS</span>
          <PillToggle label="Supplier status" value={s.status as Status} onChange={setStatus} options={STATUSES.map((x) => ({ value: x, label: x[0].toUpperCase() + x.slice(1) }))} />
        </div>
      </div>
      <AnimatePresence>{toast && <motion.p initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`toast ${toast.tone}`} role="status">{toast.text}</motion.p>}</AnimatePresence>

      <div className="detail-grid">
        <Reveal className={`verdict-card ${sc.verdict}`}>
          <ScoreGauge score={sc.score} verdict={sc.verdict} />
          <div>
            <span className="sticker big-st">{sc.verdictLabel}</span>
            <p className="terms-big">{sc.terms.summary}</p>
            <ul className="term-pills mono">
              <li>Advance ≤ {sc.terms.maxAdvancePct}%</li>
              <li>Credit {sc.terms.creditDays} days</li>
              {sc.terms.firstOrderCap !== null && <li>First order ≤ {inr(sc.terms.firstOrderCap)}</li>}
            </ul>
            {sc.rawScore !== sc.score && <p className="small">Raw score {sc.rawScore}, capped to {sc.score} by a red flag.</p>}
          </div>
        </Reveal>

        <Reveal className="panel" delay={0.05}>
          <h2 className="h3">Next best checks</h2>
          {sc.nextActions.length ? (
            <ol className="actions">{sc.nextActions.map((a) => <li key={a.label}><span className="gain mono">+{a.gain}</span>{a.label}</li>)}</ol>
          ) : <p>Everything verified. 🎉</p>}
          {sc.flags.length > 0 && (<>
            <h3 className="h4">Red flags</h3>
            <ul className="flags">{sc.flags.map((f) => <li key={f}>⚑ {f}</li>)}</ul>
          </>)}
        </Reveal>
      </div>

      <section className="panel" aria-labelledby="breakdown">
        <h2 id="breakdown" className="h3">Score breakdown</h2>
        <div className="groups">
          {sc.groups.map((g) => (
            <div key={g.group} className="group-pill">
              <span>{g.group}</span>
              <span className="pill-bar"><motion.span initial={{ scaleX: 0 }} animate={{ scaleX: g.weight ? g.earned / g.weight : 0 }} transition={{ duration: 0.9 }} /></span>
              <b className="mono">{g.earned}/{g.weight}</b>
            </div>
          ))}
        </div>
        <ul className="checks">
          {sc.checks.map((c) => (
            <li key={c.key} className={`check ${c.status}`}>
              <span className="c-icon" aria-hidden="true">{ICON[c.status]}</span>
              <div><b>{c.label}</b><p className="small">{c.detail}</p></div>
              <span className="mono c-pts">{c.status === 'na' ? 'n/a' : `${c.earned}/${c.weight}`}<span className="sr-only"> points, {c.status}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel" aria-labelledby="evidence-title">
        <div className="panel-head">
          <h2 id="evidence-title" className="h3">Evidence log</h2>
          {!dialog && <motion.button layoutId="ev-dialog" type="button" className="btn primary" onClick={() => setDialog(true)}>+ Log evidence</motion.button>}
        </div>
        <AnimatePresence>
          {dialog && <EvidenceDialog kinds={meta?.evidenceKinds ?? []} onClose={() => setDialog(false)} onSave={async (body) => {
            setD(await api<Detail>(`/api/suppliers/${s.id}/evidence`, { method: 'POST', body: JSON.stringify(body) })); setDialog(false);
          }} />}
        </AnimatePresence>
        {d.evidence.length === 0 ? <p className="small">Nothing logged yet. Start with the GST portal status check.</p> : (
          <ul className="ev-list">
            {d.evidence.map((e) => (
              <li key={e.id} className={`ev ${e.result}`}>
                <span className="sticker small-st">{e.result === 'pass' ? '✓ pass' : '✕ fail'}</span>
                <div><b>{kindLabel(e.kind)}</b><p className="small">{e.note || 'No note'} · {e.date}</p></div>
                <button type="button" className="icon-btn" aria-label={`Remove evidence: ${kindLabel(e.kind)} on ${e.date}`} onClick={() => removeEvidence(e.id)}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="two-col">
        <section className="panel" aria-labelledby="audit-title">
          <h2 id="audit-title" className="h3">Audit trail</h2>
          <ol className="timeline">
            {d.events.length === 0 && <li className="small">Seeded demo record: changes you make appear here.</li>}
            {d.events.map((e) => <li key={e.id}><span className="mono small">{new Date(e.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span> {e.message}{e.score !== null && <b className="mono"> → {e.score}</b>}</li>)}
          </ol>
        </section>
        <section className="panel" aria-labelledby="details-title">
          <div className="panel-head">
            <h2 id="details-title" className="h3">Supplier details</h2>
            <button type="button" className="btn ghost" onClick={() => setEditing((x) => !x)}>{editing ? 'Close editor' : 'Edit details'}</button>
          </div>
          {editing && formInitial ? (
            <SupplierForm initial={formInitial} submitLabel="Save changes" onSaved={async (v) => {
              setD(await api<Detail>(`/api/suppliers/${s.id}`, { method: 'PATCH', body: JSON.stringify(v) })); setEditing(false); setToast({ tone: 'ok', text: 'Saved and re-scored.' });
            }} />
          ) : (
            <dl className="dl">
              <dt>PAN</dt><dd className="mono">{s.pan} · {d.gstin.panHolder ?? '?'}</dd>
              <dt>Udyam</dt><dd className="mono">{s.udyam || '—'}</dd>
              <dt>Bank</dt><dd className="mono">{s.bank_holder} · ****{s.bank_account.slice(-4)} · {s.ifsc}</dd>
              <dt>Contact</dt><dd>{s.email || '—'} · {s.phone || '—'}</dd>
              <dt>Notes</dt><dd>{s.notes || '—'}</dd>
            </dl>
          )}
          <button type="button" className="btn danger" onClick={removeSupplier}>Delete supplier</button>
        </section>
      </div>
    </main>
  );
}

/** Morphing dialog: the "+ Log evidence" button expands into this form (Motion Primitives "Morphing Dialog" idea, MIT). */
function EvidenceDialog({ kinds, onClose, onSave }: { kinds: { key: string; label: string }[]; onClose: () => void; onSave: (b: { kind: string; result: string; note: string; date: string }) => Promise<void> }) {
  const [kind, setKind] = useState('gst_portal');
  const [result, setResult] = useState<'pass' | 'fail'>('pass');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent) => { e.preventDefault(); try { await onSave({ kind, result, note, date }); } catch (x) { setErr((x as Error).message); } };
  return (
    <motion.form layoutId="ev-dialog" className="ev-dialog" onSubmit={submit} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
      <div className="row2">
        <label className="field"><span>What did you check?</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>{kinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</select>
        </label>
        <label className="field"><span>Date</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <PillToggle label="Result" value={result} onChange={setResult} options={[{ value: 'pass', label: '✓ Passed' }, { value: 'fail', label: '✕ Failed' }]} />
      <label className="field"><span>Note</span><input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Active since 2019, GSTR-3B filed monthly" /></label>
      {err && <p className="toast bad" role="alert">{err}</p>}
      <div className="form-actions"><button className="btn primary">Save evidence</button><button type="button" className="btn ghost" onClick={onClose}>Cancel</button></div>
    </motion.form>
  );
}
