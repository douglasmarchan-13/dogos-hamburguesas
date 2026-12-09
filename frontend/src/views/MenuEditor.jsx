import { useState } from 'react';
import { Pencil, Plus, Trash2, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { CATEGORIES } from '../lib/catalog.js';
import { money, parseAmount, uid } from '../lib/format.js';
import { Btn, Card, Modal, MoneyInput, Segmented, cx, inputCls, useUI } from '../components/ui.jsx';

const blank = () => ({ id: 'p-' + uid(), category: 'dogos', name: '', price: 0, emoji: '🌭', active: true, kind: null, consumes: {}, options: [] });

function ProductForm({ product, onSave, onClose }) {
  const { state } = useStore();
  const [p, setP] = useState({ ...product, priceStr: String(product.price) });
  const set = (patch) => setP((x) => ({ ...x, ...patch }));
  return (
    <Modal open onClose={onClose} title={product.name ? 'Editar producto' : 'Nuevo producto'}
      footer={<Btn variant="success" size="xl" className="w-full" disabled={!p.name.trim()} onClick={() => { const { priceStr, ...rest } = p; onSave({ ...rest, name: p.name.trim(), price: parseAmount(priceStr) }); }}>Guardar</Btn>}>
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
            {CATEGORIES.filter((c) => c.id !== 'todos').map((c) => (
              <button key={c.id} onClick={() => set({ category: c.id })} className={cx('h-11 px-3 rounded-xl font-bold', p.category === c.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800')}>{c.emoji} {c.label}</button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-bold text-slate-400 mb-1">Modal de preparación (verduras / aderezos)</p>
          <Segmented value={p.kind || 'none'} onChange={(v) => set({ kind: v === 'none' ? null : v })} options={[{ id: 'none', label: 'No' }, { id: 'dogo', label: 'Tipo dogo' }, { id: 'burger', label: 'Tipo burger' }]} />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-400 mb-1">Insumos que descuenta por pieza</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {state.inventory.map((i) => (
              <label key={i.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-800/50 px-3 py-2">
                <span className="font-semibold text-sm">{i.name}</span>
                <input type="text" inputMode="numeric" className="w-14 h-10 rounded-lg bg-slate-950 border border-slate-700 text-center font-bold" value={p.consumes[i.id] || ''} placeholder="0"
                  onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')) || 0; const c = { ...p.consumes }; if (n) c[i.id] = n; else delete c[i.id]; set({ consumes: c }); }} />
              </label>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function MenuEditor() {
  const { state, dispatch } = useStore();
  const { confirm, toast } = useUI();
  const [editing, setEditing] = useState(null);

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-black">Menú</h1>
        <div className="flex gap-2">
          <Btn onClick={async () => { if (await confirm({ title: '¿Restaurar menú original?', message: 'Se perderán los cambios de precios y productos nuevos.', danger: true, confirmText: 'Restaurar' })) dispatch({ type: 'PRODUCTS_RESET' }); }}>Restaurar</Btn>
          <Btn variant="primary" onClick={() => setEditing(blank())}><Plus className="size-5" /> Producto</Btn>
        </div>
      </div>
      {CATEGORIES.filter((c) => c.id !== 'todos').map((c) => (
        <Card key={c.id} className="overflow-hidden">
          <h2 className="font-black text-lg px-4 py-3 bg-slate-800/40">{c.emoji} {c.label}</h2>
          <div className="divide-y divide-slate-800">
            {state.products.filter((p) => p.category === c.id).map((p) => (
              <div key={p.id} className={cx('flex items-center gap-3 px-4 py-2', !p.active && 'opacity-40')}>
                <span className="text-2xl">{p.emoji}</span>
                <span className="flex-1 min-w-0"><span className="font-bold block truncate">{p.name}</span>{p.desc && <span className="text-xs text-slate-400">{p.desc}</span>}</span>
                <span className="font-black text-amber-300 tabular-nums">{money(p.price)}</span>
                <button className="size-10 rounded-lg bg-slate-800 grid place-items-center" title={p.active ? 'Ocultar' : 'Mostrar'} onClick={() => dispatch({ type: 'PRODUCT_SAVE', product: { ...p, active: !p.active } })}>{p.active ? <Eye className="size-5" /> : <EyeOff className="size-5" />}</button>
                <button className="size-10 rounded-lg bg-slate-800 grid place-items-center" onClick={() => setEditing(p)}><Pencil className="size-5" /></button>
                <button className="size-10 rounded-lg bg-red-500/15 text-red-300 grid place-items-center" onClick={async () => { if (await confirm({ title: `¿Eliminar ${p.name}?`, message: 'Puedes ocultarlo en vez de eliminarlo.', danger: true, confirmText: 'Eliminar' })) dispatch({ type: 'PRODUCT_DELETE', id: p.id }); }}><Trash2 className="size-5" /></button>
              </div>
            ))}
          </div>
        </Card>
      ))}
      {editing && <ProductForm product={editing} onClose={() => setEditing(null)} onSave={(product) => { dispatch({ type: 'PRODUCT_SAVE', product }); setEditing(null); toast('Producto guardado'); }} />}
    </div>
  );
}
