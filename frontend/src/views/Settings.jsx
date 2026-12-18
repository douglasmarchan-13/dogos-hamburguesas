import { useState } from 'react';
import { Sparkles, Save, LogOut, Loader2 } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { ROLE_LABELS, TIMEZONES } from '../lib/catalog.js';
import { API_URL } from '../lib/api.js';
import { Btn, Card, inputCls, useUI } from '../components/ui.jsx';

const Field = ({ label, children }) => (
  <label className="block"><span className="text-sm font-bold text-slate-400">{label}</span><div className="mt-1">{children}</div></label>
);

export default function Settings() {
  const { state, actions } = useStore();
  const { confirm, toast } = useUI();
  const { user } = state;
  const isAdmin = user.role === 'gerente';
  const canSell = user.role !== 'cocina';
  const [form, setForm] = useState(state.settings);
  const [busy, setBusy] = useState(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(state.settings);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const text = (key, ph) => (
    <input className={inputCls} value={form[key] ?? ''} placeholder={ph} disabled={!isAdmin} onChange={(e) => set({ [key]: e.target.value })} />
  );
  const number = (key) => (
    <input className={inputCls} inputMode="numeric" value={form[key]} disabled={!isAdmin} onChange={(e) => set({ [key]: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
  );

  const run = async (kind, fn, okMessage) => {
    setBusy(kind);
    try {
      await fn();
      toast(okMessage);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const save = () => run('save', () => actions.saveSettings(form), 'Ajustes guardados');
  const demo = async () => {
    if (await confirm({ title: '¿Cargar ventas de ejemplo?', message: 'Se crean 12 órdenes reales en el turno actual (o se abre uno con $500), con pagos, gastos y órdenes en cocina.', confirmText: 'Cargar' })) {
      run('demo', () => actions.loadDemoSales(12), 'Ventas de ejemplo cargadas');
    }
  };

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-3xl mx-auto space-y-4">
      <h1 className="text-2xl font-black">Ajustes</h1>

      <Card className="p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-black truncate">{user.name}</p>
          <p className="text-sm text-slate-400 truncate">{user.email} · {ROLE_LABELS[user.role]}</p>
        </div>
        <Btn onClick={actions.logout}><LogOut className="size-5" /> Salir</Btn>
      </Card>

      {!isAdmin && <p className="text-sm text-slate-400">Solo el gerente puede cambiar estos datos.</p>}
      <Card className="p-4 space-y-3">
        <h2 className="font-black">Negocio</h2>
        <Field label="Nombre del carrito">{text('businessName')}</Field>
        <Field label="WhatsApp del dueño (para el corte, con lada: 52…)">{text('ownerWhatsApp', '5215512345678')}</Field>
        <Field label="Zona horaria (define qué es un día en Inicio y Contabilidad)">
          <select className={inputCls} value={form.timezone} disabled={!isAdmin} onChange={(e) => set({ timezone: e.target.value })}>
            {TIMEZONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
      </Card>
      <Card className="p-4 space-y-3">
        <h2 className="font-black">Datos para transferencia SPEI</h2>
        <Field label="Banco">{text('bankName')}</Field>
        <Field label="CLABE / No. de tarjeta">{text('clabe')}</Field>
        <Field label="Titular">{text('accountHolder')}</Field>
      </Card>
      <Card className="p-4 space-y-3">
        <h2 className="font-black">Semáforo de cocina (minutos)</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="🟡 Amarillo a los">{number('yellowMinutes')}</Field>
          <Field label="🔴 Rojo a los">{number('redMinutes')}</Field>
        </div>
      </Card>
      {isAdmin && (
        <Btn variant="success" size="lg" className="w-full" disabled={!dirty || !!busy} onClick={save}>
          {busy === 'save' ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-5" />} Guardar ajustes
        </Btn>
      )}

      {canSell && (
        <Card className="p-4 space-y-3">
          <h2 className="font-black">Datos de prueba</h2>
          <Btn variant="primary" size="lg" className="w-full" disabled={!!busy} onClick={demo}>
            {busy === 'demo' ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />} Cargar ventas de ejemplo
          </Btn>
        </Card>
      )}
      <p className="text-center text-xs text-slate-600">Servidor: {API_URL}</p>
    </div>
  );
}
