import { useState } from 'react';
import { Trash2, Plus, Wallet } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { computeReport } from '../lib/report.js';
import { EXPENSE_PRESETS, PAYMENT_LABELS } from '../lib/catalog.js';
import { money, parseAmount, time } from '../lib/format.js';
import { Btn, Card, MoneyInput, inputCls, useUI } from '../components/ui.jsx';

export default function Cash() {
  const { state, dispatch } = useStore();
  const { confirm, toast } = useUI();
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const r = computeReport(state);

  const add = () => {
    const a = parseAmount(amount);
    if (!concept.trim() || a <= 0) return toast('Escribe concepto y monto', 'error');
    dispatch({ type: 'ADD_EXPENSE', concept: concept.trim(), amount: a });
    toast(`Gasto registrado: ${concept} ${money(a)}`);
    setConcept(''); setAmount('');
  };

  const movements = [
    ...r.sold.map((o) => ({ id: o.id, at: o.paidAt, label: `Orden #${o.number} · ${PAYMENT_LABELS[o.payment.method]}`, amount: o.total, cash: o.payment.parts.find((p) => p.method === 'efectivo')?.amount || 0 })),
    ...r.expenses.map((e) => ({ id: e.id, at: e.createdAt, label: e.concept, amount: -e.amount, expense: e })),
  ].sort((a, b) => b.at - a.at);

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 space-y-4 max-w-5xl mx-auto">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ['Fondo inicial', r.openingCash, 'text-slate-200'],
          ['Ventas efectivo', r.byMethod.efectivo, 'text-emerald-300'],
          ['Gastos', -r.totalExpenses, 'text-red-300'],
          ['Efectivo esperado', r.expectedCash, 'text-amber-300'],
        ].map(([l, v, c]) => (
          <Card key={l} className="p-4">
            <p className="text-slate-400 text-sm font-bold">{l}</p>
            <p className={`text-2xl md:text-3xl font-black tabular-nums ${c}`}>{money(v)}</p>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <h2 className="font-black text-xl flex items-center gap-2 mb-3"><Wallet className="size-6 text-amber-300" /> Registrar gasto / salida de efectivo</h2>
        <div className="flex flex-wrap gap-2 mb-3">
          {EXPENSE_PRESETS.map((p) => (
            <button key={p.concept} onClick={() => { setConcept(p.concept); setAmount(p.amount ? String(p.amount) : ''); }} className="h-11 px-3 rounded-xl bg-slate-800 font-bold text-sm hover:bg-slate-700">
              {p.concept}{p.amount ? ` · ${money(p.amount)}` : ''}
            </button>
          ))}
        </div>
        <div className="grid md:grid-cols-[1fr_200px_auto] gap-2">
          <input className={inputCls + ' h-14'} placeholder="Concepto (ej. Compra de hielo)" value={concept} onChange={(e) => setConcept(e.target.value)} />
          <MoneyInput value={amount} onChange={setAmount} />
          <Btn variant="danger" size="lg" onClick={add}><Plus className="size-6" /> Registrar</Btn>
        </div>
      </Card>

      <Card className="divide-y divide-slate-800">
        <h2 className="font-black text-lg p-4">Movimientos del turno</h2>
        {!movements.length && <p className="p-4 text-slate-500">Sin movimientos todavía.</p>}
        {movements.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className="text-slate-400 text-sm w-12">{time(m.at)}</span>
            <span className="flex-1 truncate font-semibold">{m.label}</span>
            <span className={`font-black tabular-nums ${m.amount < 0 ? 'text-red-300' : 'text-emerald-300'}`}>{m.amount < 0 ? '-' : '+'}{money(Math.abs(m.amount))}</span>
            {m.expense ? (
              <button className="size-10 rounded-lg bg-red-500/15 text-red-300 grid place-items-center" onClick={async () => {
                if (await confirm({ title: '¿Eliminar gasto?', message: `${m.expense.concept} · ${money(m.expense.amount)}`, confirmText: 'Eliminar', danger: true })) dispatch({ type: 'REMOVE_EXPENSE', id: m.id });
              }}><Trash2 className="size-5" /></button>
            ) : <span className="w-10" />}
          </div>
        ))}
      </Card>
    </div>
  );
}
