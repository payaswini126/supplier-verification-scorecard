import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { api, inr, workspaceId, type Dashboard, type SupplierSummary, type Verdict } from '../lib/api';
import { CountUp, PillToggle, Reveal, Tilt } from '../lib/motion';
import { withTransition } from '../lib/smooth';

type Filter = 'all' | Verdict;
const VERDICT_FILL: Record<Verdict, string> = { green: 'mint', amber: 'yellow', red: 'coral' };

export default function Register() {
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [rows, setRows] = useState<SupplierSummary[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('risk');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ sort });
      if (filter !== 'all') params.set('verdict', filter);
      if (q.trim()) params.set('q', q.trim());
      const [d, s] = await Promise.all([api<Dashboard>('/api/dashboard'), api<{ suppliers: SupplierSummary[] }>(`/api/suppliers?${params}`)]);
      withTransition(() => { setDash(d); setRows(s.suppliers); });
      setErr('');
    } catch (e) { setErr((e as Error).message); }
  }, [filter, q, sort]);
  useEffect(() => { const t = setTimeout(load, q ? 200 : 0); return () => clearTimeout(t); }, [load, q]);

  const exportCsv = async () => {
    const r = await fetch('/api/export.csv', { headers: { 'x-workspace': workspaceId() } });
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'vendorvet-supplier-register.csv'; a.click();
  };
  const reset = async () => { await api('/api/reset', { method: 'POST' }); load(); };
  const max = dash ? Math.max(1, ...dash.verdicts.map((v) => v.count)) : 1;

  return (
    <main id="main" className="page">
      <div className="page-head">
        <div>
          <p className="mono hud">SUPPLIER REGISTER · YOUR DEMO WORKSPACE</p>
          <h1 className="h1">Who’s safe to pay?</h1>
        </div>
        <div className="head-actions">
          <Link to="/app/new" className="btn primary">+ Vet a supplier</Link>
          <button type="button" className="btn ghost" onClick={exportCsv}>Export CSV</button>
          <button type="button" className="btn ghost" onClick={reset}>Reset demo</button>
        </div>
      </div>
      {err && <p className="toast bad" role="alert">{err}</p>}

      {dash && (
        <section className="kpis" aria-label="Register summary">
          <Reveal className="kpi-card lilac"><span className="mono">SUPPLIERS</span><b><CountUp to={dash.total} /></b></Reveal>
          <Reveal className="kpi-card lime" delay={0.05}><span className="mono">AVG TRUST</span><b><CountUp to={dash.avgScore} /></b></Reveal>
          <Reveal className="kpi-card coral" delay={0.1}><span className="mono">ORDER VALUE ON HOLD</span><b><CountUp to={dash.atRiskValue} prefix="₹" /></b></Reveal>
          <Reveal className="kpi-card pink" delay={0.15}><span className="mono">WITH RED FLAGS</span><b><CountUp to={dash.flagged} /></b></Reveal>
        </section>
      )}

      {dash && (
        <section className="viz-row">
          <Reveal className="panel">
            <h2 className="h3">Verdicts</h2>
            <ul className="vbars">
              {dash.verdicts.map((v) => (
                <li key={v.verdict}>
                  <span className="mono vb-label">{v.verdict.toUpperCase()}</span>
                  <span className="vb-track"><motion.span className={`vb-fill ${VERDICT_FILL[v.verdict]}`} initial={{ scaleX: 0 }} animate={{ scaleX: v.count / max }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} /></span>
                  <span className="vb-num">{v.count} <small className="mono">{inr(v.exposure)}</small></span>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal className="panel" delay={0.05}>
            <h2 className="h3">Most common red flags</h2>
            {dash.topFlags.length ? (
              <ul className="flag-list">{dash.topFlags.map((f) => <li key={f.flag}><span className="count-bubble">{f.count}</span>{f.flag}</li>)}</ul>
            ) : <p className="small">No red flags. Nice.</p>}
            {dash.approvedButRisky.length > 0 && <p className="toast warn">Approved but not green: {dash.approvedButRisky.join(', ')}</p>}
          </Reveal>
          <Reveal className="panel" delay={0.1}>
            <h2 className="h3">Average trust by category</h2>
            <ul className="cat-bars">
              {dash.categories.map((c) => (
                <li key={c.category}><span>{c.category}</span><span className="pill-bar"><motion.span initial={{ scaleX: 0 }} animate={{ scaleX: c.avgScore / 100 }} transition={{ duration: 0.9 }} /></span><b>{c.avgScore}</b></li>
              ))}
            </ul>
          </Reveal>
        </section>
      )}

      <section className="controls" aria-label="Filter suppliers">
        <label className="search">
          <span className="sr-only">Search suppliers</span>
          <input type="search" placeholder="Search name, GSTIN, city…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <PillToggle label="Verdict" value={filter} onChange={setFilter}
          options={[{ value: 'all', label: 'All' }, { value: 'green', label: 'Green' }, { value: 'amber', label: 'Amber' }, { value: 'red', label: 'Red' }]} />
        <label className="sort mono">Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="risk">Riskiest first</option><option value="value">Order value</option><option value="name">Name</option>
          </select>
        </label>
      </section>

      <h2 className="sr-only">Suppliers</h2>
      {!rows ? <p className="mono">Loading register…</p> : rows.length === 0 ? <p className="empty">No suppliers match. <Link to="/app/new">Add one</Link>.</p> : (
        <ul className="cards">
          {rows.map((s, i) => (
            <Reveal as="li" key={s.id} delay={Math.min(i, 8) * 0.04}>
              <Tilt className={`s-card ${VERDICT_FILL[s.verdict]}`} max={5}>
                <Link to={`/app/s/${s.id}`} className="s-link">
                  <div className="s-top">
                    <span className="score-badge">{s.score}</span>
                    <span className="sticker small-st">{s.verdictLabel}</span>
                  </div>
                  <h3>{s.legal_name}</h3>
                  <p className="small">{s.category} · {s.city} · {s.status}</p>
                  <p className="mono gst">{s.gstin}</p>
                  {s.topFlag ? <p className="flag-line">⚑ {s.topFlag}</p> : <p className="flag-line ok">No red flags</p>}
                  <p className="terms">{s.terms}</p>
                  <span className="mono s-meta">{inr(s.est_order_value)} / order</span>
                </Link>
              </Tilt>
            </Reveal>
          ))}
        </ul>
      )}
    </main>
  );
}
