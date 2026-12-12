import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncT } from 'node:sqlite';
import { makeGstin } from './rules.js';

// Loaded via require so bundlers keep the `node:` prefix of this builtin.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

let db: DatabaseSyncT | null = null;

/** Node's built-in SQLite, stored in /tmp (the only writable path on Vercel). */
export function getDb(): DatabaseSyncT {
  if (db) return db;
  db = new DatabaseSync(process.env.SQLITE_FILE || '/tmp/vendorvet.db');
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS workspaces (ws TEXT PRIMARY KEY, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL,
      legal_name TEXT NOT NULL, category TEXT NOT NULL, constitution TEXT NOT NULL,
      gstin TEXT NOT NULL, pan TEXT NOT NULL, udyam TEXT NOT NULL DEFAULT '',
      state_code TEXT NOT NULL, city TEXT NOT NULL,
      ifsc TEXT NOT NULL, bank_account TEXT NOT NULL, bank_holder TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
      years_trading INTEGER NOT NULL, est_order_value INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'prospect', notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS suppliers_ws ON suppliers(ws);
    CREATE TABLE IF NOT EXISTS evidence (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, supplier_id INTEGER NOT NULL,
      kind TEXT NOT NULL, result TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', date TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS evidence_sup ON evidence(supplier_id);
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, supplier_id INTEGER NOT NULL,
      at TEXT NOT NULL, message TEXT NOT NULL, score INTEGER);
  `);
  return db;
}

type Ev = [kind: string, result: 'pass' | 'fail', note: string, date: string];
interface SeedSupplier {
  legal_name: string; category: string; constitution: string; state: string; gstinState?: string; pan: string; gstinPan?: string;
  badCheck?: boolean; udyam?: string; city: string; ifsc: string; bank_account: string; bank_holder: string; email: string; phone: string;
  years: number; order: number; status: string; notes: string; evidence: Ev[];
}

/** SYNTHETIC demo register: fictional suppliers of a Bengaluru kitchenware D2C brand. Identifiers are generated, not real businesses. */
export const SEED: SeedSupplier[] = [
  { legal_name: 'Kaveri Corrugated Boxes Pvt Ltd', category: 'Packaging', constitution: 'private_ltd', state: '29', pan: 'AAKCK4821M', udyam: 'UDYAM-KA-03-0045121', city: 'Peenya, Bengaluru', ifsc: 'CNRB0001234', bank_account: '50210078812345', bank_holder: 'Kaveri Corrugated Boxes Private Limited', email: 'accounts@kavericorrugated.in', phone: '+91 80 4123 9087', years: 9, order: 180000, status: 'approved', notes: 'Main shipper-box vendor since 2025.',
    evidence: [['gst_portal', 'pass', 'Active, GSTR-1 and 3B filed monthly', '2026-11-02'], ['bank_proof', 'pass', 'Cancelled cheque matches', '2026-11-02'], ['reference', 'pass', 'Spoke to a Whitefield bakery, 3 yrs client', '2026-11-04'], ['reference', 'pass', 'Spoke to a D2C candle brand', '2026-11-05'], ['sample_order', 'pass', '200 boxes, burst test OK', '2026-11-12'], ['site_visit', 'pass', 'Plant visit, 2 corrugators', '2026-11-15']] },
  { legal_name: 'Rapid Ink Labels LLP', category: 'Labels & printing', constitution: 'llp', state: '27', pan: 'AATFR9054H', udyam: 'UDYAM-MH-19-0102233', city: 'Bhiwandi, Thane', ifsc: 'HDFC0000420', bank_account: '50200041177220', bank_holder: 'Rapid Ink Labels LLP', email: 'billing@rapidinklabels.com', phone: '+91 22 6612 4410', years: 6, order: 65000, status: 'approved', notes: 'Barcode and FSSAI label rolls.',
    evidence: [['gst_portal', 'pass', 'Active', '2026-10-20'], ['bank_proof', 'pass', 'Penny-drop name match', '2026-10-21'], ['reference', 'pass', 'Mumbai spice brand', '2026-10-22'], ['reference', 'pass', 'Pune cosmetics brand', '2026-10-23'], ['sample_order', 'pass', '5,000 labels, colours on spec', '2026-10-30']] },
  { legal_name: 'Shree Ganesh Polymers', category: 'Raw material', constitution: 'proprietorship', state: '33', pan: 'BXQPS6619K', udyam: 'UDYAM-TN-02-0034567', city: 'Hosur Road, Krishnagiri', ifsc: 'IOBA0002201', bank_account: '220101000045671', bank_holder: 'Shree Ganesh Polymers', email: 'sgpolymers.hosur@gmail.com', phone: '+91 94430 11872', years: 6, order: 120000, status: 'trial', notes: 'Food-grade PP granules for lids.',
    evidence: [['gst_portal', 'pass', 'Active, quarterly filer (QRMP)', '2026-11-20'], ['sample_order', 'pass', '50 kg lot, MFI within range', '2026-11-28'], ['reference', 'pass', 'Hosur moulder, 2 yrs', '2026-11-29']] },
  { legal_name: 'Malnad Steel Traders', category: 'Raw material', constitution: 'partnership', state: '29', pan: 'ABMFM3307Q', city: 'Shivamogga', ifsc: 'KARB0000512', bank_account: '5122000100078901', bank_holder: 'Malnad Steel Traders', email: 'malnadsteel@rediffmail.com', phone: '+91 81822 40561', years: 4, order: 240000, status: 'prospect', notes: 'SS 304 sheet quote 6% under current vendor.',
    evidence: [['gst_portal', 'pass', 'Active', '2026-12-05'], ['reference', 'pass', 'Shivamogga fabricator', '2026-12-08']] },
  { legal_name: 'Coastal Freight Movers', category: 'Logistics', constitution: 'partnership', state: '29', gstinState: '27', pan: 'AAJFC2290L', city: 'Mangaluru', ifsc: 'UTIB0000883', bank_account: '917020055512345', bank_holder: 'Coastal Freight Movers', email: 'ops@coastalfreight.co.in', phone: '+91 824 242 7780', years: 7, order: 90000, status: 'trial', notes: 'Part-truckload Bengaluru-Mumbai lane.',
    evidence: [['gst_portal', 'pass', 'Active, but registered in Maharashtra', '2026-11-25'], ['reference', 'pass', 'Mangaluru cashew exporter', '2026-11-26'], ['reference', 'pass', 'Hubballi furniture maker', '2026-11-27'], ['bank_proof', 'pass', 'Cancelled cheque matches', '2026-11-27']] },
  { legal_name: 'Hebbal Print House Pvt Ltd', category: 'Labels & printing', constitution: 'private_ltd', state: '29', pan: 'AAFCH7731R', udyam: 'UDYAM-KA-03-0098712', city: 'Hebbal, Bengaluru', ifsc: 'SBIN0004412', bank_account: '38812004561', bank_holder: 'Hebbal Print House Pvt Ltd', email: 'hello@hebbalprint.in', phone: '+91 80 2333 1029', years: 3, order: 45000, status: 'trial', notes: 'Recipe-card inserts.',
    evidence: [['gst_portal', 'pass', 'Active', '2026-11-10'], ['sample_order', 'fail', 'Colour shift on 30% of cards, delivered 9 days late', '2026-11-30']] },
  { legal_name: 'Nova Packaging Solutions Pvt Ltd', category: 'Packaging', constitution: 'private_ltd', state: '29', pan: 'AAHCN5512E', badCheck: true, city: 'Bommanahalli, Bengaluru', ifsc: 'ICIC0001777', bank_account: '177701503322', bank_holder: 'Nova Packaging Solutions', email: 'novapacksolutions@gmail.com', phone: '+91 99001 23456', years: 0, order: 300000, status: 'prospect', notes: 'Cold WhatsApp lead, 18% cheaper, wants 50% advance.',
    evidence: [] },
  { legal_name: 'Deccan Fasteners Pvt Ltd', category: 'Hardware', constitution: 'private_ltd', state: '36', pan: 'AAECD4470K', gstinPan: 'AAECR8812P', city: 'Balanagar, Hyderabad', ifsc: 'HDFC0001190', bank_account: '50100377712001', bank_holder: 'S K Enterprises', email: 'sales@deccanfasteners.in', phone: '+91 40 2377 5501', years: 2, order: 70000, status: 'prospect', notes: 'Asked to pay to a "sister concern" account.',
    evidence: [] },
  { legal_name: 'Udupi Cotton Bags', category: 'Packaging', constitution: 'proprietorship', state: '29', pan: 'CQRPN2208D', udyam: 'UDYAM-KA-15-0007781', city: 'Udupi', ifsc: 'HDFC0001190', bank_account: '50100377712001', bank_holder: 'Udupi Cotton Bags', email: 'udupicottonbags@gmail.com', phone: '+91 98450 77810', years: 3, order: 35000, status: 'prospect', notes: 'Reusable gift bags for Diwali hampers.',
    evidence: [['gst_portal', 'pass', 'Active', '2026-12-09']] },
  { legal_name: 'Lalbagh Eco Wraps', category: 'Packaging', constitution: 'proprietorship', state: '29', pan: 'DKLPR1189B', city: 'Jayanagar, Bengaluru', ifsc: 'KKBK0008061', bank_account: '8061220099', bank_holder: 'Lalbagh Eco Wraps', email: 'team@lalbaghecowraps.in', phone: '+91 97411 30022', years: 1, order: 25000, status: 'prospect', notes: 'Areca-leaf trays; new vendor, nothing checked yet.',
    evidence: [] },
];

export function seedGstin(s: SeedSupplier): string {
  const g = makeGstin(s.gstinState ?? s.state, s.gstinPan ?? s.pan, '1');
  if (!s.badCheck) return g;
  const last = g[14];
  return g.slice(0, 14) + (last === '7' ? '4' : '7');
}

export function seedWorkspace(ws: string, now: string): void {
  const d = getDb();
  const ins = d.prepare(`INSERT INTO suppliers (ws, legal_name, category, constitution, gstin, pan, udyam, state_code, city, ifsc, bank_account, bank_holder, email, phone, years_trading, est_order_value, status, notes, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insEv = d.prepare('INSERT INTO evidence (ws, supplier_id, kind, result, note, date) VALUES (?,?,?,?,?,?)');
  for (const s of SEED) {
    const r = ins.run(ws, s.legal_name, s.category, s.constitution, seedGstin(s), s.pan, s.udyam ?? '', s.state, s.city, s.ifsc, s.bank_account, s.bank_holder, s.email, s.phone, s.years, s.order, s.status, s.notes, now, now);
    const id = Number(r.lastInsertRowid);
    for (const e of s.evidence) insEv.run(ws, id, e[0], e[1], e[2], e[3]);
  }
}
