import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SupplierForm, { EMPTY, SAMPLE, type FormValues } from '../components/SupplierForm';
import { api, type Detail } from '../lib/api';
import { Reveal } from '../lib/motion';

export default function NewSupplier() {
  const nav = useNavigate();
  const [initial, setInitial] = useState<FormValues>(EMPTY);
  return (
    <main id="main" className="page narrow">
      <Reveal>
        <p className="mono hud">NEW SUPPLIER · DESK CHECKS RUN AS YOU TYPE</p>
        <h1 className="h1">Vet a new supplier</h1>
        <p className="lede">Enter what the supplier sent you. You’ll get an instant score from the identity and bank checks, then add evidence like GST portal status and reference calls.</p>
        <button type="button" className="chip big" onClick={() => setInitial({ ...SAMPLE })}>✦ Fill a sample supplier</button>
      </Reveal>
      <Reveal delay={0.08}>
        <SupplierForm initial={initial} submitLabel="Save and score →" onSaved={async (v) => {
          const d = await api<Detail>('/api/suppliers', { method: 'POST', body: JSON.stringify(v) });
          nav(`/app/s/${d.supplier.id}`);
        }} />
      </Reveal>
    </main>
  );
}
