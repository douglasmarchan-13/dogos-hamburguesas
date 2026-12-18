import { useMemo, useState } from 'react';
import { ChefHat, Minus, Plus, ShoppingBag, Store, Trash2, MessageCircle, User, Zap, Receipt, X } from 'lucide-react';
import { ALL_CATEGORY } from '../lib/catalog.js';
import { useStore } from '../lib/store.jsx';
import { cartCount, cartTotal, isCustomizable } from '../lib/mods.js';
import { money } from '../lib/format.js';
import { Btn, NoteTags, Segmented, cx, useUI } from '../components/ui.jsx';
import CustomizeModal from '../components/CustomizeModal.jsx';
import PaymentModal from '../components/PaymentModal.jsx';

const MODE_OPTIONS = [
  { id: 'aqui', label: 'Aquí', icon: Store },
  { id: 'llevar', label: 'Llevar', icon: ShoppingBag },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
];
const QUICK_NAMES = ['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4'];

const CAT_COLORS = {
  dogos: 'from-orange-500/25 border-orange-500/40',
  hamburguesas: 'from-amber-500/25 border-amber-500/40',
  papas: 'from-yellow-500/20 border-yellow-500/30',
  refrescos: 'from-sky-500/25 border-sky-500/40',
};

function ProductCard({ product, onTap, onQuick, inCart }) {
  const custom = isCustomizable(product);
  return (
    <div className="relative">
      <button
        onClick={onTap}
        className={cx(
          'w-full h-full min-h-32 rounded-2xl border bg-gradient-to-br to-slate-900 p-3 text-left flex flex-col justify-between active:scale-[.96] transition hover:brightness-125',
          CAT_COLORS[product.category] || 'from-slate-700/30 border-slate-700'
        )}
      >
        <span className="text-4xl leading-none">{product.emoji}</span>
        <span>
          <span className="block font-extrabold text-base leading-tight line-clamp-2">{product.name}</span>
          <span className="block text-amber-300 font-black text-xl tabular-nums">{money(product.price)}</span>
        </span>
      </button>
      {inCart > 0 && (
        <span className="absolute top-2 left-12 min-w-7 h-7 px-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-sm grid place-items-center pointer-events-none">{inCart}</span>
      )}
      {custom && !product.options?.length && (
        <button
          onClick={onQuick}
          title="Agregar con todo (sin abrir opciones)"
          className="absolute top-2 right-2 h-10 px-2.5 rounded-xl bg-slate-950/80 border border-slate-600 text-amber-300 text-xs font-black flex items-center gap-1 active:scale-90"
        >
          <Zap className="size-4" /> Con todo
        </button>
      )}
    </div>
  );
}

