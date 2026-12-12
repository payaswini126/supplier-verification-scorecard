export type Verdict = 'green' | 'amber' | 'red';
export interface SupplierSummary {
  id: number; legal_name: string; category: string; city: string; state: string; constitution: string; gstin: string; status: string;
  est_order_value: number; years_trading: number; score: number; verdict: Verdict; verdictLabel: string; flags: number; topFlag: string | null; terms: string; updated_at: string;
}
export interface Check { key: string; group: string; label: string; weight: number; earned: number; status: 'pass' | 'fail' | 'partial' | 'missing' | 'na'; detail: string; action?: string }
export interface Scorecard {
  score: number; rawScore: number; verdict: Verdict; verdictLabel: string;
  terms: { maxAdvancePct: number; firstOrderCap: number | null; creditDays: number; summary: string };
  checks: Check[]; flags: string[]; nextActions: { label: string; gain: number }[]; groups: { group: string; earned: number; weight: number }[];
}
export interface GstinAnalysis { input: string; formatOk: boolean; checksumOk: boolean; valid: boolean; stateCode: string | null; stateName: string | null; pan: string | null; panHolder: string | null; entityNumber: string | null; expectedCheckDigit: string | null; problems: string[] }
export interface SupplierRow {
  id: number; legal_name: string; category: string; constitution: string; gstin: string; pan: string; udyam: string; state_code: string; city: string;
  ifsc: string; bank_account: string; bank_holder: string; email: string; phone: string; years_trading: number; est_order_value: number; status: string; notes: string; created_at: string; updated_at: string;
}
export interface Evidence { id: number; kind: string; result: 'pass' | 'fail'; note: string; date: string }
export interface Detail { supplier: SupplierRow; scorecard: Scorecard; evidence: Evidence[]; events: { id: number; at: string; message: string; score: number | null }[]; gstin: GstinAnalysis }
export interface Meta { states: { code: string; name: string; abbr: string }[]; constitutions: { key: string; label: string; pan: string }[]; evidenceKinds: { key: string; label: string }[]; categories: string[] }
export interface Dashboard {
  total: number; avgScore: number; verdicts: { verdict: Verdict; count: number; exposure: number }[]; atRiskValue: number; flagged: number;
  approvedButRisky: string[]; statuses: { status: string; count: number }[]; topFlags: { flag: string; count: number }[]; categories: { category: string; count: number; avgScore: number }[];
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public issues: { path: string; message: string }[] = []) { super(message); }
}

export function workspaceId(): string {
  try {
    let w = localStorage.getItem('vv-ws');
    if (!w) { w = 'ws-' + Math.random().toString(36).slice(2, 12); localStorage.setItem('vv-ws', w); }
    return w;
  } catch { return 'demo'; }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'x-workspace': workspaceId(), ...(init.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status, body.issues);
  return body as T;
}

export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
export const verdictText: Record<Verdict, string> = { green: 'Ready to buy', amber: 'Trial only', red: 'Hold payment' };
