import { useState } from 'react';
import { Sparkles, Unlock } from 'lucide-react';
import { useStore } from '../lib/store.jsx';
import { money, parseAmount, time } from '../lib/format.js';
import { Btn, Card, MoneyInput } from '../components/ui.jsx';
import { RestockForm } from './Inventory.jsx';
import { BrandBanner } from '../components/BrandHero.jsx';

export default function OpenShift() {
  const { state, dispatch } = useStore();
  const [cash, setCash] = useState('500');
  const [inv, setInv] = useState(() => Object.fromEntries(state.inventory.map((i) => [i.id, i.qty])));
  const last = state.shiftHistory[0];

  return (
    <div className="h-full overflow-y-auto scroll-thin p-4 md:p-8">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="text-center">
          <BrandBanner className="hidden md:block w-full max-w-xl mx-auto aspect-[640/180] rounded-2xl border-4 border-slate-950 shadow-2xl mb-3" />
          <h1 className="sr-only">{state.settings.businessName}</h1>
          <p className="text-slate-400">Abre el turno para empezar a vender</p>
        </div>
        <Card className="p-4 space-y-3">
          <h2 className="font-black text-lg">1. Fondo inicial de caja (morralla)</h2>
          <div className="grid grid-cols-4 gap-2">
            {[300, 500, 800, 1000].map((v) => (
              <button key={v} onClick={() => setCash(String(v))} className="h-14 rounded-xl bg-slate-800 font-black text-lg hover:bg-slate-700">{money(v)}</button>
            ))}
          </div>
          <MoneyInput value={cash} onChange={setCash} />
        </Card>
        <Card className="p-4 space-y-3">
          <h2 className="font-black text-lg">2. Conteo de insumos</h2>
          <RestockForm values={inv} setValues={setInv} inventory={state.inventory} />
        </Card>
        <Btn variant="primary" size="xl" className="w-full" onClick={() => dispatch({ type: 'OPEN_SHIFT', openingCash: parseAmount(cash), inventory: Object.fromEntries(Object.entries(inv).map(([k, v]) => [k, Number(v) || 0])) })}>
          <Unlock className="size-6" /> Abrir turno con {money(parseAmount(cash))}
        </Btn>
        <Btn variant="outline" size="lg" className="w-full" onClick={() => dispatch({ type: 'LOAD_MOCK' })}>
          <Sparkles className="size-5" /> Probar con ventas de ejemplo
        </Btn>
        {last && <p className="text-center text-slate-500 text-sm">Último turno cerrado a las {time(last.closedAt)} · vendió {money(last.totalSales)}</p>}
      </div>
    </div>
  );
}
