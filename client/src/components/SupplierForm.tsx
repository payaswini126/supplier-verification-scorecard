import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, type Meta, type SupplierRow } from '../lib/api';
import GstinChecker from './GstinChecker';

export type FormValues = Omit<SupplierRow, 'id' | 'status' | 'created_at' | 'updated_at'>;
export const EMPTY: FormValues = {
  legal_name: '', category: 'Packaging', constitution: 'private_ltd', gstin: '', pan: '', udyam: '', state_code: '29', city: '',
  ifsc: '', bank_account: '', bank_holder: '', email: '', phone: '', years_trading: 0, est_order_value: 50000, notes: '',
};
/** SYNTHETIC example (fictional business) to try the form. GSTIN is built to pass the check digit. */
export const SAMPLE: FormValues = {
  legal_name: 'Basavanagudi Bamboo Crafts Pvt Ltd', category: 'Packaging', constitution: 'private_ltd', gstin: '29AAKCB7310R1Z1', pan: 'AAKCB7310R', udyam: 'UDYAM-KA-03-0076543',
  state_code: '29', city: 'Basavanagudi, Bengaluru', ifsc: 'CNRB0000611', bank_account: '061120034455', bank_holder: 'Basavanagudi Bamboo Crafts Private Limited',
  email: 'orders@bbcrafts.in', phone: '+91 80 2661 0042', years_trading: 4, est_order_value: 80000, notes: 'Bamboo gift boxes for corporate hampers.',
};

export default function SupplierForm({ initial, submitLabel, onSaved }: { initial: FormValues; submitLabel: string; onSaved: (v: FormValues) => Promise<void> }) {
  const [v, setV] = useState<FormValues>(initial);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Meta>('/api/meta').then(setMeta).catch(() => null); }, []);
  useEffect(() => { setV(initial); }, [initial]);

  const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) => setV((o) => ({ ...o, [k]: val }));
  const panFromGstin = v.gstin.length >= 12 ? v.gstin.slice(2, 12) : '';

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(''); setIssues({});
    try { await onSaved(v); }
    catch (x) {
      if (x instanceof ApiError && x.issues.length) setIssues(Object.fromEntries(x.issues.map((i) => [i.path, i.message])));
      setErr((x as Error).message);
    } finally { setBusy(false); }
  };

  const field = (k: keyof FormValues, label: string, props: Record<string, unknown> = {}) => (
    <label className={`field${issues[k] ? ' invalid' : ''}`}>
      <span>{label}</span>
      <input value={String(v[k] ?? '')} onChange={(e) => set(k, (props.type === 'number' ? Number(e.target.value) : e.target.value) as never)} aria-invalid={!!issues[k]} {...props} />
      {issues[k] && <small className="err">{issues[k]}</small>}
    </label>
  );

  return (
    <form className="s-form" onSubmit={submit} noValidate>
      <fieldset>
        <legend className="mono hud">01 · WHO ARE THEY</legend>
        {field('legal_name', 'Legal name (as on GST certificate)', { required: true, autoComplete: 'organization' })}
        <div className="row3">
          <label className="field"><span>Constitution</span>
            <select value={v.constitution} onChange={(e) => set('constitution', e.target.value)}>
              {meta?.constitutions.map((c) => <option key={c.key} value={c.key}>{c.label}</option>) ?? <option value={v.constitution}>{v.constitution}</option>}
            </select>
          </label>
          <label className="field"><span>Category</span>
            <select value={v.category} onChange={(e) => set('category', e.target.value)}>
              {(meta?.categories ?? [v.category]).map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          {field('years_trading', 'Years trading', { type: 'number', min: 0, max: 150 })}
        </div>
        <div className="row2">
          <label className="field"><span>State (supplier address)</span>
            <select value={v.state_code} onChange={(e) => set('state_code', e.target.value)}>
              {meta?.states.map((s) => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>) ?? <option value={v.state_code}>{v.state_code}</option>}
            </select>
          </label>
          {field('city', 'City / area')}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mono hud">02 · TAX IDS</legend>
        <div className="row2">
          <div>
            {field('gstin', 'GSTIN (15 characters)', { maxLength: 15, className: 'mono', spellCheck: false, onInput: (e: { currentTarget: HTMLInputElement }) => { e.currentTarget.value = e.currentTarget.value.toUpperCase(); } })}
            {v.gstin && <GstinChecker compact value={v.gstin} />}
          </div>
          <div>
            {field('pan', 'PAN', { maxLength: 10, className: 'mono' })}
            {panFromGstin && !v.pan && <button type="button" className="chip" onClick={() => set('pan', panFromGstin)}>Use {panFromGstin} from GSTIN</button>}
            {field('udyam', 'Udyam number (optional)', { placeholder: 'UDYAM-KA-03-0012345', className: 'mono' })}
          </div>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mono hud">03 · WHERE THE MONEY GOES</legend>
        <div className="row3">
          {field('bank_holder', 'Account holder name')}
          {field('bank_account', 'Account number', { inputMode: 'numeric', className: 'mono' })}
          {field('ifsc', 'IFSC', { maxLength: 11, className: 'mono' })}
        </div>
        <div className="row3">
          {field('email', 'Billing email', { type: 'email' })}
          {field('phone', 'Phone', { type: 'tel' })}
          {field('est_order_value', 'Typical order value (₹)', { type: 'number', min: 0, step: 1000 })}
        </div>
        <label className="field"><span>Notes</span><textarea rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></label>
      </fieldset>
      {err && <p className="toast bad" role="alert">{err}</p>}
      <div className="form-actions">
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}
