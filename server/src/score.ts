import { analyseGstin, CONSTITUTIONS, emailDomain, expectedPanInitial, FREE_EMAIL, IFSC_RE, nameSimilarity, PAN_HOLDER, STATES, UDYAM_RE, type Constitution } from './rules.js';

export type EvidenceKind = 'gst_portal' | 'bank_proof' | 'reference' | 'sample_order' | 'site_visit';
export type EvidenceResult = 'pass' | 'fail';

export interface SupplierInput {
  legal_name: string;
  constitution: Constitution;
  gstin: string;
  pan: string;
  udyam: string;
  state_code: string;
  ifsc: string;
  bank_account: string;
  bank_holder: string;
  email: string;
  years_trading: number;
  est_order_value: number;
}
export interface EvidenceRow { kind: EvidenceKind; result: EvidenceResult }
export interface Duplicates { gstin: string[]; bank: string[] }

export type CheckStatus = 'pass' | 'fail' | 'partial' | 'missing' | 'na';
export interface Check { key: string; group: 'Identity' | 'Bank' | 'Evidence' | 'Track record'; label: string; weight: number; earned: number; status: CheckStatus; detail: string; action?: string }
export type Verdict = 'green' | 'amber' | 'red';
export interface Scorecard {
  score: number; rawScore: number; verdict: Verdict; verdictLabel: string;
  terms: { maxAdvancePct: number; firstOrderCap: number | null; creditDays: number; summary: string };
  checks: Check[]; flags: string[]; nextActions: { label: string; gain: number }[];
  groups: { group: string; earned: number; weight: number }[];
}

export const EVIDENCE_LABEL: Record<EvidenceKind, string> = {
  gst_portal: 'GSTIN status checked on the GST portal',
  bank_proof: 'Cancelled cheque / penny-drop matches name',
  reference: 'Reference call with an existing customer',
  sample_order: 'Sample or trial order inspected',
  site_visit: 'Site or warehouse visit',
};

const c = (key: string, group: Check['group'], label: string, weight: number, status: CheckStatus, detail: string, action?: string, earnedOverride?: number): Check => ({
  key, group, label, weight, status, detail, action,
  earned: earnedOverride ?? (status === 'pass' ? weight : 0),
});

