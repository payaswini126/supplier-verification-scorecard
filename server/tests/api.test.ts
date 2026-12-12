import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { makeGstin } from '../src/rules.js';

const WS = { 'x-workspace': 'test-ws-1' };
const newSupplier = {
  legal_name: 'Jayanagar Jute Works Pvt Ltd', category: 'Packaging', constitution: 'private_ltd', gstin: makeGstin('29', 'AAJCJ1234K'), pan: 'aajcj1234k',
  state_code: '29', city: 'Jayanagar, Bengaluru', ifsc: 'SBIN0001234', bank_account: '1234 5678 9012', bank_holder: 'Jayanagar Jute Works Private Limited',
  email: 'accounts@jayanagarjute.in', years_trading: 5, est_order_value: 60000,
};

describe('API', () => {
  it('health and meta', async () => {
    expect((await request(app).get('/api/health')).body.ok).toBe(true);
    const m = await request(app).get('/api/meta');
    expect(m.body.states.length).toBeGreaterThan(30);
  });

  it('seeds a demo register with a mix of verdicts', async () => {
    const r = await request(app).get('/api/suppliers').set(WS);
    expect(r.body.suppliers).toHaveLength(10);
    const verdicts = new Set(r.body.suppliers.map((s: { verdict: string }) => s.verdict));
    expect(verdicts).toEqual(new Set(['green', 'amber', 'red']));
    const nova = r.body.suppliers.find((s: { legal_name: string }) => s.legal_name.startsWith('Nova'));
    expect(nova.score).toBeLessThanOrEqual(30);
    const udupi = r.body.suppliers.find((s: { legal_name: string }) => s.legal_name.startsWith('Udupi'));
    expect(udupi.topFlag).toMatch(/Bank account shared/);
  });

  it('checks a GSTIN', async () => {
    const r = await request(app).post('/api/check/gstin').send({ gstin: '27AAPFU0939F1ZV' });
    expect(r.body).toMatchObject({ valid: true, stateName: 'Maharashtra' });
  });

  it('validates input with Zod', async () => {
    const r = await request(app).post('/api/suppliers').set(WS).send({ ...newSupplier, pan: '123', state_code: '99' });
    expect(r.status).toBe(400);
    const paths = r.body.issues.map((i: { path: string }) => i.path);
    expect(paths).toEqual(expect.arrayContaining(['pan', 'state_code']));
  });

  it('full CRUD + evidence lifecycle with score changes', async () => {
    const c = await request(app).post('/api/suppliers').set(WS).send(newSupplier);
    expect(c.status).toBe(201);
    const id = c.body.supplier.id;
    expect(c.body.supplier.pan).toBe('AAJCJ1234K');
    expect(c.body.supplier.bank_account).toBe('123456789012');
    const before = c.body.scorecard.score;

    const blocked = await request(app).patch(`/api/suppliers/${id}`).set(WS).send({ status: 'approved' });
    expect(blocked.status).toBe(200); // amber can be approved by a human, only red is blocked

    const e = await request(app).post(`/api/suppliers/${id}/evidence`).set(WS).send({ kind: 'gst_portal', result: 'pass', note: 'Active' });
    expect(e.status).toBe(201);
    expect(e.body.scorecard.score).toBeGreaterThan(before);
    const evId = e.body.evidence[0].id;

    const f = await request(app).post(`/api/suppliers/${id}/evidence`).set(WS).send({ kind: 'sample_order', result: 'fail' });
    expect(f.body.scorecard.verdict).toBe('red');
    const noApprove = await request(app).patch(`/api/suppliers/${id}`).set(WS).send({ status: 'approved' });
    expect(noApprove.status).toBe(409);

    const del = await request(app).delete(`/api/evidence/${evId}`).set(WS);
    expect(del.body.evidence).toHaveLength(1);

    const g = await request(app).get(`/api/suppliers/${id}`).set(WS);
    expect(g.body.events.length).toBeGreaterThanOrEqual(4);

    expect((await request(app).delete(`/api/suppliers/${id}`).set(WS)).status).toBe(204);
    expect((await request(app).get(`/api/suppliers/${id}`).set(WS)).status).toBe(404);
  });

  it('isolates workspaces and resets', async () => {
    await request(app).post('/api/suppliers').set({ 'x-workspace': 'other-ws' }).send(newSupplier);
    expect((await request(app).get('/api/suppliers').set({ 'x-workspace': 'other-ws' })).body.suppliers).toHaveLength(11);
    await request(app).post('/api/reset').set({ 'x-workspace': 'other-ws' });
    expect((await request(app).get('/api/suppliers').set({ 'x-workspace': 'other-ws' })).body.suppliers).toHaveLength(10);
  });

  it('dashboard and CSV export', async () => {
    const d = await request(app).get('/api/dashboard').set(WS);
    expect(d.body.total).toBe(10);
    expect(d.body.atRiskValue).toBeGreaterThan(0);
    const csv = await request(app).get('/api/export.csv').set(WS);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text.split('\n')[0]).toMatch(/^id,legal_name/);
  });

  it('unknown api routes return JSON 404', async () => {
    const r = await request(app).get('/api/nope');
    expect(r.status).toBe(404);
    expect(r.body.error).toBe('Not found');
  });
});
