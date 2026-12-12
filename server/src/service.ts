import { getDb, seedWorkspace } from './db.js';
import { scoreSupplier, type EvidenceRow, type Scorecard, type SupplierInput } from './score.js';
import { CONSTITUTIONS, STATES, type Constitution } from './rules.js';

export interface SupplierRow extends SupplierInput {
  id: number; ws: string; category: string; city: string; phone: string; status: string; notes: string; created_at: string; updated_at: string;
}
export interface EvidenceDbRow extends EvidenceRow { id: number; supplier_id: number; note: string; date: string }

export function nowIso(): string { return new Date().toISOString(); }
export function today(): string { return process.env.VENDORVET_TODAY || new Date().toISOString().slice(0, 10); }

export function ensureWorkspace(ws: string): void {
  const d = getDb();
  const row = d.prepare('SELECT ws FROM workspaces WHERE ws = ?').get(ws);
  if (row) return;
  d.prepare('INSERT INTO workspaces (ws, created_at) VALUES (?, ?)').run(ws, nowIso());
  seedWorkspace(ws, nowIso());
}

export function resetWorkspace(ws: string): void {
  const d = getDb();
  for (const t of ['events', 'evidence', 'suppliers', 'workspaces']) d.prepare(`DELETE FROM ${t} WHERE ws = ?`).run(ws);
  ensureWorkspace(ws);
}

const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '');

export function listRows(ws: string): SupplierRow[] {
  return getDb().prepare('SELECT * FROM suppliers WHERE ws = ? ORDER BY id').all(ws) as unknown as SupplierRow[];
}
export function getRow(ws: string, id: number): SupplierRow | undefined {
  return getDb().prepare('SELECT * FROM suppliers WHERE ws = ? AND id = ?').get(ws, id) as unknown as SupplierRow | undefined;
}
export function evidenceFor(ws: string, id: number): EvidenceDbRow[] {
  return getDb().prepare('SELECT id, supplier_id, kind, result, note, date FROM evidence WHERE ws = ? AND supplier_id = ? ORDER BY date, id').all(ws, id) as unknown as EvidenceDbRow[];
}

export function duplicatesFor(row: Pick<SupplierRow, 'id' | 'gstin' | 'ifsc' | 'bank_account'>, all: SupplierRow[]) {
  const others = all.filter((o) => o.id !== row.id);
  return {
    gstin: others.filter((o) => norm(o.gstin) === norm(row.gstin)).map((o) => o.legal_name),
    bank: others.filter((o) => norm(o.bank_account) === norm(row.bank_account) && norm(o.ifsc) === norm(row.ifsc)).map((o) => o.legal_name),
  };
}

export function scorecardFor(ws: string, row: SupplierRow, all = listRows(ws)): Scorecard {
  return scoreSupplier(row, evidenceFor(ws, row.id), duplicatesFor(row, all));
}

export function summary(ws: string, row: SupplierRow, all: SupplierRow[]) {
  const sc = scorecardFor(ws, row, all);
  return {
    id: row.id, legal_name: row.legal_name, category: row.category, city: row.city, state: STATES[row.state_code]?.name ?? row.state_code,
    constitution: CONSTITUTIONS[row.constitution as Constitution]?.label ?? row.constitution, gstin: row.gstin, status: row.status,
    est_order_value: row.est_order_value, years_trading: row.years_trading,
    score: sc.score, verdict: sc.verdict, verdictLabel: sc.verdictLabel, flags: sc.flags.length, topFlag: sc.flags[0] ?? null,
    terms: sc.terms.summary, updated_at: row.updated_at,
  };
}

export function logEvent(ws: string, supplierId: number, message: string): void {
  const row = getRow(ws, supplierId);
  const score = row ? scorecardFor(ws, row).score : null;
  getDb().prepare('INSERT INTO events (ws, supplier_id, at, message, score) VALUES (?,?,?,?,?)').run(ws, supplierId, nowIso(), message, score);
}

export function dashboard(ws: string) {
  const all = listRows(ws);
  const rows = all.map((r) => summary(ws, r, all));
  const by = (v: string) => rows.filter((r) => r.verdict === v);
  const exposure = (v: string) => by(v).reduce((a, r) => a + r.est_order_value, 0);
  const flagCounts = new Map<string, number>();
  for (const r of all) for (const f of scorecardFor(ws, r, all).flags) {
    const head = f.split(':')[0].replace(/ with .*/, '');
    const key = head.length > 64 ? head.slice(0, 62).replace(/\s+\S*$/, '') + '…' : head;
    flagCounts.set(key, (flagCounts.get(key) ?? 0) + 1);
  }
  const statuses = ['prospect', 'trial', 'approved', 'blocked'].map((s) => ({ status: s, count: rows.filter((r) => r.status === s).length }));
  return {
    total: rows.length,
    avgScore: rows.length ? Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length) : 0,
    verdicts: (['green', 'amber', 'red'] as const).map((v) => ({ verdict: v, count: by(v).length, exposure: exposure(v) })),
    atRiskValue: exposure('red'),
    flagged: rows.filter((r) => r.flags > 0).length,
    approvedButRisky: rows.filter((r) => r.status === 'approved' && r.verdict !== 'green').map((r) => r.legal_name),
    statuses,
    topFlags: [...flagCounts.entries()].map(([flag, count]) => ({ flag, count })).sort((a, b) => b.count - a.count).slice(0, 5),
    categories: [...new Set(rows.map((r) => r.category))].map((c) => {
      const xs = rows.filter((r) => r.category === c);
      return { category: c, count: xs.length, avgScore: Math.round(xs.reduce((a, r) => a + r.score, 0) / xs.length) };
    }),
  };
}

export function csvExport(ws: string): string {
  const all = listRows(ws);
  const head = ['id', 'legal_name', 'category', 'city', 'state', 'gstin', 'status', 'score', 'verdict', 'flags', 'est_order_value_inr', 'terms'];
  const esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = all.map((r) => { const s = summary(ws, r, all); return [s.id, s.legal_name, s.category, s.city, s.state, s.gstin, s.status, s.score, s.verdict, s.flags, s.est_order_value, s.terms].map(esc).join(','); });
  return [head.join(','), ...lines].join('\n') + '\n';
}