export function scoreSupplier(s: SupplierInput, evidence: EvidenceRow[], dup: Duplicates = { gstin: [], bank: [] }): Scorecard {
  const checks: Check[] = [];
  const flags: string[] = [];
  const caps: number[] = [];
  const g = analyseGstin(s.gstin);
  const pan = s.pan.trim().toUpperCase();
  const cons = CONSTITUTIONS[s.constitution];

  // ---------- Identity ----------
  checks.push(c('gstin', 'Identity', 'GSTIN format and check digit', 15, g.valid ? 'pass' : 'fail',
    g.valid ? `Valid GSTIN registered in ${g.stateName}.` : g.problems.join(' ') || 'Invalid GSTIN.', 'Ask the supplier for the GSTIN printed on a recent invoice and re-enter it'));
  if (!g.valid) { flags.push('GSTIN fails the GSTN check digit or format: treat as unverified.'); caps.push(30); }

  const panMatch = g.formatOk && g.pan === pan;
  checks.push(c('pan_gstin', 'Identity', 'PAN matches the PAN inside the GSTIN', 8, !g.formatOk ? 'missing' : panMatch ? 'pass' : 'fail',
    !g.formatOk ? 'Needs a well-formed GSTIN first.' : panMatch ? `Characters 3-12 of the GSTIN are ${pan}.` : `GSTIN carries PAN ${g.pan}, supplier gave ${pan}.`, 'Collect a PAN card copy and match it with the GSTIN'));
  if (g.formatOk && !panMatch) flags.push('PAN given does not match the GSTIN: possible borrowed or rented GST registration.');

  const holder = pan[3];
  const typeOk = holder === cons.pan;
  checks.push(c('pan_type', 'Identity', 'PAN holder type fits the declared constitution', 6, typeOk ? 'pass' : 'fail',
    `${cons.label} should have "${cons.pan}" as PAN 4th character; found "${holder}" (${PAN_HOLDER[holder] ?? 'unknown'}).`, 'Confirm whether the supplier is a proprietor, firm or company'));

  if (s.constitution === 'proprietorship' || s.constitution === 'huf') {
    checks.push(c('pan_initial', 'Identity', 'PAN 5th character matches the entity name', 3, 'na', 'Not applicable: for individuals it is the surname initial.'));
  } else {
    const exp = expectedPanInitial(s.legal_name);
    checks.push(c('pan_initial', 'Identity', 'PAN 5th character matches the entity name', 3, exp === pan[4] ? 'pass' : 'fail',
      `Legal name starts with "${exp ?? '?'}", PAN 5th character is "${pan[4]}".`, 'Check the legal name on the GST certificate'));
  }

  const stateOk = g.formatOk && g.stateCode === s.state_code;
  checks.push(c('state', 'Identity', 'GSTIN state matches the supplier address', 5, !g.formatOk ? 'missing' : stateOk ? 'pass' : 'fail',
    !g.formatOk ? 'Needs a well-formed GSTIN first.' : stateOk ? `Both say ${STATES[s.state_code]?.name}.` : `GSTIN is from ${g.stateName ?? g.stateCode}, address says ${STATES[s.state_code]?.name ?? s.state_code}. Inter-state billing changes IGST/CGST.`, 'Ask for the GSTIN of the branch that will invoice you'));

  if (g.formatOk && g.stateName && !stateOk) flags.push(`GSTIN is registered in ${g.stateName}, not the supplier's stated address: confirm which branch invoices you.`);

  const ud = UDYAM_RE.exec(s.udyam.trim().toUpperCase());
  if (!s.udyam.trim()) checks.push(c('udyam', 'Identity', 'Udyam (MSME) registration number', 3, 'missing', 'Not provided. Optional, but MSMEs get 45-day payment protection.', 'Ask whether the supplier is Udyam registered'));
  else checks.push(c('udyam', 'Identity', 'Udyam (MSME) registration number', 3, ud && ud[1] === STATES[s.state_code]?.abbr ? 'pass' : 'fail',
    ud ? (ud[1] === STATES[s.state_code]?.abbr ? `Format UDYAM-${ud[1]}-..-....... matches the state.` : `Udyam state ${ud[1]} differs from ${STATES[s.state_code]?.abbr}.`) : 'Should look like UDYAM-KA-03-0012345.', 'Re-check the Udyam certificate'));

  // ---------- Bank ----------
  const ifscOk = IFSC_RE.test(s.ifsc.trim().toUpperCase());
  checks.push(c('ifsc', 'Bank', 'IFSC format', 4, ifscOk ? 'pass' : 'fail', ifscOk ? `Bank code ${s.ifsc.slice(0, 4).toUpperCase()}.` : 'IFSC is 4 letters + 0 + 6 characters.', 'Re-enter the IFSC from a cancelled cheque'));
  const sim = nameSimilarity(s.bank_holder, s.legal_name);
  const simPct = Math.round(sim * 100);
  const holderStatus: CheckStatus = sim >= 0.6 ? 'pass' : sim >= 0.3 ? 'partial' : 'fail';
  checks.push(c('holder', 'Bank', 'Bank account holder name matches legal name', 8, holderStatus,
    `"${s.bank_holder}" vs "${s.legal_name}": ${simPct}% token match.`, 'Ask why payments should go to a differently named account', holderStatus === 'partial' ? 4 : undefined));
  if (holderStatus === 'fail') { flags.push('Payee bank account is in a different name: classic invoice-redirection risk.'); caps.push(45); }
  checks.push(c('bank_unique', 'Bank', 'Bank account not used by another supplier', 3, dup.bank.length ? 'fail' : 'pass',
    dup.bank.length ? `Same account as: ${dup.bank.join(', ')}.` : 'No other supplier in your register uses it.', 'Investigate the shared account before paying'));
  if (dup.bank.length) { flags.push(`Bank account shared with ${dup.bank.join(', ')}: possible duplicate or collusive vendor.`); caps.push(45); }
  if (dup.gstin.length) { flags.push(`GSTIN already on file for ${dup.gstin.join(', ')}.`); caps.push(45); }

  // ---------- Evidence ----------
  const ev = (k: EvidenceKind) => evidence.filter((e) => e.kind === k);
  const single = (k: EvidenceKind, weight: number, action: string, capOnFail: number) => {
    const rows = ev(k);
    const failed = rows.some((r) => r.result === 'fail');
    const passed = rows.some((r) => r.result === 'pass');
    if (failed) { flags.push(`${EVIDENCE_LABEL[k]}: FAILED.`); caps.push(capOnFail); }
    checks.push(c(k, 'Evidence', EVIDENCE_LABEL[k], weight, failed ? 'fail' : passed ? 'pass' : 'missing', failed ? 'Recorded as failed.' : passed ? 'Recorded as passed.' : 'Not done yet.', action));
  };
  single('gst_portal', 10, 'Search the GSTIN on the GST portal and confirm "Active" status and filing history', 25);
  single('bank_proof', 5, 'Collect a cancelled cheque or run a ₹1 penny-drop', 45);
  const refs = ev('reference');
  const refPass = refs.filter((r) => r.result === 'pass').length;
  const refFail = refs.some((r) => r.result === 'fail');
  if (refFail) { flags.push('A reference call raised concerns.'); caps.push(45); }
  checks.push(c('reference', 'Evidence', 'Two reference calls with existing customers', 10, refFail ? 'fail' : refPass >= 2 ? 'pass' : refPass === 1 ? 'partial' : 'missing',
    `${refPass} positive of 2 needed${refFail ? ', at least one negative' : ''}.`, 'Call a customer the supplier has served for 6+ months', refFail ? 0 : Math.min(refPass, 2) * 5));
  single('sample_order', 6, 'Place a small trial order and inspect quality and delivery time', 45);
  single('site_visit', 4, 'Visit the shop, factory or warehouse (or a video walk-through)', 45);

  // ---------- Track record ----------
  const y = s.years_trading;
  const yEarned = y >= 5 ? 7 : y >= 2 ? 4 : y >= 1 ? 2 : 0;
  checks.push(c('years', 'Track record', 'Years in business', 7, yEarned === 7 ? 'pass' : yEarned ? 'partial' : 'fail', `${y} year(s) trading.`, 'Ask for invoices from 2+ years ago', yEarned));
  if (y < 1) flags.push('Less than a year old: common profile of fly-by-night or fake-invoice firms.');
  const dom = emailDomain(s.email);
  checks.push(c('email', 'Track record', 'Business email domain', 3, !dom ? 'missing' : FREE_EMAIL.has(dom) ? 'fail' : 'pass',
    !dom ? 'No email given.' : FREE_EMAIL.has(dom) ? `${dom} is a free mailbox.` : `Uses ${dom}.`, 'Ask for an email on the company domain'));

  // ---------- Score ----------
  const applicable = checks.filter((x) => x.status !== 'na');
  const totalW = applicable.reduce((a, x) => a + x.weight, 0);
  const earned = applicable.reduce((a, x) => a + x.earned, 0);
  const rawScore = Math.round((100 * earned) / totalW);
  const score = Math.min(rawScore, ...caps);
  // Green needs a high score AND the two checks that protect the payment itself: live GST status and a verified payee account.
  const mustHave = (['gst_portal', 'bank_proof'] as const).every((k) => evidence.some((e) => e.kind === k && e.result === 'pass'));
  if (score >= 80 && !mustHave) flags.push('High score, but GST portal status and payee bank proof must both pass before normal credit terms.');
  const verdict: Verdict = score >= 80 && caps.length === 0 && mustHave ? 'green' : score >= 50 ? 'amber' : 'red';
  const order = Math.max(0, s.est_order_value);
  const terms = verdict === 'green'
    ? { maxAdvancePct: 0, firstOrderCap: null, creditDays: 30, summary: 'Approve: normal terms, pay on invoice with up to 30-day credit.' }
    : verdict === 'amber'
      ? { maxAdvancePct: 20, firstOrderCap: Math.min(order, 50000), creditDays: 0, summary: `Trial only: at most 20% advance and cap the first order at ₹${Math.min(order, 50000).toLocaleString('en-IN')}.` }
      : { maxAdvancePct: 0, firstOrderCap: 0, creditDays: 0, summary: 'Hold: no advance. Pay only on delivery and inspection, or finish verification first.' };

  const groups = (['Identity', 'Bank', 'Evidence', 'Track record'] as const).map((group) => {
    const xs = applicable.filter((x) => x.group === group);
    return { group, earned: xs.reduce((a, x) => a + x.earned, 0), weight: xs.reduce((a, x) => a + x.weight, 0) };
  });
  const nextActions = applicable
    .filter((x) => x.earned < x.weight && x.action)
    .map((x) => ({ label: x.action!, gain: Math.round((100 * (x.weight - x.earned)) / totalW) }))
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 4);

  return {
    score, rawScore, verdict,
    verdictLabel: verdict === 'green' ? 'Ready to buy' : verdict === 'amber' ? 'Trial order only' : 'Do not pay advance',
    terms, checks, flags, nextActions, groups,
  };
}
