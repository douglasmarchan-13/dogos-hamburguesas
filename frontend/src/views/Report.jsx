import { useState } from 'react';
import { Copy, Lock, Send, AlertTriangle, Trophy } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { buildWhatsAppSummary, computeReport } from '../lib/report.js';
import { duration, money, parseAmount, time } from '../lib/format.js';
import { Btn, Card, Modal, MoneyInput, useNow, useUI } from '../components/ui.jsx';

export default function Report() {
  const { state, dispatch } = useStore();
  const { confirm, toast } = useUI();
  const now = useNow(30000);
  const r = computeReport(state, now);
  const [closing, setClosing] = useState(false);
  const [counted, setCounted] = useState('');

  const countedNum = counted === '' ? null : parseAmount(counted);
  const summary = buildWhatsAppSummary(state, r, countedNum, now);
  const maxQty = r.topProducts[0]?.qty || 1;

  const copy = () => navigator.clipboard?.writeText(summary).then(() => toast('Resumen copiado'), () => toast('No se pudo copiar', 'error'));
  const whatsapp = () => {
    const phone = state.settings.ownerWhatsApp.replace(/\D/g, '');
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(summary)}`, '_blank');
  };
  const close = async () => {
    if (r.active.length || r.pendingPayment.length) {
      const ok = await confirm({ title: 'Hay órdenes pendientes', message: `${r.active.length} en cocina y ${r.pendingPayment.length} sin cobrar. Se archivarán al cerrar. ¿Continuar?`, danger: true, confirmText: 'Cerrar de todos modos' });
      if (!ok) return;
    }
    dispatch({ type: 'CLOSE_SHIFT', summary: { openedAt: r.shift.openedAt, totalSales: r.totalSales, byMethod: r.byMethod, totalExpenses: r.totalExpenses, expectedCash: r.expectedCash, countedCash: countedNum, orders: r.sold.length, text: summary } });
    setClosing(false);
    toast('Turno cerrado');
  };

  const Kpi = ({ label, value, cls = '' }) => (
    <Card className="p-4"><p className="text-slate-400 text-sm font-bold">{label}</p><p className={`text-2xl md:text-3xl font-black tabular-nums ${cls}`}>{value}</p></Card>
  );

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Corte de caja</h1>
          <p className="text-slate-400 text-sm">Turno abierto desde {time(r.shift.openedAt)} · {duration(r.shiftDuration)}</p>
        </div>
        <Btn variant="danger" size="lg" onClick={() => setClosing(true)}><Lock className="size-5" /> Cerrar turno</Btn>
      </div>

      {(r.active.length > 0 || r.pendingPayment.length > 0) && (
        <div className="rounded-2xl border border-yellow-500/50 bg-yellow-500/10 p-3 flex items-center gap-2 text-yellow-200 font-bold">
          <AlertTriangle className="size-5 shrink-0" /> {r.active.length} órdenes en cocina · {r.pendingPayment.length} sin cobrar ({money(r.pendingPayment.reduce((s, o) => s + o.total, 0))})
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi label="Total vendido" value={money(r.totalSales)} cls="text-amber-300" />
        <Kpi label="Órdenes" value={r.sold.length} />
        <Kpi label="Ticket promedio" value={money(r.avgTicket)} />
        <Kpi label="Cancelaciones" value={`${r.cancelled.length} · ${money(r.cancelledTotal)}`} cls="text-red-300" />
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <Card className="p-4 space-y-2">
          <h2 className="font-black text-lg">Ventas por método de pago</h2>
          {[['Efectivo', r.byMethod.efectivo, 'bg-emerald-500'], ['Transferencia SPEI', r.byMethod.transferencia, 'bg-sky-500'], ['Tarjeta', r.byMethod.tarjeta, 'bg-violet-500']].map(([l, v, c]) => (
            <div key={l}>
              <div className="flex justify-between font-bold"><span>{l}</span><span className="tabular-nums">{money(v)}</span></div>
              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden"><div className={`h-full ${c}`} style={{ width: `${r.totalSales ? (v / r.totalSales) * 100 : 0}%` }} /></div>
            </div>
          ))}
        </Card>
        <Card className="p-4">
          <h2 className="font-black text-lg mb-2">Efectivo en caja</h2>
          <div className="space-y-1 text-lg tabular-nums">
            <div className="flex justify-between"><span className="text-slate-400">Fondo inicial</span><span>{money(r.openingCash)}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">+ Ventas en efectivo</span><span className="text-emerald-300">{money(r.byMethod.efectivo)}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">– Gastos ({r.expenses.length})</span><span className="text-red-300">{money(r.totalExpenses)}</span></div>
            <div className="flex justify-between border-t border-slate-700 pt-2 font-black text-2xl"><span>Esperado</span><span className="text-amber-300">{money(r.expectedCash)}</span></div>
          </div>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <Card className="p-4">
          <h2 className="font-black text-lg mb-2 flex items-center gap-2"><Trophy className="size-5 text-amber-300" /> Más vendidos</h2>
          {!r.topProducts.length && <p className="text-slate-500">Aún no hay ventas.</p>}
          <div className="space-y-2">
            {r.topProducts.slice(0, 8).map((p) => (
              <div key={p.name}>
                <div className="flex justify-between text-sm font-bold"><span>{p.emoji} {p.name}</span><span className="tabular-nums">{p.qty} · {money(p.total)}</span></div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${(p.qty / maxQty) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-4">
          <h2 className="font-black text-lg mb-2">Insumos desplazados</h2>
          <div className="divide-y divide-slate-800">
            {state.inventory.map((i) => (
              <div key={i.id} className="flex justify-between py-2">
                <span className="font-semibold">{i.name}</span>
                <span className="tabular-nums"><b className="text-amber-300 text-lg">{r.consumed[i.id] || 0}</b> <span className="text-slate-500 text-sm">· quedan {i.qty}</span></span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={closing} onClose={() => setClosing(false)} title="Cerrar turno" subtitle="Cuenta el efectivo y manda el resumen al dueño" size="lg"
        footer={
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            <Btn size="lg" onClick={copy}><Copy className="size-5" /> Copiar</Btn>
            <Btn size="lg" variant="success" onClick={whatsapp}><Send className="size-5" /> WhatsApp</Btn>
            <Btn size="lg" variant="danger" className="col-span-2 md:col-span-1" onClick={close}><Lock className="size-5" /> Confirmar cierre</Btn>
          </div>
        }>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <p className="font-bold text-slate-300">Efectivo contado en caja</p>
            <MoneyInput value={counted} onChange={setCounted} placeholder={String(r.expectedCash)} />
            {countedNum != null && (() => {
              const d = countedNum - r.expectedCash;
              return <p className={`text-2xl font-black ${d === 0 ? 'text-emerald-300' : d > 0 ? 'text-sky-300' : 'text-red-300'}`}>{d === 0 ? '✓ Cuadra' : d > 0 ? `Sobrante ${money(d)}` : `Faltante ${money(-d)}`}</p>;
            })()}
            <p className="text-slate-400 text-sm">Esperado: <b>{money(r.expectedCash)}</b></p>
          </div>
          <pre className="whitespace-pre-wrap text-sm bg-slate-950 rounded-xl p-3 border border-slate-800 max-h-[50vh] overflow-y-auto scroll-thin font-sans">{summary}</pre>
        </div>
      </Modal>
    </div>
  );
}
