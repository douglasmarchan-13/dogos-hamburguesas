import { useState } from 'react';
import { Pencil, Plus, Trash2, Eye, EyeOff, Tags, Check, X, Lock, Salad } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { money, parseAmount } from '../lib/format.js';
import { Btn, Card, Modal, MoneyInput, Segmented, cx, inputCls, useUI } from '../components/ui.jsx';

// Sin id: el servidor lo asigna al crear. Parte de los insumos obligatorios de la categoría.
const blank = (cat) => ({
  id: null, category: cat?.id ?? '', name: '', price: 0, emoji: cat?.emoji || '🍽️', active: true, kind: null,
  consumes: { ...(cat?.supplies || {}) }, options: [], ingredients: [],
});

const sameSupplies = (a = {}, b = {}) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

/**
 * Cuadrícula de insumos con su cantidad por pieza. value/onChange: { [supplyId]: cantidad }.
 * required: insumos obligatorios (no bajan de su cantidad y van primero).
 */
function SupplyGrid({ value, onChange, required = {} }) {
  const { state } = useStore();
  const items = [...state.inventory].sort((a, b) => (required[b.id] ? 1 : 0) - (required[a.id] ? 1 : 0));
  return (
    <div className="grid sm:grid-cols-2 gap-2">
      {items.map((i) => {
        const min = required[i.id] || 0;
        return (
          <label key={i.id} className={cx('flex items-center justify-between gap-2 rounded-xl px-3 py-2', min ? 'bg-amber-400/10 border border-amber-400/40' : 'bg-slate-800/50')}>
            <span className="min-w-0">
              <span className="font-semibold text-sm block truncate">{i.name}</span>
              {min > 0 && <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1"><Lock className="size-3" /> Obligatorio de la categoría</span>}
            </span>
            <input type="text" inputMode="numeric" className="w-14 h-10 shrink-0 rounded-lg bg-slate-950 border border-slate-700 text-center font-bold" value={value[i.id] || ''} placeholder="0"
              onChange={(e) => {
                const n = Math.max(Number(e.target.value.replace(/\D/g, '')) || 0, min);
                const next = { ...value };
                if (n) next[i.id] = n; else delete next[i.id];
                onChange(next);
              }} />
          </label>
        );
      })}
      {!state.inventory.length && <p className="text-sm text-slate-500">No hay insumos registrados.</p>}
    </div>
  );
}

/**
 * Ingredientes sin costo del producto. value: [{ id, code, label, included }].
 * Cada ingrediente: no lo lleva / incluido (el cliente puede quitarlo) / opcional (el cliente puede pedirlo).
 * También permite crear uno nuevo ahí mismo (queda incluido).
 */
function ProductIngredients({ value, onChange }) {
  const { state, actions } = useStore();
  const { toast } = useUI();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const stateOf = (id) => {
    const found = value.find((v) => v.id === id);
    return !found ? 'none' : found.included ? 'included' : 'optional';
  };
  // Se guarda en el orden del catálogo de ingredientes.
  const setState = (ingredient, mode) => {
    const next = state.ingredients
      .map((i) => {
        const m = i.id === ingredient.id ? mode : stateOf(i.id);
        return m === 'none' ? null : { ...i, included: m === 'included' };
      })
      .filter(Boolean);
    onChange(next);
  };
  const create = async () => {
    const label = name.trim();
    if (!label) return;
    setBusy(true);
    try {
      const created = await actions.saveIngredient({ label });
      onChange([...value, { ...created, included: true }]);
      setName('');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const chip = (on, tone) => cx('h-9 px-2.5 rounded-lg text-xs font-bold transition', on ? tone : 'bg-slate-900 text-slate-400');
  return (
    <div className="space-y-2">
      <div className="grid sm:grid-cols-2 gap-2">
        {state.ingredients.map((i) => {
          const m = stateOf(i.id);
          return (
            <div key={i.id} className={cx('flex items-center justify-between gap-2 rounded-xl px-3 py-1.5', m === 'none' ? 'bg-slate-800/40' : 'bg-slate-800')}>
              <span className={cx('font-semibold text-sm truncate', m === 'none' && 'text-slate-500')}>{i.label}</span>
              <span className="flex gap-1 shrink-0">
                <button className={chip(m === 'none', 'bg-slate-600 text-white')} onClick={() => setState(i, 'none')}>No</button>
                <button className={chip(m === 'included', 'bg-emerald-500 text-slate-950')} onClick={() => setState(i, 'included')} title="Va por defecto; el cliente puede quitarlo">Incluido</button>
                <button className={chip(m === 'optional', 'bg-sky-500 text-slate-950')} onClick={() => setState(i, 'optional')} title="No va por defecto; el cliente puede pedirlo">Opcional</button>
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        <input className={inputCls} placeholder="Nuevo ingrediente (ej. Jamón, Huevo…)" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        <Btn variant="primary" disabled={!name.trim() || busy} onClick={create}><Plus className="size-5" /> Crear</Btn>
      </div>
    </div>
  );
}

function ProductForm({ product, onSave, onClose }) {
  const { state } = useStore();
  const [p, setP] = useState({ ...product, priceStr: String(product.price) });
  const [saving, setSaving] = useState(false);
  const category = state.categories.find((c) => c.id === p.category);
  // Los obligatorios aplican a productos nuevos y a los que cambian de categoría.
  const required = !product.id || p.category !== product.category ? category?.supplies || {} : {};
  const submit = async () => {
    const { priceStr, ...rest } = p;
    setSaving(true);
    const ok = await onSave({ ...rest, name: p.name.trim(), price: parseAmount(priceStr) });
    if (!ok) setSaving(false);
  };
  const set = (patch) => setP((x) => ({ ...x, ...patch }));
  // Al elegir categoría: su ícono y solo sus insumos por defecto (si es la categoría original de un producto existente, se respeta su receta).
  const pickCategory = (c) => {
    if (c.id === p.category) return;
    const original = product.id && c.id === product.category;
    set({ category: c.id, emoji: original ? product.emoji : c.emoji, consumes: { ...(original ? product.consumes : c.supplies) } });
  };
  return (
    <Modal open onClose={onClose} title={product.name ? 'Editar producto' : 'Nuevo producto'}
      footer={<Btn variant="success" size="xl" className="w-full" disabled={!p.name.trim() || !p.category || saving} onClick={submit}>{saving ? 'Guardando…' : 'Guardar'}</Btn>}>
      <div className="space-y-4">
        <div className="grid grid-cols-[80px_1fr] gap-2">
          <input className={inputCls + ' h-14 text-3xl text-center'} value={p.emoji} onChange={(e) => set({ emoji: e.target.value })} />
          <input className={inputCls + ' h-14 text-lg font-bold'} placeholder="Nombre" value={p.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <input className={inputCls} placeholder="Descripción (opcional)" value={p.desc || ''} onChange={(e) => set({ desc: e.target.value })} />
        <MoneyInput value={p.priceStr} onChange={(v) => set({ priceStr: v })} />
        <div>
          <p className="text-sm font-bold text-slate-400 mb-1">Categoría</p>
          <div className="flex flex-wrap gap-2">
            {state.categories.map((c) => (
              <button key={c.id} onClick={() => pickCategory(c)} className={cx('h-11 px-3 rounded-xl font-bold', p.category === c.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800')}>{c.emoji} {c.label}</button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-bold text-slate-400">Ingredientes</p>
          <p className="text-xs text-slate-500 mb-2"><b className="text-emerald-400">Incluido</b>: va por defecto y el cliente puede quitarlo. <b className="text-sky-400">Opcional</b>: no va, pero el cliente puede pedirlo sin costo.</p>
          <ProductIngredients value={p.ingredients || []} onChange={(ingredients) => set({ ingredients })} />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-400 mb-1">Agregados con costo (tocino, queso, carne…)</p>
          <Segmented value={p.kind || 'none'} onChange={(v) => set({ kind: v === 'none' ? null : v })} options={[{ id: 'none', label: 'No' }, { id: 'dogo', label: 'Sí · tipo dogo' }, { id: 'burger', label: 'Sí · tipo burger' }]} />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-400 mb-1">Insumos que descuenta por pieza</p>
          <SupplyGrid value={p.consumes} onChange={(consumes) => set({ consumes })} required={required} />
        </div>
      </div>
    </Modal>
  );
}

/** Una categoría editable: ícono, nombre e insumos obligatorios. Sin id = categoría nueva. */
function CategoryRow({ category, onSave, onDelete, onCancel }) {
  const { state } = useStore();
  const [c, setC] = useState({ emoji: category.emoji || '', label: category.label || '', supplies: { ...(category.supplies || {}) } });
  const [open, setOpen] = useState(!category.id);
  const [busy, setBusy] = useState(false);
  const dirty = !category.id || c.emoji !== category.emoji || c.label !== category.label || !sameSupplies(c.supplies, category.supplies);
  const save = async () => {
    setBusy(true);
    const ok = await onSave({ id: category.id, emoji: c.emoji.trim(), label: c.label.trim(), supplies: c.supplies });
    setBusy(false);
    if (ok && !category.id) onCancel?.();
  };
  const names = Object.entries(c.supplies)
    .map(([id, qty]) => { const s = state.inventory.find((i) => i.id === id); return s && `${qty > 1 ? `${qty}× ` : ''}${s.name}`; })
    .filter(Boolean);
  return (
    <div className="rounded-2xl bg-slate-800/40 p-2 space-y-2">
      <div className="flex items-center gap-2">
        <input className={inputCls + ' w-16 text-2xl text-center shrink-0'} value={c.emoji} placeholder="🍽️" onChange={(e) => setC({ ...c, emoji: e.target.value })} />
        <input className={inputCls + ' font-bold'} placeholder="Nombre de la categoría" value={c.label} autoFocus={!category.id}
          onChange={(e) => setC({ ...c, label: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && c.label.trim() && dirty && save()} />
        <button className="size-12 shrink-0 rounded-xl bg-emerald-500 text-slate-950 grid place-items-center disabled:bg-slate-800 disabled:text-slate-600" title="Guardar"
          disabled={!c.label.trim() || !dirty || busy} onClick={save}><Check className="size-5" /></button>
        {category.id ? (
          <button className="size-12 shrink-0 rounded-xl bg-red-500/15 text-red-300 grid place-items-center" title="Eliminar" onClick={onDelete}><Trash2 className="size-5" /></button>
        ) : (
          <button className="size-12 shrink-0 rounded-xl bg-slate-800 grid place-items-center" title="Cancelar" onClick={onCancel}><X className="size-5" /></button>
        )}
      </div>
      <button className="w-full text-left text-sm px-1 flex items-center gap-2" onClick={() => setOpen((o) => !o)}>
        <Lock className="size-4 text-amber-300 shrink-0" />
        <span className="flex-1 min-w-0 truncate text-slate-300">
          <span className="font-bold">Insumos obligatorios:</span> {names.length ? names.join(', ') : <span className="text-slate-500">ninguno</span>}
        </span>
        <span className="text-amber-300 font-bold shrink-0">{open ? 'Ocultar' : 'Editar'}</span>
      </button>
      {open && (
        <div className="space-y-1">
          <p className="text-xs text-slate-400 px-1">Todo producto nuevo de esta categoría los descuenta por pieza (ej. dogo: pan de dogo y salchicha).</p>
          <SupplyGrid value={c.supplies} onChange={(supplies) => setC({ ...c, supplies })} />
        </div>
      )}
    </div>
  );
}

/** Catálogo de ingredientes de la empresa: crear, renombrar y eliminar. */
function IngredientRow({ ingredient, usedBy, onSave, onDelete, onCancel }) {
  const [label, setLabel] = useState(ingredient.label || '');
  const [busy, setBusy] = useState(false);
  const dirty = label.trim() && label.trim() !== ingredient.label;
  const save = async () => {
    setBusy(true);
    const ok = await onSave({ id: ingredient.id, label: label.trim() });
    setBusy(false);
    if (ok && !ingredient.id) onCancel?.();
  };
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 min-w-0">
        <input className={inputCls + ' font-bold'} placeholder="Nombre del ingrediente (ej. Jamón)" value={label} autoFocus={!ingredient.id}
          onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && dirty && save()} />
        {ingredient.id && <p className="text-[11px] text-slate-500 px-1 mt-0.5">{usedBy ? `En ${usedBy} producto(s)` : 'Sin usar'}</p>}
      </div>
      <button className="size-12 shrink-0 rounded-xl bg-emerald-500 text-slate-950 grid place-items-center disabled:bg-slate-800 disabled:text-slate-600" title="Guardar"
        disabled={!dirty || busy} onClick={save}><Check className="size-5" /></button>
      {ingredient.id ? (
        <button className="size-12 shrink-0 rounded-xl bg-red-500/15 text-red-300 grid place-items-center" title="Eliminar" onClick={onDelete}><Trash2 className="size-5" /></button>
      ) : (
        <button className="size-12 shrink-0 rounded-xl bg-slate-800 grid place-items-center" title="Cancelar" onClick={onCancel}><X className="size-5" /></button>
      )}
    </div>
  );
}

function IngredientManager({ onClose, run }) {
  const { state, actions } = useStore();
  const { confirm } = useUI();
  const [adding, setAdding] = useState(false);
  const usedBy = (id) => state.products.filter((p) => p.ingredients?.some((i) => i.id === id)).length;
  const save = (ingredient) => run(() => actions.saveIngredient(ingredient), ingredient.id ? 'Ingrediente actualizado' : 'Ingrediente creado');
  const remove = async (i) => {
    const n = usedBy(i.id);
    const message = n ? `Se quitará de ${n} producto(s). Las órdenes ya hechas no cambian.` : undefined;
    if (await confirm({ title: `¿Eliminar ${i.label}?`, message, danger: true, confirmText: 'Eliminar' })) {
      run(() => actions.deleteIngredient(i.id), 'Ingrediente eliminado');
    }
  };
  return (
    <Modal open onClose={onClose} title="Ingredientes" subtitle="Sin costo. En cada producto eliges cuáles lleva; el cliente decide si los quita o los pide."
      footer={!adding && <Btn variant="primary" size="lg" className="w-full" onClick={() => setAdding(true)}><Plus className="size-5" /> Agregar ingrediente</Btn>}>
      <div className="space-y-2">
        {state.ingredients.map((i) => (
          <IngredientRow key={`${i.id}:${i.label}`} ingredient={i} usedBy={usedBy(i.id)} onSave={save} onDelete={() => remove(i)} />
        ))}
        {!state.ingredients.length && !adding && <p className="text-slate-400 text-sm">Aún no hay ingredientes.</p>}
        {adding && <IngredientRow ingredient={{}} onSave={save} onCancel={() => setAdding(false)} />}
      </div>
    </Modal>
  );
}

function CategoryManager({ onClose, run }) {
  const { state, actions } = useStore();
  const { confirm } = useUI();
  const [adding, setAdding] = useState(false);
  const save = (category) => run(() => actions.saveCategory(category), category.id ? 'Categoría actualizada' : 'Categoría creada');
  const remove = async (c) => {
    const count = state.products.filter((p) => p.category === c.id).length;
    if (count) {
      await confirm({ title: `No se puede eliminar ${c.label}`, message: `Tiene ${count} producto(s). Muévelos a otra categoría o elimínalos primero.`, confirmText: 'Entendido' });
      return;
    }
    if (await confirm({ title: `¿Eliminar ${c.label}?`, danger: true, confirmText: 'Eliminar' })) {
      run(() => actions.deleteCategory(c.id), 'Categoría eliminada');
    }
  };
  return (
    <Modal open onClose={onClose} title="Categorías" subtitle="Tipos de producto que aparecen en el punto de venta"
      footer={!adding && <Btn variant="primary" size="lg" className="w-full" onClick={() => setAdding(true)}><Plus className="size-5" /> Agregar categoría</Btn>}>
      <div className="space-y-2">
        {state.categories.map((c) => (
          <CategoryRow key={`${c.id}:${c.label}:${c.emoji}:${JSON.stringify(c.supplies)}`} category={c} onSave={save} onDelete={() => remove(c)} />
        ))}
        {adding && <CategoryRow category={{}} onSave={save} onCancel={() => setAdding(false)} />}
      </div>
    </Modal>
  );
}

export default function MenuEditor() {
  const { state, actions } = useStore();
  const { confirm, toast } = useUI();
  const [editing, setEditing] = useState(null);
  const [managingCategories, setManagingCategories] = useState(false);
  const [managingIngredients, setManagingIngredients] = useState(false);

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
  const save = async (product) => {
    const ok = await run(() => actions.saveProduct(product, !product.id), 'Producto guardado');
    if (ok) setEditing(null);
    return ok;
  };
  const remove = async (p) => {
    if (await confirm({ title: `¿Eliminar ${p.name}?`, message: 'Puedes ocultarlo en vez de eliminarlo. Si ya tiene ventas, el servidor no permitirá borrarlo.', danger: true, confirmText: 'Eliminar' })) {
      run(() => actions.deleteProduct(p.id), 'Producto eliminado');
    }
  };

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-black">Menú</h1>
        <div className="flex gap-2">
          <Btn onClick={() => setManagingCategories(true)}><Tags className="size-5" /> Categorías</Btn>
          <Btn onClick={() => setManagingIngredients(true)}><Salad className="size-5" /> Ingredientes</Btn>
          <Btn variant="primary" disabled={!state.categories.length} onClick={() => setEditing(blank(state.categories[0]))}><Plus className="size-5" /> Producto</Btn>
        </div>
      </div>
      {!state.categories.length && <p className="text-slate-400">Crea al menos una categoría para agregar productos.</p>}
      {state.categories.map((c) => (
        <Card key={c.id} className="overflow-hidden">
          <h2 className="font-black text-lg px-4 py-3 bg-slate-800/40">{c.emoji} {c.label}</h2>
          <div className="divide-y divide-slate-800">
            {state.products.filter((p) => p.category === c.id).map((p) => (
              <div key={p.id} className={cx('flex items-center gap-3 px-4 py-2', !p.active && 'opacity-40')}>
                <span className="text-2xl">{p.emoji}</span>
                <span className="flex-1 min-w-0"><span className="font-bold block truncate">{p.name}</span>{p.desc && <span className="text-xs text-slate-400">{p.desc}</span>}</span>
                <span className="font-black text-amber-300 tabular-nums">{money(p.price)}</span>
                <button className="size-10 rounded-lg bg-slate-800 grid place-items-center" title={p.active ? 'Ocultar' : 'Mostrar'} onClick={() => run(() => actions.setProductActive(p.id, !p.active))}>{p.active ? <Eye className="size-5" /> : <EyeOff className="size-5" />}</button>
                <button className="size-10 rounded-lg bg-slate-800 grid place-items-center" onClick={() => setEditing(p)}><Pencil className="size-5" /></button>
                <button className="size-10 rounded-lg bg-red-500/15 text-red-300 grid place-items-center" onClick={() => remove(p)}><Trash2 className="size-5" /></button>
              </div>
            ))}
          </div>
        </Card>
      ))}
      {editing && <ProductForm product={editing} onClose={() => setEditing(null)} onSave={save} />}
      {managingCategories && <CategoryManager onClose={() => setManagingCategories(false)} run={run} />}
      {managingIngredients && <IngredientManager onClose={() => setManagingIngredients(false)} run={run} />}
    </div>
  );
}
