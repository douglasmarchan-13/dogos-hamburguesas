import { useState } from 'react';
import { ShoppingCart, ChefHat, Wallet, Package, BarChart3, UtensilsCrossed, Settings as SettingsIcon } from 'lucide-react';
import { useStore } from './lib/store.jsx';
import { ACTIVE_STATUSES } from './lib/report.js';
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
import { LogOut } from 'lucide-react';

const AUTH_KEY = 'pos-dogos-sesion';

const VIEWS = [
  { id: 'pos', label: 'Vender', icon: ShoppingCart, C: POS },
  { id: 'kds', label: 'Cocina', icon: ChefHat, C: Kitchen },
  { id: 'caja', label: 'Caja', icon: Wallet, C: Cash },
  { id: 'insumos', label: 'Insumos', icon: Package, C: Inventory },
  { id: 'corte', label: 'Corte', icon: BarChart3, C: Report },
  { id: 'menu', label: 'Menú', icon: UtensilsCrossed, C: MenuEditor },
  { id: 'ajustes', label: 'Ajustes', icon: SettingsIcon, C: Settings },
];

export default function App() {
  const { state } = useStore();
  const [view, setView] = useState('pos');
  const now = useNow(30000);
  const [user, setUser] = useState(() => localStorage.getItem(AUTH_KEY));
  const login = (email) => { localStorage.setItem(AUTH_KEY, email); setUser(email); setView('pos'); };
  const logout = () => { localStorage.removeItem(AUTH_KEY); setUser(null); };

  const active = state.orders.filter((o) => o.shiftId === state.shift?.id && ACTIVE_STATUSES.includes(o.status)).length;
  const low = state.inventory.filter((i) => i.qty <= i.min).length;
  const badges = { kds: active, insumos: low };
  const noShift = !state.shift && !['menu', 'ajustes'].includes(view);
  const Current = noShift ? OpenShift : VIEWS.find((v) => v.id === view).C;

  if (!user) return <Login onLogin={login} />;

  return (
    <div className="h-dvh flex flex-col md:flex-row">
      <nav className="order-last md:order-first fixed md:static bottom-0 inset-x-0 z-30 md:w-24 bg-slate-900 border-t md:border-t-0 md:border-r border-slate-800 flex md:flex-col md:py-3 md:gap-1 pb-[env(safe-area-inset-bottom)]">
        <div className="hidden md:flex justify-center mb-2"><MascotAvatar size={64} /></div>
        {VIEWS.map((v) => {
          const Icon = v.icon;
          const on = view === v.id;
          return (
            <button key={v.id} onClick={() => setView(v.id)}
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
        <header className="h-10 md:h-12 shrink-0 flex items-center justify-between px-4 border-b border-slate-800 bg-slate-950">
          <p className="hidden md:flex font-black truncate items-center gap-2">{state.settings.businessName}</p>
          <p className="text-xs md:text-sm text-slate-400 shrink-0">
            {state.shift ? <>🟢 Turno {time(state.shift.openedAt)} · {duration(now - state.shift.openedAt)}</> : '🔴 Turno cerrado'} · {time(now)}
          </p>
          <button onClick={logout} title={`Cerrar sesión (${user})`} className="ml-3 h-8 px-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold flex items-center gap-1 hover:bg-slate-700">
            <LogOut className="size-4" /> <span className="hidden md:inline">Salir</span>
          </button>
        </header>
        <main className="flex-1 min-h-0"><Current /></main>
      </div>
    </div>
  );
}
