import { useState } from 'react';
import { Clock, ShoppingBag, Store, MessageCircle, X, ChevronRight, Undo2, Banknote } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { clock, money, time } from '../lib/format.js';
import { Btn, NoteTags, cx, useNow, useUI } from '../components/ui.jsx';
import PaymentModal from '../components/PaymentModal.jsx';

const MODE_ICON = { aqui: Store, llevar: ShoppingBag, whatsapp: MessageCircle };
const MODE_LABEL = { aqui: 'Comer aquí', llevar: 'Para llevar', whatsapp: 'WhatsApp' };
const COLUMNS = [
  { id: 'nuevo', label: 'Nuevos', next: 'preparando', action: 'Preparar' },
  { id: 'preparando', label: 'En preparación', next: 'listo', action: 'Listo' },
  { id: 'listo', label: 'Listos para entregar', next: 'entregado', action: 'Entregado' },
];
const PREV = { preparando: 'nuevo', listo: 'preparando' };

function OrderCard({ order, col, now, canCharge, onAdvance, onPay, onCancel, onBack }) {
  const { state } = useStore();
  const mins = (now - order.createdAt) / 60000;
  const { yellowMinutes: y, redMinutes: r } = state.settings;
  const tone = mins >= r ? 'red' : mins >= y ? 'yellow' : 'green';
  const ModeIcon = MODE_ICON[order.mode] || Store;
  const toneCls = {
    green: 'border-emerald-500 bg-emerald-500/5',
    yellow: 'border-yellow-400 bg-yellow-400/10',
    red: 'border-red-500 bg-red-500/10 animate-urgent',
  }[tone];
  const badge = { green: 'bg-emerald-500 text-slate-950', yellow: 'bg-yellow-400 text-slate-950', red: 'bg-red-500 text-white' }[tone];

  return (
    <div className={cx('rounded-2xl border-2 p-3 animate-pop', toneCls)}>
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-3xl font-black leading-none">#{order.number}</p>
          <p className="font-bold truncate mt-1">{order.customer || 'Sin nombre'}</p>
          <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5"><ModeIcon className="size-3.5" /> {MODE_LABEL[order.mode]} · {time(order.createdAt)}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={cx('px-2 py-1 rounded-lg font-black tabular-nums flex items-center gap-1', badge)}><Clock className="size-4" /> {clock(now - order.createdAt)}</span>
          {order.paid
            ? <span className="text-xs font-bold text-emerald-400">PAGADO</span>
            : <span className="text-xs font-black text-red-300 bg-red-500/20 px-1.5 rounded">POR COBRAR {money(order.total)}</span>}
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {order.items.map((l) => (
          <li key={l.key} className="border-t border-slate-700/60 pt-2">
            <p className="text-lg font-extrabold leading-tight"><span className="text-amber-300">{l.qty}×</span> {l.name}</p>
            <NoteTags notes={l.notes} big />
          </li>
        ))}
      </ul>
      <div className="flex gap-2 mt-3">
        {canCharge && <button onClick={onCancel} className="size-14 shrink-0 rounded-xl bg-red-500/15 text-red-300 grid place-items-center" title="Cancelar orden"><X className="size-6" /></button>}
        {PREV[col.id] && <button onClick={onBack} className="size-14 shrink-0 rounded-xl bg-slate-800 grid place-items-center" title="Regresar"><Undo2 className="size-5" /></button>}
        {!order.paid && canCharge && <button onClick={onPay} className="size-14 shrink-0 rounded-xl bg-amber-400/20 text-amber-300 grid place-items-center" title="Cobrar"><Banknote className="size-6" /></button>}
        <Btn variant={col.id === 'listo' ? 'success' : 'primary'} size="lg" className="flex-1 h-14" onClick={onAdvance}>
          {col.action} <ChevronRight className="size-5" />
        </Btn>
      </div>
    </div>
  );
}

