import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb } from './db.js';
import { analyseGstin, CONSTITUTIONS, STATES } from './rules.js';
import { EVIDENCE_LABEL } from './score.js';
import { csvExport, dashboard, ensureWorkspace, evidenceFor, getRow, listRows, logEvent, nowIso, resetWorkspace, scorecardFor, summary, today } from './service.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));

const WS_RE = /^[a-z0-9-]{4,40}$/;
function ws(req: Request): string {
  const h = String(req.header('x-workspace') ?? '').toLowerCase();
  const w = WS_RE.test(h) ? h : 'demo';
  ensureWorkspace(w);
  return w;
}

const upper = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '');
const constitution = z.enum(Object.keys(CONSTITUTIONS) as [keyof typeof CONSTITUTIONS, ...(keyof typeof CONSTITUTIONS)[]]);
const SupplierSchema = z.object({
  legal_name: z.string().trim().min(3, 'Legal name is required').max(120),
  category: z.string().trim().min(2).max(40),
  constitution,
  gstin: z.string().transform(upper).pipe(z.string().length(15, 'GSTIN must be 15 characters')),
  pan: z.string().transform(upper).pipe(z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN looks like ABCDE1234F')),
  udyam: z.string().transform(upper).pipe(z.string().max(25)).default(''),
  state_code: z.string().refine((s) => s in STATES, 'Unknown state code'),
  city: z.string().trim().min(2).max(60),
  ifsc: z.string().transform(upper).pipe(z.string().length(11, 'IFSC must be 11 characters')),
  bank_account: z.string().transform((s) => s.replace(/\s+/g, '')).pipe(z.string().regex(/^[0-9]{9,18}$/, 'Account number is 9-18 digits')),
  bank_holder: z.string().trim().min(3).max(120),
  email: z.union([z.string().trim().email(), z.literal('')]).default(''),
  phone: z.string().trim().max(20).default(''),
  years_trading: z.coerce.number().int().min(0).max(150),
  est_order_value: z.coerce.number().int().min(0).max(100_000_000),
  status: z.enum(['prospect', 'trial', 'approved', 'blocked']).default('prospect'),
  notes: z.string().trim().max(500).default(''),
});
const EvidenceSchema = z.object({
  kind: z.enum(['gst_portal', 'bank_proof', 'reference', 'sample_order', 'site_visit']),
  result: z.enum(['pass', 'fail']),
  note: z.string().trim().max(300).default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
const idParam = z.coerce.number().int().positive();

function bad(res: Response, err: z.ZodError) {
  return res.status(400).json({ error: 'Validation failed', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
}

app.get('/api/health', (_req, res) => {
  getDb();
  res.json({ ok: true, service: 'vendorvet', time: nowIso() });
});

app.get('/api/meta', (_req, res) => {
  res.json({
    states: Object.entries(STATES).map(([code, s]) => ({ code, ...s })),
    constitutions: Object.entries(CONSTITUTIONS).map(([key, c]) => ({ key, ...c })),
    evidenceKinds: Object.entries(EVIDENCE_LABEL).map(([key, label]) => ({ key, label })),
    categories: ['Packaging', 'Raw material', 'Labels & printing', 'Logistics', 'Hardware', 'Services', 'Other'],
  });
});

app.post('/api/check/gstin', (req, res) => {
  const p = z.object({ gstin: z.string().max(30) }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  res.json(analyseGstin(p.data.gstin));
});

app.get('/api/suppliers', (req, res) => {
  const w = ws(req);
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const verdict = String(req.query.verdict ?? '');
  const all = listRows(w);
  let rows = all.map((r) => summary(w, r, all));
  if (q) rows = rows.filter((r) => `${r.legal_name} ${r.gstin} ${r.city} ${r.category}`.toLowerCase().includes(q));
  if (['green', 'amber', 'red'].includes(verdict)) rows = rows.filter((r) => r.verdict === verdict);
  const sort = String(req.query.sort ?? 'risk');
  rows.sort(sort === 'name' ? (a, b) => a.legal_name.localeCompare(b.legal_name) : sort === 'value' ? (a, b) => b.est_order_value - a.est_order_value : (a, b) => a.score - b.score);
  res.json({ suppliers: rows });
});

app.post('/api/suppliers', (req, res) => {
  const w = ws(req);
  const p = SupplierSchema.safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  if (listRows(w).length >= 200) return res.status(409).json({ error: 'Demo workspace is full (200 suppliers). Reset it to start again.' });
  const s = p.data;
  const now = nowIso();
  const r = getDb().prepare(`INSERT INTO suppliers (ws, legal_name, category, constitution, gstin, pan, udyam, state_code, city, ifsc, bank_account, bank_holder, email, phone, years_trading, est_order_value, status, notes, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(w, s.legal_name, s.category, s.constitution, s.gstin, s.pan, s.udyam, s.state_code, s.city, s.ifsc, s.bank_account, s.bank_holder, s.email, s.phone, s.years_trading, s.est_order_value, 'prospect', s.notes, now, now);
  const id = Number(r.lastInsertRowid);
  logEvent(w, id, 'Supplier added to the register');
  res.status(201).json(detail(w, id));
});

function detail(w: string, id: number) {
  const row = getRow(w, id);
  if (!row) return null;
  const events = getDb().prepare('SELECT id, at, message, score FROM events WHERE ws = ? AND supplier_id = ? ORDER BY id DESC LIMIT 30').all(w, id);
  return { supplier: row, scorecard: scorecardFor(w, row), evidence: evidenceFor(w, id), events, gstin: analyseGstin(row.gstin) };
}

app.get('/api/suppliers/:id', (req, res) => {
  const w = ws(req);
  const id = idParam.safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: 'Bad id' });
  const d = detail(w, id.data);
  if (!d) return res.status(404).json({ error: 'Supplier not found' });
  res.json(d);
});

app.patch('/api/suppliers/:id', (req, res) => {
  const w = ws(req);
  const id = idParam.safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: 'Bad id' });
  const row = getRow(w, id.data);
  if (!row) return res.status(404).json({ error: 'Supplier not found' });
  const p = SupplierSchema.partial().safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  const patch = Object.fromEntries(Object.entries(p.data).filter(([, v]) => v !== undefined)) as Record<string, string | number>;
  if (patch.status === 'approved') {
    const projected = { ...row, ...patch } as typeof row;
    const sc = scorecardFor(w, projected);
    if (sc.verdict === 'red') return res.status(409).json({ error: `Cannot approve: trust score ${sc.score} is red. ${sc.nextActions[0] ? 'Next: ' + sc.nextActions[0].label + '.' : ''}`.trim(), scorecard: sc });
  }
  const keys = Object.keys(patch);
  if (!keys.length) return res.json(detail(w, id.data));
  getDb().prepare(`UPDATE suppliers SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE ws = ? AND id = ?`).run(...keys.map((k) => patch[k]), nowIso(), w, id.data);
  logEvent(w, id.data, patch.status && keys.length === 1 ? `Status changed to ${patch.status}` : `Updated ${keys.join(', ')}`);
  res.json(detail(w, id.data));
});

app.delete('/api/suppliers/:id', (req, res) => {
  const w = ws(req);
  const id = idParam.safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: 'Bad id' });
  const d = getDb();
  const r = d.prepare('DELETE FROM suppliers WHERE ws = ? AND id = ?').run(w, id.data);
  if (!r.changes) return res.status(404).json({ error: 'Supplier not found' });
  d.prepare('DELETE FROM evidence WHERE ws = ? AND supplier_id = ?').run(w, id.data);
  d.prepare('DELETE FROM events WHERE ws = ? AND supplier_id = ?').run(w, id.data);
  res.status(204).end();
});

app.post('/api/suppliers/:id/evidence', (req, res) => {
  const w = ws(req);
  const id = idParam.safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: 'Bad id' });
  if (!getRow(w, id.data)) return res.status(404).json({ error: 'Supplier not found' });
  const p = EvidenceSchema.safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  const e = p.data;
  getDb().prepare('INSERT INTO evidence (ws, supplier_id, kind, result, note, date) VALUES (?,?,?,?,?,?)').run(w, id.data, e.kind, e.result, e.note, e.date ?? today());
  logEvent(w, id.data, `Evidence: ${EVIDENCE_LABEL[e.kind]} → ${e.result}`);
  res.status(201).json(detail(w, id.data));
});

app.delete('/api/evidence/:id', (req, res) => {
  const w = ws(req);
  const id = idParam.safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: 'Bad id' });
  const d = getDb();
  const row = d.prepare('SELECT supplier_id, kind FROM evidence WHERE ws = ? AND id = ?').get(w, id.data) as { supplier_id: number; kind: keyof typeof EVIDENCE_LABEL } | undefined;
  if (!row) return res.status(404).json({ error: 'Evidence not found' });
  d.prepare('DELETE FROM evidence WHERE ws = ? AND id = ?').run(w, id.data);
  logEvent(w, row.supplier_id, `Evidence removed: ${EVIDENCE_LABEL[row.kind]}`);
  res.json(detail(w, row.supplier_id));
});

app.get('/api/dashboard', (req, res) => res.json(dashboard(ws(req))));

app.get('/api/export.csv', (req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="vendorvet-supplier-register.csv"');
  res.send(csvExport(ws(req)));
});

app.post('/api/reset', (req, res) => {
  const h = String(req.header('x-workspace') ?? '').toLowerCase();
  resetWorkspace(WS_RE.test(h) ? h : 'demo');
  res.json({ ok: true });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

export default app;