function Ticket({ onCharge, onSend, onClose }) {
  const { state, dispatch } = useStore();
  const { confirm } = useUI();
  const { cart, cartMeta } = state;
  const total = cartTotal(cart);

  const clear = async () => {
    if (await confirm({ title: '¿Vaciar ticket?', message: 'Se quitarán todos los productos del ticket actual.', confirmText: 'Vaciar', danger: true })) {
      dispatch({ type: 'CART_CLEAR' });
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900">
      <div className="p-3 space-y-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 h-12 rounded-xl bg-slate-950 border-2 border-slate-700 focus-within:border-amber-400 px-3">
            <User className="size-5 text-slate-500 shrink-0" />
            <input
              value={cartMeta.customer}
              onChange={(e) => dispatch({ type: 'CART_META', meta: { customer: e.target.value } })}
              placeholder="Nombre / seña (ej. Juan - camisa roja)"
              className="w-full bg-transparent outline-none text-base placeholder:text-slate-500"
            />
            {cartMeta.customer && (
              <button onClick={() => dispatch({ type: 'CART_META', meta: { customer: '' } })} className="text-slate-500"><X className="size-5" /></button>
            )}
          </div>
          {onClose && (
            <button onClick={onClose} className="size-12 rounded-xl bg-slate-800 grid place-items-center lg:hidden" aria-label="Cerrar ticket"><X className="size-6" /></button>
          )}
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_NAMES.map((n) => (
            <button key={n} onClick={() => dispatch({ type: 'CART_META', meta: { customer: n } })} className={cx('h-9 px-3 rounded-lg text-sm font-bold shrink-0', cartMeta.customer === n ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300')}>
              {n}
            </button>
          ))}
        </div>
        <Segmented value={cartMeta.mode} onChange={(mode) => dispatch({ type: 'CART_META', meta: { mode } })} options={MODE_OPTIONS} />
      </div>

      <div className="flex-1 overflow-y-auto scroll-thin p-3 space-y-2">
        {cart.length === 0 && (
          <div className="h-full grid place-items-center text-center text-slate-500 py-10">
            <div>
              <Receipt className="size-14 mx-auto mb-2 opacity-40" />
              <p className="font-bold">Ticket vacío</p>
              <p className="text-sm">Toca un producto para agregarlo</p>
            </div>
          </div>
        )}
        {cart.map((l) => (
          <div key={l.key} className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-2.5 animate-pop">
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-extrabold leading-tight">
                  <span className="text-amber-300">{l.qty}×</span> {l.name}
                </p>
                <NoteTags notes={l.notes} />
              </div>
              <p className="font-black tabular-nums">{money(l.unitPrice * l.qty)}</p>
            </div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-slate-400 tabular-nums">{money(l.unitPrice)} c/u</span>
              <div className="flex items-center gap-1.5">
                <button onClick={() => dispatch({ type: 'CART_REMOVE', key: l.key })} className="size-10 rounded-lg bg-red-500/15 text-red-300 grid place-items-center active:scale-90" aria-label="Eliminar">
                  <Trash2 className="size-5" />
                </button>
                <button onClick={() => dispatch({ type: 'CART_QTY', key: l.key, delta: -1 })} className="size-10 rounded-lg bg-slate-700 grid place-items-center active:scale-90" aria-label="Menos">
                  <Minus className="size-5" />
                </button>
                <span className="w-7 text-center font-black text-lg tabular-nums">{l.qty}</span>
                <button onClick={() => dispatch({ type: 'CART_QTY', key: l.key, delta: 1 })} className="size-10 rounded-lg bg-slate-700 grid place-items-center active:scale-90" aria-label="Más">
                  <Plus className="size-5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-slate-800 space-y-2 bg-slate-900">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-slate-400 text-sm font-bold">{cartCount(cart)} productos</p>
            {cart.length > 0 && (
              <button onClick={clear} className="text-red-400 text-sm font-bold flex items-center gap-1 mt-1"><Trash2 className="size-4" /> Vaciar</button>
            )}
          </div>
          <p className="text-4xl font-black tabular-nums text-amber-300">{money(total)}</p>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Btn size="xl" variant="outline" disabled={!cart.length} onClick={onSend} title="Enviar a cocina y cobrar después" className="px-4">
            <ChefHat className="size-7" />
            <span className="text-sm leading-tight text-left hidden sm:block">Cobrar<br />después</span>
          </Btn>
          <Btn size="xl" variant="primary" disabled={!cart.length} onClick={onCharge}>
            COBRAR {cart.length > 0 && money(total)}
          </Btn>
        </div>
      </div>
    </div>
  );
}

export default function POS() {
  const { state, dispatch, actions } = useStore();
  const { toast } = useUI();
  const [cat, setCat] = useState('todos');
  const [customizing, setCustomizing] = useState(null);
  const [paying, setPaying] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const products = useMemo(
    () => state.products.filter((p) => p.active && (cat === 'todos' || p.category === cat)),
    [state.products, cat]
  );
  const qtyByProduct = useMemo(() => {
    const m = {};
    state.cart.forEach((l) => (m[l.productId] = (m[l.productId] || 0) + l.qty));
    return m;
  }, [state.cart]);

  const total = cartTotal(state.cart);
  const count = cartCount(state.cart);

  const add = (product, mods = null, qty = 1) => {
    dispatch({ type: 'CART_ADD', product, mods, qty });
  };
  const tap = (product) => (isCustomizable(product) ? setCustomizing(product) : add(product));

  const place = async (payment) => {
    if (busy || !state.cart.length) return;
    setBusy(true);
    try {
      const order = await actions.placeOrder(payment);
      setPaying(false);
      setTicketOpen(false);
      toast(
        payment
          ? `Orden #${order.number} cobrada${order.change ? ` · Cambio ${money(order.change)}` : ''} → Cocina`
          : `Orden #${order.number} enviada a cocina (por cobrar)`
      );
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const charge = (payment) => place(payment);
  const sendUnpaid = () => place(null);

  return (
    <div className="flex h-full min-h-0">
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex gap-2 p-3 overflow-x-auto no-scrollbar border-b border-slate-800 bg-slate-950/95 sticky top-0 z-10">
          {[ALL_CATEGORY, ...state.categories].map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={cx(
                'h-14 px-4 rounded-2xl font-extrabold text-base shrink-0 flex items-center gap-2 transition active:scale-95',
                cat === c.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              )}
            >
              <span className="text-xl">{c.emoji}</span> {c.label}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin p-3 pb-28 lg:pb-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} inCart={qtyByProduct[p.id] || 0} onTap={() => tap(p)} onQuick={() => add(p)} />
            ))}
          </div>
          {!products.length && <p className="text-center text-slate-500 py-16">No hay productos activos en esta categoría.</p>}
        </div>
      </div>

      {/* Ticket lateral en tablet / escritorio */}
      <aside className="hidden lg:flex w-[400px] xl:w-[440px] border-l border-slate-800 flex-col">
        <Ticket onCharge={() => setPaying(true)} onSend={sendUnpaid} />
      </aside>

      {/* Barra inferior + hoja del ticket en celular */}
      {count > 0 && !ticketOpen && (
        <div className="lg:hidden fixed bottom-20 md:bottom-4 inset-x-3 md:left-28 z-20 grid grid-cols-[1fr_auto] gap-2 animate-slideup">
          <button onClick={() => setTicketOpen(true)} className="h-16 rounded-2xl bg-slate-800 border border-slate-600 px-4 flex items-center justify-between font-extrabold shadow-xl">
            <span className="flex items-center gap-2"><Receipt className="size-6" /> Ver ticket ({count})</span>
            <span className="tabular-nums">{money(total)}</span>
          </button>
          <Btn size="lg" variant="primary" className="h-16 shadow-xl" onClick={() => setPaying(true)}>COBRAR</Btn>
        </div>
      )}
      {ticketOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/70 flex items-end" onMouseDown={(e) => e.target === e.currentTarget && setTicketOpen(false)}>
          <div className="w-full h-[92dvh] rounded-t-3xl overflow-hidden border-t border-slate-700 animate-slideup">
            <Ticket onCharge={() => setPaying(true)} onSend={sendUnpaid} onClose={() => setTicketOpen(false)} />
          </div>
        </div>
      )}

      <CustomizeModal
        product={customizing}
        onClose={() => setCustomizing(null)}
        onAdd={(mods, qty) => {
          add(customizing, mods, qty);
          setCustomizing(null);
        }}
      />
      <PaymentModal
        open={paying}
        total={total}
        title={busy ? 'Enviando orden…' : 'Cobrar orden'}
        subtitle={[state.cartMeta.customer, `${count} productos`].filter(Boolean).join(' · ')}
        onClose={() => setPaying(false)}
        onConfirm={charge}
      />
    </div>
  );
}
