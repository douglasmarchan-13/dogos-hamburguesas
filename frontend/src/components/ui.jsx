import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Minus, Plus, X } from 'lucide-react';

export const cx = (...c) => c.filter(Boolean).join(' ');

// ---------- Modal (bottom sheet en celular, centrado en tablet) ----------
export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', tone }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const widths = { sm: 'md:max-w-md', md: 'md:max-w-2xl', lg: 'md:max-w-4xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={cx('animate-slideup w-full max-h-[94dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-3xl md:rounded-3xl shadow-2xl', widths[size], tone === 'danger' && 'border-red-500/60')}>
        {title && (
          <div className="flex items-start gap-3 px-5 pt-5 pb-3 border-b border-slate-800">
            <div className="flex-1 min-w-0">
              <h2 className="text-xl md:text-2xl font-extrabold leading-tight">{title}</h2>
              {subtitle && <p className="text-slate-400 text-sm mt-0.5">{subtitle}</p>}
            </div>
            {onClose && (
              <button onClick={onClose} className="shrink-0 size-11 grid place-items-center rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95" aria-label="Cerrar">
                <X className="size-6" />
              </button>
            )}
          </div>
        )}
        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden scroll-thin px-5 py-4">{children}</div>
        {footer && <div className="px-5 pb-5 pt-3 border-t border-slate-800">{footer}</div>}
      </div>
    </div>
  );
}

// ---------- Botón grande ----------
const VARIANTS = {
  primary: 'bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-500',
  success: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-500',
  danger: 'bg-red-600 text-white hover:bg-red-500 disabled:bg-slate-700 disabled:text-slate-500',
  ghost: 'bg-slate-800 text-slate-100 hover:bg-slate-700 disabled:opacity-40',
  outline: 'border-2 border-slate-600 text-slate-100 hover:bg-slate-800 disabled:opacity-40',
};
export function Btn({ variant = 'ghost', size = 'md', className, children, ...props }) {
  const sizes = { sm: 'h-10 px-3 text-sm rounded-xl', md: 'h-12 px-4 text-base rounded-xl', lg: 'h-16 px-5 text-lg rounded-2xl', xl: 'h-20 px-6 text-xl rounded-2xl' };
  return (
    <button className={cx('inline-flex items-center justify-center gap-2 font-bold transition active:scale-[.97] select-none', VARIANTS[variant], sizes[size], className)} {...props}>
      {children}
    </button>
  );
}

// ---------- Control segmentado ----------
export function Segmented({ value, onChange, options, className, size = 'md' }) {
  return (
    <div className={cx('grid gap-1.5 p-1 rounded-2xl bg-slate-800/70', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => {
        const Icon = o.icon;
        const active = value === o.id;
        return (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={cx(
              'flex items-center justify-center gap-1.5 rounded-xl font-bold transition active:scale-95 px-2',
              size === 'lg' ? 'h-14 text-base' : 'h-11 text-sm',
              active ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-700'
            )}
          >
            {Icon && <Icon className="size-5 shrink-0" />}
            <span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Stepper +/- ----------
export function Stepper({ value, onChange, min = 0, max = 999, size = 'md' }) {
  const s = size === 'lg' ? 'size-14' : size === 'sm' ? 'size-9' : 'size-11';
  return (
    <div className="flex items-center gap-2">
      <button className={cx(s, 'grid place-items-center rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-90 disabled:opacity-30')} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="Menos">
        <Minus className="size-5" />
      </button>
      <span className={cx('min-w-8 text-center font-extrabold tabular-nums', size === 'lg' ? 'text-2xl' : 'text-lg')}>{value}</span>
      <button className={cx(s, 'grid place-items-center rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-90 disabled:opacity-30')} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Más">
        <Plus className="size-5" />
      </button>
    </div>
  );
}

// ---------- Etiquetas de preparación ----------
export function NoteTags({ notes, big }) {
  if (!notes?.length) return null;
  const tone = {
    remove: 'bg-red-500/15 text-red-300 border-red-500/40',
    add: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    info: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  };
  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {notes.map((n, i) =>
        n.type === 'item' ? (
          // Parte de un combo: renglón propio; sus notas van debajo.
          <span key={i} className={cx('basis-full font-extrabold text-slate-100', big ? 'text-base md:text-lg' : 'text-sm', i > 0 && 'mt-1')}>
            · {n.text}
          </span>
        ) : (
          <span key={i} className={cx('border rounded-md font-bold', big ? 'px-2 py-0.5 text-sm md:text-base' : 'px-1.5 py-px text-xs', tone[n.type])}>
            {n.text}
          </span>
        )
      )}
    </div>
  );
}

export function Card({ className, children, ...p }) {
  return <div className={cx('rounded-2xl bg-slate-900 border border-slate-800', className)} {...p}>{children}</div>;
}

export function MoneyInput({ value, onChange, placeholder = '0', autoFocus, className }) {
  return (
    <div className={cx('flex items-center rounded-xl bg-slate-950 border-2 border-slate-700 focus-within:border-amber-400 px-3', className)}>
      <span className="text-slate-400 text-xl font-bold">$</span>
      <input
        type="text"
        inputMode="decimal"
        autoFocus={autoFocus}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))}
        className="w-full bg-transparent h-14 px-2 text-2xl font-extrabold tabular-nums outline-none placeholder:text-slate-600"
      />
    </div>
  );
}

export const inputCls = 'w-full h-12 rounded-xl bg-slate-950 border-2 border-slate-700 focus:border-amber-400 outline-none px-3 text-base placeholder:text-slate-500';

// ---------- Confirmaciones y avisos (globales) ----------
const UIContext = createContext(null);

export function UIProvider({ children }) {
  const [confirmState, setConfirmState] = useState(null);
  const [toasts, setToasts] = useState([]);
  const resolver = useRef(null);

  const confirm = useCallback((opts) => {
    setConfirmState(opts);
    return new Promise((res) => (resolver.current = res));
  }, []);
  const close = (v) => {
    resolver.current?.(v);
    resolver.current = null;
    setConfirmState(null);
  };
  const toast = useCallback((text, tone = 'success') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  return (
    <UIContext.Provider value={{ confirm, toast }}>
      {children}
      <Modal
        open={!!confirmState}
        onClose={() => close(false)}
        size="sm"
        tone={confirmState?.danger ? 'danger' : undefined}
        title={
          <span className="flex items-center gap-2">
            {confirmState?.danger && <AlertTriangle className="size-6 text-red-400" />}
            {confirmState?.title}
          </span>
        }
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Btn size="lg" onClick={() => close(false)}>{confirmState?.cancelText || 'No, regresar'}</Btn>
            <Btn size="lg" variant={confirmState?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
              {confirmState?.confirmText || 'Sí, continuar'}
            </Btn>
          </div>
        }
      >
        <p className="text-slate-300 text-lg">{confirmState?.message}</p>
      </Modal>
      <div className="fixed top-3 inset-x-0 z-[60] flex flex-col items-center gap-2 pointer-events-none px-3">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              'animate-pop pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl font-bold text-base border',
              t.tone === 'error' ? 'bg-red-950 border-red-500 text-red-100' : 'bg-emerald-950 border-emerald-500 text-emerald-100'
            )}
          >
            {t.tone === 'error' ? <AlertTriangle className="size-5" /> : <CheckCircle2 className="size-5" />}
            {t.text}
          </div>
        ))}
      </div>
    </UIContext.Provider>
  );
}

export const useUI = () => useContext(UIContext);

export function useNow(interval = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return now;
}
