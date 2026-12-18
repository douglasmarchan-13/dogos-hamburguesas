import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { Btn, Modal, NoteTags, Segmented, Stepper, cx, inputCls } from './ui.jsx';
import { ONION_CODE } from '../lib/catalog.js';
import { useStore } from '../lib/store.jsx';
import { componentFor, defaultMods, describeMods, extrasPrice, isCombo, isCustomizable, slotCandidates } from '../lib/mods.js';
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


/** Opciones, ingredientes, agregados y nota de UN producto. setMods(patch) mezcla los cambios. */
function ModsEditor({ product, mods, setMods, extras, showNote = true }) {
  const ingredients = product.ingredients ?? [];
  const included = ingredients.filter((i) => i.included);
  const optional = ingredients.filter((i) => !i.included);
  const setIngredient = (code, on) => setMods({ ingredients: { ...mods.ingredients, [code]: on } });
  // "Con todo" = como viene en la receta; "Quitar todo" = sin los incluidos (los opcionales no cambian).
  const allIncluded = included.every((i) => mods.ingredients?.[i.code]);
  const setAllIncluded = (on) => setMods({ ingredients: { ...mods.ingredients, ...Object.fromEntries(included.map((i) => [i.code, on])) } });

  return (
    <>
      {product.options?.map((opt) => (
        <Section key={opt.id} title={opt.label}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {opt.choices.map((c) => (
              <button
                key={c}
                onClick={() => setMods({ choices: { ...mods.choices, [opt.id]: c } })}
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
                onChange={(v) => setMods({ cebollaStyle: v })}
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
        <Section title="Agregados con costo">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {extras.map((e) => {
              const n = mods.extras[e.id] || 0;
              return (
                <div key={e.id} className={cx('flex items-center justify-between gap-2 rounded-xl border-2 pl-3 pr-1.5 py-1.5', n ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700 bg-slate-800/40')}>
                  <button className="flex-1 text-left font-bold py-2" onClick={() => setMods({ extras: { ...mods.extras, [e.id]: n + 1 } })}>
                    +{e.label} <span className="text-amber-300">{money(e.price)}</span>
                  </button>
                  <Stepper size="sm" value={n} max={5} onChange={(v) => setMods({ extras: { ...mods.extras, [e.id]: v } })} />
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {showNote && (
        <Section title="Nota para cocina">
          <input className={inputCls} placeholder="Ej. bien dorado, salsa aparte…" value={mods.note} onChange={(e) => setMods({ note: e.target.value })} />
        </Section>
      )}
    </>
  );
}

/** Armado del combo: un producto por espacio; cada parte se puede personalizar. */
function ComboParts({ combo, mods, setMods, extras, products }) {
  const [open, setOpen] = useState(null);
  const setPart = (i, part) => setMods({ components: mods.components.map((c, n) => (n === i ? part : c)) });

  return combo.slots.map((slot, i) => {
    const candidates = slotCandidates(slot, products);
    const current = mods.components[i];
    const part = current && products.find((p) => p.id === current.productId);
    const customizable = part && isCustomizable(part);
    const partNotes = part ? describeMods(part, current.mods, extras) : [];
    return (
      <section key={i} className="mb-4 rounded-2xl border border-slate-700 bg-slate-900/40 p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-sm uppercase tracking-wider font-extrabold text-amber-300">{i + 1}. {slot.label}</h3>
          {customizable && (
            <button onClick={() => setOpen(open === i ? null : i)} className={cx('h-10 px-3 rounded-lg text-sm font-bold flex items-center gap-1', open === i ? 'bg-amber-400 text-slate-950' : 'bg-slate-800')}>
              {open === i ? <>Listo <ChevronUp className="size-4" /></> : <>Personalizar <ChevronDown className="size-4" /></>}
            </button>
          )}
        </div>
        {candidates.length > 1 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {candidates.map((p) => (
              <button
                key={p.id}
                onClick={() => current?.productId !== p.id && setPart(i, componentFor(p, extras))}
                className={cx('min-h-14 px-3 rounded-xl border-2 font-bold text-left flex items-center gap-2 active:scale-95', current?.productId === p.id ? 'bg-sky-500/20 border-sky-400 text-sky-100' : 'bg-slate-800/60 border-slate-700 text-slate-300')}
              >
                <span className="text-2xl">{p.emoji}</span>
                <span className="leading-tight">{p.name}</span>
              </button>
            ))}
          </div>
        )}
        {candidates.length === 1 && part && <p className="font-bold">{part.emoji} {part.name}</p>}
        {!candidates.length && <p className="text-sm font-bold text-red-300">No hay productos disponibles para este espacio. Revisa el combo en Menú.</p>}
        {open !== i && partNotes.length > 0 && <NoteTags notes={partNotes} />}
        {open === i && customizable && (
          <div className="mt-3 pt-3 border-t border-slate-700">
            <ModsEditor product={part} mods={current.mods} extras={extras} showNote={false}
              setMods={(patch) => setPart(i, { ...current, mods: { ...current.mods, ...patch } })} />
          </div>
        )}
      </section>
    );
  });
}

export default function CustomizeModal({ product, onClose, onAdd }) {
  const { extras, products } = useStore().state;
  const [mods, setMods] = useState(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product) {
      setMods(defaultMods(product, extras, products));
      setQty(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  if (!product || !mods) return null;
  const set = (patch) => setMods((m) => ({ ...m, ...patch }));
  const combo = isCombo(product);
  const unit = product.price + extrasPrice(mods, extras);
  const notes = describeMods(product, mods, extras, products);
  const missing = combo && mods.components.some((c) => !c);
  const subtitle = product.desc || (combo ? product.slots.map((s) => s.label).join(' + ') : '');

  return (
    <Modal
      open
      onClose={onClose}
      title={<span>{product.emoji} {product.name}</span>}
      subtitle={[subtitle, money(product.price)].filter(Boolean).join(' · ')}
      footer={
        <div className="space-y-3">
          {!combo && <div className="min-h-6">{notes.length ? <NoteTags notes={notes} /> : <span className="text-emerald-400 font-bold text-sm">✓ Con todo (normal)</span>}</div>}
          <div className="flex items-center gap-3">
            <Stepper value={qty} onChange={setQty} min={1} size="lg" />
            <Btn variant="primary" size="xl" className="flex-1" disabled={missing} onClick={() => onAdd(mods, qty)}>
              Agregar · {money(unit * qty)}
            </Btn>
          </div>
        </div>
      }
    >
      {combo && <ComboParts combo={product} mods={mods} setMods={set} extras={extras} products={products} />}
      <ModsEditor product={product} mods={mods} setMods={set} extras={extras} />
    </Modal>
  );
}
