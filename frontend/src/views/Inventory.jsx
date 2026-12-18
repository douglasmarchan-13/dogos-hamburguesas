import { useState } from 'react';
import { AlertTriangle, PackagePlus } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { EMPTY_REPORT } from '../lib/report.js';
import { Btn, Card, Modal, Stepper, cx, inputCls, useUI } from '../components/ui.jsx';

/** Valores iniciales del conteo físico: el stock teórico puede quedar negativo por ventas, pero un conteo no. */
export const countDefaults = (inventory) => Object.fromEntries(inventory.map((i) => [i.id, Math.max(0, Number(i.qty) || 0)]));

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

/** Mínimo de alerta: se edita localmente y se guarda al salir del campo (solo gerente). */
function MinStockInput({ supply, editable, onSave }) {
  const [draft, setDraft] = useState(null);
  if (!editable) return <b className="text-slate-100">{supply.min}</b>;
  const commit = () => {
    if (draft === null) return;
    const value = Number(draft) || 0;
    setDraft(null);
    if (value !== supply.min) onSave(value);
  };
  return (
    <input type="text" inputMode="numeric" className="w-16 h-9 rounded-lg bg-slate-950 border border-slate-700 text-center font-bold text-slate-100"
      value={draft ?? supply.min}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
  );
}

export default function Inventory() {
  const { state, actions } = useStore();
  const { toast } = useUI();
  const [restock, setRestock] = useState(null);
  const [saving, setSaving] = useState(false);
  const r = state.report || EMPTY_REPORT;
  const isAdmin = state.user.role === 'gerente';

  const run = async (fn, okMessage) => {
    try {
      await fn();
      if (okMessage) toast(okMessage);
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  };

  const openRestock = () => setRestock(countDefaults(state.inventory));
  const save = async () => {
    setSaving(true);
    const ok = await run(() => actions.restock(restock), 'Inventario actualizado');
    setSaving(false);
    if (ok) setRestock(null);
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
                <Stepper size="lg" value={i.qty} min={-999} onChange={(v) => run(() => actions.adjustSupply(i.id, v - i.qty))} />
              </div>
              <div className="h-2 rounded-full bg-slate-800 mt-3 overflow-hidden">
                <div className={cx('h-full', low ? 'bg-red-500' : 'bg-emerald-500')} style={{ width: `${Math.max(0, pct)}%` }} />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-400 mt-3">
                Alerta cuando queden
                <MinStockInput supply={i} editable={isAdmin} onSave={(minStock) => run(() => actions.updateSupply(i.id, { minStock }), 'Alerta actualizada')} />
                piezas
              </label>
            </Card>
          );
        })}
      </div>
      <Modal open={!!restock} onClose={() => setRestock(null)} title="Resurtir / Ajustar stock" subtitle="Captura el conteo físico de cada insumo"
        footer={<Btn variant="success" size="xl" className="w-full" onClick={save} disabled={saving}>{saving ? 'Guardando…' : 'Guardar conteo'}</Btn>}>
        {restock && <RestockForm values={restock} setValues={setRestock} inventory={state.inventory} />}
      </Modal>
    </div>
  );
}
