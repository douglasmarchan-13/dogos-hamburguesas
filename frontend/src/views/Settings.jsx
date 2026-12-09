import { Sparkles, RotateCcw } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { Btn, Card, inputCls, useUI } from '../components/ui.jsx';

const Field = ({ label, children }) => (
  <label className="block"><span className="text-sm font-bold text-slate-400">{label}</span><div className="mt-1">{children}</div></label>
);

export default function Settings() {
  const { state, dispatch } = useStore();
  const { confirm, toast } = useUI();
  const s = state.settings;
  const set = (patch) => dispatch({ type: 'SETTINGS', patch });
  const text = (key, ph) => <input className={inputCls} value={s[key]} placeholder={ph} onChange={(e) => set({ [key]: e.target.value })} />;

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-3xl mx-auto space-y-4">
      <h1 className="text-2xl font-black">Ajustes</h1>
      <Card className="p-4 space-y-3">
        <h2 className="font-black">Negocio</h2>
        <Field label="Nombre del carrito">{text('businessName')}</Field>
        <Field label="WhatsApp del dueño (para el corte, con lada: 52…)">{text('ownerWhatsApp', '5215512345678')}</Field>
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
          <Field label="🟡 Amarillo a los">
            <input className={inputCls} inputMode="numeric" value={s.yellowMinutes} onChange={(e) => set({ yellowMinutes: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
          </Field>
          <Field label="🔴 Rojo a los">
            <input className={inputCls} inputMode="numeric" value={s.redMinutes} onChange={(e) => set({ redMinutes: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
          </Field>
        </div>
      </Card>
      <Card className="p-4 space-y-3">
        <h2 className="font-black">Datos de prueba</h2>
        <Btn variant="primary" size="lg" className="w-full" onClick={async () => {
          if (await confirm({ title: '¿Cargar ventas de ejemplo?', message: 'Reemplaza el turno actual por un turno simulado de ~5 horas con ventas, gastos y órdenes en cocina.', confirmText: 'Cargar' })) { dispatch({ type: 'LOAD_MOCK' }); toast('Ventas de ejemplo cargadas'); }
        }}><Sparkles className="size-5" /> Cargar ventas de ejemplo</Btn>
        <Btn variant="danger" size="lg" className="w-full" onClick={async () => {
          if (await confirm({ title: '¿Borrar TODO?', message: 'Se eliminan ventas, turnos, inventario, menú y ajustes. No se puede deshacer.', danger: true, confirmText: 'Borrar todo' })) dispatch({ type: 'RESET_ALL' });
        }}><RotateCcw className="size-5" /> Restablecer de fábrica</Btn>
      </Card>
    </div>
  );
}
