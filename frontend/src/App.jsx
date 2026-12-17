import { useState } from 'react';
import { ShoppingCart, ChefHat, Wallet, Package, BarChart3, UtensilsCrossed, Settings as SettingsIcon, LogOut, Loader2, WifiOff } from 'lucide-react';
import { useStore } from './lib/store.jsx';
import { ACTIVE_STATUSES } from './lib/report.js';
import { ROLE_LABELS, ROLE_VIEWS } from './lib/catalog.js';
import { duration, time } from './lib/format.js';
import { cx, useNow } from './components/ui.jsx';
import { BrandBanner, MascotAvatar } from './components/BrandHero.jsx';
import POS from './views/POS.jsx';
import Kitchen from './views/Kitchen.jsx';
import Cash from './views/Cash.jsx';
import Inventory from './views/Inventory.jsx';
import Report from './views/Report.jsx';
import MenuEditor from './views/MenuEditor.jsx';
import Settings from './views/Settings.jsx';
import OpenShift from './views/OpenShift.jsx';
import Login from './views/Login.jsx';
import SuperAdmin from './views/SuperAdmin.jsx';

const VIEWS = [
  { id: 'pos', label: 'Vender', icon: ShoppingCart, C: POS },
  { id: 'kds', label: 'Cocina', icon: ChefHat, C: Kitchen },
  { id: 'caja', label: 'Caja', icon: Wallet, C: Cash },
  { id: 'insumos', label: 'Insumos', icon: Package, C: Inventory },
  { id: 'corte', label: 'Corte', icon: BarChart3, C: Report },
  { id: 'menu', label: 'Menú', icon: UtensilsCrossed, C: MenuEditor },
  { id: 'ajustes', label: 'Ajustes', icon: SettingsIcon, C: Settings },
];

/** Pantallas que no necesitan un turno abierto. */
const WITHOUT_SHIFT = ['menu', 'ajustes'];

export default function App() {
  const { state, actions } = useStore();
  const { user } = state;
  const [selected, setSelected] = useState(null);
  const now = useNow(30000);

  if (!user) return <Login />;
  // El superadmin no opera una empresa: tiene su propia pantalla de administración.
  if (user.role === 'superadmin') return <SuperAdmin />;

  const allowed = VIEWS.filter((v) => (ROLE_VIEWS[user.role] ?? []).includes(v.id));
  const view = allowed.some((v) => v.id === selected) ? selected : allowed[0]?.id;

  if (!state.loaded) {
    return (
      <div className="h-dvh grid place-items-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-10 animate-spin text-amber-400" />
          <p className="font-bold">Conectando con el servidor…</p>
        </div>
      </div>
    );
  }

  const active = state.orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).length;
  const low = state.inventory.filter((i) => i.qty <= i.min).length;
  const badges = { kds: active, insumos: low };
  const needsShift = !state.shift && !WITHOUT_SHIFT.includes(view);
  // La cocina no abre turnos: solo espera a que caja lo abra.
  const Current = needsShift ? (user.role === 'cocina' ? WaitingShift : OpenShift) : VIEWS.find((v) => v.id === view).C;

  return (
    <div className="h-dvh flex flex-col md:flex-row">
      <nav className="order-last md:order-first fixed md:static bottom-0 inset-x-0 z-30 md:w-24 bg-slate-900 border-t md:border-t-0 md:border-r border-slate-800 flex md:flex-col md:py-3 md:gap-1 pb-[env(safe-area-inset-bottom)]">
        <div className="hidden md:flex justify-center mb-2"><MascotAvatar size={64} /></div>
        {allowed.map((v) => {
          const Icon = v.icon;
          const on = view === v.id;
          return (
            <button key={v.id} onClick={() => setSelected(v.id)}
              className={cx('relative flex-1 md:flex-none h-16 md:h-20 md:mx-2 rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] md:text-xs font-bold transition',
                on ? 'text-amber-300 md:bg-amber-400/15' : 'text-slate-400 hover:text-slate-200')}>
              <Icon className="size-6" />
              {v.label}
              {badges[v.id] > 0 && (
                <span className={cx('absolute top-1 right-1/2 translate-x-5 min-w-5 h-5 px-1 rounded-full text-[11px] font-black grid place-items-center', v.id === 'insumos' ? 'bg-red-500 text-white' : 'bg-amber-400 text-slate-950')}>{badges[v.id]}</span>
              )}
            </button>
          );
        })}
      </nav>
      <div className="flex-1 min-h-0 flex flex-col pb-16 md:pb-0">
        <BrandBanner className="md:hidden w-full aspect-[640/180] max-h-32 shrink-0 border-b-4 border-slate-950" />
        <header className="h-10 md:h-12 shrink-0 flex items-center justify-between gap-2 px-4 border-b border-slate-800 bg-slate-950">
          <p className="hidden md:flex font-black truncate items-center gap-2">{state.settings.businessName}</p>
          <p className="text-xs md:text-sm text-slate-400 truncate">
            {state.shift ? <>🟢 Turno {time(state.shift.openedAt)} · {duration(now - state.shift.openedAt)}</> : '🔴 Turno cerrado'} · {time(now)}
          </p>
          <button onClick={actions.logout} title="Cerrar sesión" className="shrink-0 h-8 px-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold flex items-center gap-1 hover:bg-slate-700">
            <LogOut className="size-4" /> <span className="hidden md:inline">{user.name} · {ROLE_LABELS[user.role]}</span>
          </button>
        </header>
        {state.connectionError && (
          <div className="shrink-0 flex items-center gap-2 px-4 py-2 bg-red-950 border-b border-red-700 text-red-100 text-sm font-bold">
            <WifiOff className="size-4 shrink-0" /> {state.connectionError} Reintentando…
          </div>
        )}
        <main className="flex-1 min-h-0"><Current /></main>
      </div>
    </div>
  );
}

function WaitingShift() {
  return (
    <div className="h-full grid place-items-center text-center p-6 text-slate-400">
      <div>
        <ChefHat className="size-14 mx-auto mb-3 opacity-50" />
        <p className="text-xl font-black text-slate-200">Esperando a que caja abra el turno</p>
        <p>Las órdenes aparecerán aquí automáticamente.</p>
      </div>
    </div>
  );
}
