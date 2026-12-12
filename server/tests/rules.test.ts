import { describe, expect, it } from 'vitest';
import { analyseGstin, gstinCheckDigit, makeGstin, nameSimilarity, expectedPanInitial } from '../src/rules.js';
import { scoreSupplier, type SupplierInput } from '../src/score.js';

describe('GSTIN rules', () => {
  it('computes the GSTN check digit for the published sample GSTIN', () => {
    // 27AAPFU0939F1ZV is the sample GSTIN used in GSTN documentation
    expect(gstinCheckDigit('27AAPFU0939F1Z')).toBe('V');
    expect(analyseGstin('27aapfu0939f1zv').valid).toBe(true);
  });
  it('flags a wrong check digit and explains it', () => {
    const a = analyseGstin('27AAPFU0939F1ZA');
    expect(a.formatOk).toBe(true);
    expect(a.checksumOk).toBe(false);
    expect(a.expectedCheckDigit).toBe('V');
    expect(a.problems.join(' ')).toMatch(/Check digit should be "V"/);
  });
  it('decodes state, PAN and holder type', () => {
    const g = makeGstin('29', 'AAKCK4821M');
    const a = analyseGstin(g);
    expect(a).toMatchObject({ valid: true, stateCode: '29', stateName: 'Karnataka', pan: 'AAKCK4821M', panHolder: 'Company' });
  });
  it('rejects bad length, bad pattern and unknown state codes', () => {
    expect(analyseGstin('29ABC').formatOk).toBe(false);
    expect(analyseGstin('29AAKCK4821M1Y5').formatOk).toBe(false);
    const g = makeGstin('99', 'AAKCK4821M');
    expect(analyseGstin(g).valid).toBe(false);
  });
});

describe('name helpers', () => {
  it('ignores legal suffixes when matching names', () => {
    expect(nameSimilarity('Kaveri Corrugated Boxes Private Limited', 'Kaveri Corrugated Boxes Pvt Ltd')).toBe(1);
    expect(nameSimilarity('S K Enterprises', 'Deccan Fasteners Pvt Ltd')).toBe(0);
    expect(expectedPanInitial('M/s The Hebbal Print House')).toBe('H');
  });
});

const base: SupplierInput = {
  legal_name: 'Kaveri Corrugated Boxes Pvt Ltd', constitution: 'private_ltd', gstin: makeGstin('29', 'AAKCK4821M'), pan: 'AAKCK4821M',
  udyam: 'UDYAM-KA-03-0045121', state_code: '29', ifsc: 'CNRB0001234', bank_account: '50210078812345', bank_holder: 'Kaveri Corrugated Boxes Private Limited',
  email: 'accounts@kavericorrugated.in', years_trading: 9, est_order_value: 180000,
};
const allEvidence = [
  { kind: 'gst_portal', result: 'pass' }, { kind: 'bank_proof', result: 'pass' }, { kind: 'reference', result: 'pass' },
  { kind: 'reference', result: 'pass' }, { kind: 'sample_order', result: 'pass' }, { kind: 'site_visit', result: 'pass' },
] as const;

describe('scorecard', () => {
  it('gives a fully verified supplier 100 and normal terms', () => {
    const s = scoreSupplier(base, [...allEvidence]);
    expect(s.score).toBe(100);
    expect(s.verdict).toBe('green');
    expect(s.terms.creditDays).toBe(30);
    expect(s.nextActions).toHaveLength(0);
  });
  it('caps a bad GSTIN at 30 even if everything else passes', () => {
    const g = base.gstin;
    const s = scoreSupplier({ ...base, gstin: g.slice(0, 14) + (g[14] === '7' ? '4' : '7') }, [...allEvidence]);
    expect(s.rawScore).toBeGreaterThan(70);
    expect(s.score).toBe(30);
    expect(s.verdict).toBe('red');
  });
  it('flags a borrowed GST registration and a mismatched payee', () => {
    const s = scoreSupplier({ ...base, gstin: makeGstin('29', 'AAKCR1111P'), bank_holder: 'S K Enterprises' }, []);
    expect(s.flags.some((f) => f.includes('PAN given does not match'))).toBe(true);
    expect(s.flags.some((f) => f.includes('different name'))).toBe(true);
    expect(s.verdict).toBe('red');
  });
  it('treats a shared bank account as a collusion flag', () => {
    const s = scoreSupplier(base, [...allEvidence], { gstin: [], bank: ['Udupi Cotton Bags'] });
    expect(s.score).toBeLessThanOrEqual(45);
    expect(s.verdict).toBe('red');
  });
  it('recommends a capped trial for a partly verified supplier', () => {
    const s = scoreSupplier({ ...base, est_order_value: 240000 }, [{ kind: 'gst_portal', result: 'pass' }, { kind: 'reference', result: 'pass' }]);
    expect(s.verdict).toBe('amber');
    expect(s.terms).toMatchObject({ maxAdvancePct: 20, firstOrderCap: 50000 });
    expect(s.nextActions[0].gain).toBeGreaterThan(0);
  });
  it('marks the PAN-initial check not applicable for proprietors', () => {
    const s = scoreSupplier({ ...base, constitution: 'proprietorship', pan: 'BXQPS6619K', gstin: makeGstin('29', 'BXQPS6619K') }, []);
    expect(s.checks.find((c) => c.key === 'pan_initial')?.status).toBe('na');
    expect(s.checks.find((c) => c.key === 'pan_type')?.status).toBe('pass');
  });
});
