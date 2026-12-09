import { useState } from 'react';
import { AlertTriangle, PackagePlus } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { computeReport } from '../lib/report.js';
import { Btn, Card, Modal, Stepper, cx, inputCls, useUI } from '../components/ui.jsx';

export function RestockForm({ values, setValues, inventory }) {
  return (
    <div className="space-y-2">
      {inventory.map((i) => (
        <div key={i.id} className="flex items-center gap-3 rounded-xl bg-slate-800/50 p-2 pl-3">
          <span className="flex-1 min-w-0 font-bold leading-tight">{i.name}<span className="block text-xs text-slate-400">Actual: {i.qty}</span></span>
          <div className="flex gap-1">
            {[12, 24].map((n) => (
              <button key={n} onClick={() => setValues({ ...values, [i.id]: (Number(values[i.id]) || 0) + n })} className="h-12 px-2.5 rounded-lg bg-slate-700 font-bold text-sm">+{n}</button>
            ))}
          </div>
          <input type="text" inputMode="numeric" className={inputCls + ' !w-20 shrink-0 text-center text-xl font-black'} value={values[i.id]} onChange={(e) => setValues({ ...values, [i.id]: e.target.value.replace(/\D/g, '') })} />
        </div>
      ))}
    </div>
  );
}

export default function Inventory() {
  const { state, dispatch } = useStore();
  const { toast } = useUI();
  const [restock, setRestock] = useState(null);
  const r = computeReport(state);

  const openRestock = () => setRestock(Object.fromEntries(state.inventory.map((i) => [i.id, i.qty])));
  const save = () => {
    dispatch({ type: 'INV_SET_ALL', values: Object.fromEntries(Object.entries(restock).map(([k, v]) => [k, Number(v) || 0])) });
    setRestock(null);
    toast('Inventario actualizado');
  };

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Insumos críticos</h1>
          <p className="text-slate-400 text-sm">Se descuentan solos al cobrar cada venta.</p>
        </div>
        <Btn variant="primary" size="lg" onClick={openRestock}><PackagePlus className="size-6" /> Resurtir / Ajustar</Btn>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {state.inventory.map((i) => {
          const low = i.qty <= i.min;
          const pct = Math.min(100, (i.qty / Math.max(i.min * 4, 1)) * 100);
          return (
            <Card key={i.id} className={cx('p-4', low && 'border-red-500 bg-red-500/10')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-black text-lg">{i.name}</p>
                  <p className="text-sm text-slate-400">Usados en el turno: <b className="text-slate-200">{r.consumed[i.id] || 0}</b></p>
                </div>
                {low && <span className="flex items-center gap-1 text-red-300 font-black text-sm"><AlertTriangle className="size-5" /> STOCK BAJO</span>}
              </div>
              <div className="flex items-center justify-between mt-3">
                <p className={cx('text-5xl font-black tabular-nums', low ? 'text-red-300' : 'text-emerald-300')}>{i.qty}</p>
                <Stepper size="lg" value={i.qty} min={-999} onChange={(v) => dispatch({ type: 'INV_ADJUST', id: i.id, delta: v - i.qty })} />
              </div>
              <div className="h-2 rounded-full bg-slate-800 mt-3 overflow-hidden">
                <div className={cx('h-full', low ? 'bg-red-500' : 'bg-emerald-500')} style={{ width: `${Math.max(0, pct)}%` }} />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-400 mt-3">
                Alerta cuando queden
                <input type="text" inputMode="numeric" className="w-16 h-9 rounded-lg bg-slate-950 border border-slate-700 text-center font-bold text-slate-100" value={i.min} onChange={(e) => dispatch({ type: 'INV_UPDATE', id: i.id, patch: { min: Number(e.target.value.replace(/\D/g, '')) || 0 } })} />
                piezas
              </label>
            </Card>
          );
        })}
      </div>
      <Modal open={!!restock} onClose={() => setRestock(null)} title="Resurtir / Ajustar stock" subtitle="Captura el conteo físico de cada insumo"
        footer={<Btn variant="success" size="xl" className="w-full" onClick={save}>Guardar conteo</Btn>}>
        {restock && <RestockForm values={restock} setValues={setRestock} inventory={state.inventory} />}
      </Modal>
    </div>
  );
}