export default function Kitchen() {
  const { state, actions } = useStore();
  const { confirm, toast } = useUI();
  const canCharge = state.user.role !== 'cocina';
  const now = useNow(1000);
  const [payTarget, setPayTarget] = useState(null);
  const [showHistory, setShowHistory] = useState(false);

  const orders = state.orders;
  const byStatus = (s) => orders.filter((o) => o.status === s).sort((a, b) => a.createdAt - b.createdAt);
  const history = orders.filter((o) => ['entregado', 'cancelado'].includes(o.status)).sort((a, b) => b.statusAt - a.statusAt);

  /** Ejecuta una acción en el servidor y muestra el error si falla. */
  const run = async (fn, okMessage, tone) => {
    try {
      await fn();
      if (okMessage) toast(okMessage, tone);
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  };
  const setStatus = (o, status) => run(() => actions.setOrderStatus(o.id, status));
  const advance = (o, next) => {
    if (next === 'entregado' && !o.paid) {
      if (!canCharge) return toast(`La orden #${o.number} falta por cobrar: pásala a caja`, 'error');
      return setPayTarget({ order: o, thenDeliver: true });
    }
    setStatus(o, next);
  };
  const cancel = async (o) => {
    const ok = await confirm({
      title: `¿Cancelar orden #${o.number}?`,
      message: `Esta orden ya está en cocina${o.paid ? ' y está COBRADA: recuerda devolver el dinero. Los insumos regresarán al inventario.' : '.'}`,
      confirmText: 'Sí, cancelar', danger: true,
    });
    if (ok) run(() => actions.cancelOrder(o.id), `Orden #${o.number} cancelada`, 'error');
  };

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3">
      <div className="grid md:grid-cols-3 gap-3 items-start">
        {COLUMNS.map((col) => {
          const list = byStatus(col.id);
          return (
            <section key={col.id} className="rounded-2xl bg-slate-900/60 border border-slate-800 p-2 min-h-40">
              <h2 className="flex items-center justify-between px-2 py-1.5 font-black text-lg">
                {col.label} <span className="px-2.5 rounded-full bg-slate-800 text-amber-300">{list.length}</span>
              </h2>
              <div className="space-y-3">
                {list.map((o) => (
                  <OrderCard key={o.id} order={o} col={col} now={now} canCharge={canCharge}
                    onAdvance={() => advance(o, col.next)}
                    onBack={() => setStatus(o, PREV[col.id])}
                    onPay={() => setPayTarget({ order: o })}
                    onCancel={() => cancel(o)} />
                ))}
                {!list.length && <p className="text-center text-slate-600 py-8 text-sm">Sin órdenes</p>}
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-4">
        <Btn onClick={() => setShowHistory((v) => !v)}>{showHistory ? 'Ocultar' : 'Ver'} historial del turno ({history.length})</Btn>
        {showHistory && (
          <div className="mt-2 rounded-2xl border border-slate-800 divide-y divide-slate-800">
            {history.map((o) => (
              <div key={o.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="font-black w-12">#{o.number}</span>
                <span className="flex-1 truncate">{o.customer || 'Sin nombre'} · {o.items.reduce((s, l) => s + l.qty, 0)} prod.</span>
                <span className="text-slate-400">{time(o.statusAt)}</span>
                <span className={cx('font-bold w-24 text-right', o.status === 'cancelado' ? 'text-red-400 line-through' : 'text-emerald-300')}>{money(o.total)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <PaymentModal
        open={!!payTarget}
        total={payTarget?.order.total || 0}
        title={`Cobrar orden #${payTarget?.order.number}`}
        subtitle={payTarget?.order.customer}
        onClose={() => setPayTarget(null)}
        onConfirm={async (payment) => {
          const { order: o, thenDeliver } = payTarget;
          const ok = await run(async () => {
            const paid = await actions.payOrder(o.id, payment);
            if (thenDeliver) await actions.setOrderStatus(o.id, 'entregado');
            toast(`Orden #${o.number} cobrada${paid.change ? ` · Cambio ${money(paid.change)}` : ''}`);
          });
          if (ok) setPayTarget(null);
        }}
      />
    </div>
  );
}
