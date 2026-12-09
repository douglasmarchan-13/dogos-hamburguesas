import { useEffect, useState } from 'react';
import { ArrowRightLeft, Banknote, CreditCard, Split, Check, Copy } from 'lucide-react';
import { Btn, Modal, MoneyInput, Segmented, cx, inputCls, useUI } from './ui.jsx';
import { money, parseAmount } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';

const METHODS = [
  { id: 'efectivo', label: 'Efectivo', icon: Banknote },
  { id: 'transferencia', label: 'SPEI', icon: ArrowRightLeft },
  { id: 'tarjeta', label: 'Tarjeta', icon: CreditCard },
  { id: 'mixto', label: 'Mixto', icon: Split },
];
const BILLS = [50, 100, 200, 500];

function BankCard() {
  const { state } = useStore();
  const { toast } = useUI();
  const s = state.settings;
  const copy = () => {
    navigator.clipboard?.writeText(s.clabe.replace(/\s/g, '')).then(() => toast('CLABE copiada'));
  };
  return (
    <div className="rounded-2xl bg-gradient-to-br from-sky-900/60 to-slate-900 border border-sky-700/60 p-4">
      <p className="text-sky-300 text-xs font-bold uppercase tracking-wider">Datos para transferencia</p>
      <p className="text-lg font-bold mt-1">{s.bankName}</p>
      <button onClick={copy} className="flex items-center gap-2 text-2xl md:text-3xl font-black tracking-wider tabular-nums mt-1 hover:text-sky-200">
        {s.clabe} <Copy className="size-5 text-sky-400" />
      </button>
      <p className="text-slate-300 mt-1">{s.accountHolder}</p>
    </div>
  );
}

