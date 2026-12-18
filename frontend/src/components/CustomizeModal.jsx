import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Btn, Modal, NoteTags, Segmented, Stepper, cx, inputCls } from './ui.jsx';
import { ONION_CODE } from '../lib/catalog.js';
import { useStore } from '../lib/store.jsx';
import { defaultMods, describeMods, extrasPrice } from '../lib/mods.js';
import { money } from '../lib/format.js';

function Toggle({ on, label, isDefault = true, onClick }) {
  // Para ingredientes que van por defecto: apagado = "SIN". Para los opcionales: encendido = "CON".
  const removed = isDefault && !on;
  return (
    <button
      onClick={onClick}
      className={cx(
        'min-h-14 px-3 rounded-xl border-2 font-bold text-left flex items-center gap-2 transition active:scale-95',
        on && 'bg-emerald-500/15 border-emerald-500 text-emerald-100',
        removed && 'bg-red-500/15 border-red-500 text-red-200',
        !on && !removed && 'bg-slate-800/60 border-slate-700 text-slate-400'
      )}
    >
      <span className={cx('size-7 shrink-0 rounded-lg grid place-items-center', on ? 'bg-emerald-500 text-slate-950' : removed ? 'bg-red-500 text-white' : 'bg-slate-700')}>
        {on ? <Check className="size-5" strokeWidth={3} /> : removed ? <X className="size-5" strokeWidth={3} /> : <Plus className="size-4" />}
      </span>
      <span className="leading-tight">
        {removed && <span className="text-red-400 text-xs block">SIN</span>}
        <span className={cx(removed && 'line-through decoration-2')}>{label}</span>
      </span>
    </button>
  );
}

const Section = ({ title, right, children }) => (
  <section className="mb-5">
    <div className="flex items-center justify-between mb-2 gap-2">
      <h3 className="text-sm uppercase tracking-wider font-extrabold text-slate-400">{title}</h3>
      {right}
    </div>
    {children}
  </section>
);

export default function CustomizeModal({ product, onClose, onAdd }) {
  const extras = useStore().state.extras;
  const [mods, setMods] = useState(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product) {
      setMods(defaultMods(product, extras));
      setQty(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  if (!product || !mods) return null;
  const set = (patch) => setMods((m) => ({ ...m, ...patch }));
  const unit = product.price + extrasPrice(mods, extras);
  const notes = describeMods(product, mods, extras);
  const ingredients = product.ingredients ?? [];
  const included = ingredients.filter((i) => i.included);
  const optional = ingredients.filter((i) => !i.included);
  const setIngredient = (code, on) => set({ ingredients: { ...mods.ingredients, [code]: on } });
  // "Con todo" = como viene en la receta; "Quitar todo" = sin los incluidos (los opcionales no cambian).
  const allIncluded = included.every((i) => mods.ingredients?.[i.code]);
  const setAllIncluded = (on) => set({ ingredients: { ...mods.ingredients, ...Object.fromEntries(included.map((i) => [i.code, on])) } });

  return (
    <Modal
      open
      onClose={onClose}
      title={<span>{product.emoji} {product.name}</span>}
      subtitle={[product.desc, money(product.price)].filter(Boolean).join(' · ')}
      footer={
        <div className="space-y-3">
          <div className="min-h-6">{notes.length ? <NoteTags notes={notes} /> : <span className="text-emerald-400 font-bold text-sm">✓ Con todo (normal)</span>}</div>
          <div className="flex items-center gap-3">
            <Stepper value={qty} onChange={setQty} min={1} size="lg" />
            <Btn variant="primary" size="xl" className="flex-1" onClick={() => onAdd(mods, qty)}>
              Agregar · {money(unit * qty)}
            </Btn>
          </div>
        </div>
      }
    >
      {product.options?.map((opt) => (
        <Section key={opt.id} title={opt.label}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {opt.choices.map((c) => (
              <button
                key={c}
                onClick={() => set({ choices: { ...mods.choices, [opt.id]: c } })}
                className={cx('h-14 rounded-xl border-2 font-bold active:scale-95', mods.choices[opt.id] === c ? 'bg-sky-500/20 border-sky-400 text-sky-100' : 'bg-slate-800/60 border-slate-700 text-slate-300')}
              >
                {c}
              </button>
            ))}
          </div>
        </Section>
      ))}

      {included.length > 0 && (
        <Section
          title="Ingredientes · el cliente puede quitar"
          right={
            included.length > 1 && (
              <div className="flex gap-2">
                <button onClick={() => setAllIncluded(true)} className={cx('h-10 px-3 rounded-lg text-sm font-bold', allIncluded ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800')}>
                  Con todo
                </button>
                <button onClick={() => setAllIncluded(false)} className="h-10 px-3 rounded-lg text-sm font-bold bg-slate-800">
                  Quitar todo
                </button>
              </div>
            )
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {included.map((i) => (
              <Toggle key={i.code} label={i.label} on={!!mods.ingredients[i.code]} onClick={() => setIngredient(i.code, !mods.ingredients[i.code])} />
            ))}
          </div>
          {mods.ingredients[ONION_CODE] && (
            <div className="mt-2 flex items-center gap-3">
              <span className="text-sm text-slate-400 font-bold">Cebolla:</span>
              <Segmented
                className="w-56"
                value={mods.cebollaStyle || 'cruda'}
                onChange={(v) => set({ cebollaStyle: v })}
                options={[{ id: 'cruda', label: 'Cruda' }, { id: 'asada', label: 'Asada' }]}
              />
            </div>
          )}
        </Section>
      )}

      {optional.length > 0 && (
        <Section title="Opcionales sin costo · el cliente puede pedir">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {optional.map((i) => (
              <Toggle key={i.code} label={i.label} isDefault={false} on={!!mods.ingredients[i.code]} onClick={() => setIngredient(i.code, !mods.ingredients[i.code])} />
            ))}
          </div>
        </Section>
      )}

      {product.kind && extras.length > 0 && (
        <>
          <Section title="Agregados con costo">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {extras.map((e) => {
                const n = mods.extras[e.id] || 0;
                return (
                  <div key={e.id} className={cx('flex items-center justify-between gap-2 rounded-xl border-2 pl-3 pr-1.5 py-1.5', n ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700 bg-slate-800/40')}>
                    <button className="flex-1 text-left font-bold py-2" onClick={() => set({ extras: { ...mods.extras, [e.id]: n + 1 } })}>
                      +{e.label} <span className="text-amber-300">{money(e.price)}</span>
                    </button>
                    <Stepper size="sm" value={n} max={5} onChange={(v) => set({ extras: { ...mods.extras, [e.id]: v } })} />
                  </div>
                );
              })}
            </div>
          </Section>
        </>
      )}

      <Section title="Nota para cocina">
        <input className={inputCls} placeholder="Ej. bien dorado, salsa aparte…" value={mods.note} onChange={(e) => set({ note: e.target.value })} />
      </Section>
    </Modal>
  );
}