export default function PaymentModal({ open, total, title = 'Cobrar', subtitle, onClose, onConfirm }) {
  const [method, setMethod] = useState('efectivo');
  const [received, setReceived] = useState(0);
  const [custom, setCustom] = useState('');
  const [terminal, setTerminal] = useState('Clip');
  const [reference, setReference] = useState('');
  const [mixCash, setMixCash] = useState('');
  const [mixOther, setMixOther] = useState('transferencia');

  useEffect(() => {
    if (open) {
      setMethod('efectivo');
      setReceived(0);
      setCustom('');
      setReference('');
      setMixCash('');
    }
  }, [open]);

  if (!open) return null;

  const cashReceived = custom ? parseAmount(custom) : received;
  const change = cashReceived - total;
  const mixCashAmt = Math.min(parseAmount(mixCash), total);
  const mixRest = Math.max(0, total - mixCashAmt);

  let canConfirm = true;
  let payment;
  if (method === 'efectivo') {
    canConfirm = cashReceived >= total;
    payment = { method, parts: [{ method: 'efectivo', amount: total }], received: cashReceived, change: Math.max(0, change) };
  } else if (method === 'transferencia') {
    payment = { method, reference, parts: [{ method: 'transferencia', amount: total }] };
  } else if (method === 'tarjeta') {
    payment = { method, terminal, reference, parts: [{ method: 'tarjeta', amount: total }] };
  } else {
    canConfirm = mixCashAmt > 0 && mixRest > 0;
    payment = {
      method, terminal: mixOther === 'tarjeta' ? terminal : undefined, received: mixCashAmt, change: 0,
      parts: [{ method: 'efectivo', amount: mixCashAmt }, { method: mixOther, amount: mixRest }],
    };
  }

  const confirmLabel = {
    efectivo: canConfirm ? (change > 0 ? `Cobrar · Cambio ${money(change)}` : 'Cobrar exacto') : `Faltan ${money(total - cashReceived)}`,
    transferencia: 'Transferencia recibida',
    tarjeta: 'Pago con tarjeta aprobado',
    mixto: canConfirm ? `Cobrar ${money(mixCashAmt)} + ${money(mixRest)}` : 'Captura el efectivo',
  }[method];

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={
        <Btn variant="success" size="xl" className="w-full" disabled={!canConfirm} onClick={() => onConfirm(payment)}>
          <Check className="size-7" strokeWidth={3} /> {confirmLabel}
        </Btn>
      }
    >
      <div className="text-center mb-4">
        <p className="text-slate-400 font-bold uppercase text-xs tracking-wider">Total a cobrar</p>
        <p className="text-5xl md:text-6xl font-black text-amber-300 tabular-nums">{money(total)}</p>
      </div>

      <Segmented value={method} onChange={setMethod} options={METHODS} size="lg" className="mb-5" />

      {method === 'efectivo' && (
        <div className="space-y-4">
          <div className="grid grid-cols-5 gap-2">
            <button onClick={() => { setReceived(total); setCustom(''); }} className="h-16 rounded-2xl bg-emerald-600/20 border-2 border-emerald-500 font-black text-emerald-100 active:scale-95">
              Exacto
            </button>
            {BILLS.map((b) => (
              <button
                key={b}
                onClick={() => { setReceived((r) => (custom ? 0 : r) + b); setCustom(''); }}
                className="h-16 rounded-2xl bg-slate-800 border-2 border-slate-700 hover:border-amber-400 text-xl font-black active:scale-95 tabular-nums"
              >
                ${b}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
            <MoneyInput value={custom} onChange={setCustom} placeholder={received ? String(received) : 'Otro monto'} />
            <Btn size="lg" onClick={() => { setReceived(0); setCustom(''); }}>Limpiar</Btn>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-800/60 p-4">
              <p className="text-slate-400 text-sm font-bold">Recibido</p>
              <p className="text-3xl font-black tabular-nums">{money(cashReceived)}</p>
            </div>
            <div className={cx('rounded-2xl p-4', cashReceived >= total && cashReceived > 0 ? 'bg-emerald-500/15 border-2 border-emerald-500' : 'bg-slate-800/60')}>
              <p className="text-slate-400 text-sm font-bold">Cambio a devolver</p>
              <p className={cx('text-4xl font-black tabular-nums', change >= 0 ? 'text-emerald-300' : 'text-slate-500')}>{money(Math.max(0, change))}</p>
            </div>
          </div>
        </div>
      )}

      {method === 'transferencia' && (
        <div className="space-y-3">
          <BankCard />
          <input className={inputCls} placeholder="Referencia / últimos dígitos (opcional)" value={reference} onChange={(e) => setReference(e.target.value)} />
          <p className="text-slate-400 text-sm">Verifica en tu app del banco que la transferencia llegó antes de confirmar.</p>
        </div>
      )}

      {method === 'tarjeta' && (
        <div className="space-y-3">
          <p className="text-slate-300">Cobra <b className="text-amber-300">{money(total)}</b> en la terminal externa y confirma cuando salga aprobado.</p>
          <Segmented value={terminal} onChange={setTerminal} size="lg" options={[{ id: 'Clip', label: 'Clip' }, { id: 'Mercado Pago', label: 'Mercado Pago' }, { id: 'Otra', label: 'Otra' }]} />
          <input className={inputCls} placeholder="No. de autorización (opcional)" value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
      )}

      {method === 'mixto' && (
        <div className="space-y-4">
          <div>
            <p className="text-sm font-bold text-slate-400 mb-2">1. Parte en efectivo</p>
            <div className="grid grid-cols-4 gap-2 mb-2">
              {BILLS.filter((b) => b < total).concat(BILLS.filter((b) => b < total).length ? [] : [Math.floor(total / 2)]).map((b) => (
                <button key={b} onClick={() => setMixCash(String(b))} className="h-14 rounded-xl bg-slate-800 border-2 border-slate-700 hover:border-amber-400 text-lg font-black active:scale-95">
                  ${b}
                </button>
              ))}
            </div>
            <MoneyInput value={mixCash} onChange={setMixCash} placeholder="Efectivo recibido" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-400 mb-2">2. El resto por</p>
            <Segmented value={mixOther} onChange={setMixOther} size="lg" options={[{ id: 'transferencia', label: 'Transferencia', icon: ArrowRightLeft }, { id: 'tarjeta', label: 'Tarjeta', icon: CreditCard }]} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-800/60 p-4">
              <p className="text-slate-400 text-sm font-bold">Efectivo</p>
              <p className="text-3xl font-black tabular-nums">{money(mixCashAmt)}</p>
            </div>
            <div className="rounded-2xl bg-sky-500/15 border-2 border-sky-500 p-4">
              <p className="text-slate-300 text-sm font-bold">Resto por {mixOther === 'tarjeta' ? 'tarjeta' : 'SPEI'}</p>
              <p className="text-3xl font-black tabular-nums text-sky-200">{money(mixRest)}</p>
            </div>
          </div>
          {mixOther === 'transferencia' && mixRest > 0 && <BankCard />}
        </div>
      )}
    </Modal>
  );
}
