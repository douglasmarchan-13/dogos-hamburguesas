import { useState } from 'react';
import {
  ShoppingCart, ChefHat, Wallet, Package, BarChart3, UtensilsCrossed, Settings as SettingsIcon, LogOut, Loader2, WifiOff,
  LayoutDashboard, Users, Calculator, MoreHorizontal,
} from 'lucide-react';
import { useStore } from './lib/store.jsx';
import { ACTIVE_STATUSES } from './lib/report.js';
import { ROLE_LABELS, ROLE_VIEWS } from './lib/catalog.js';
import { duration, time } from './lib/format.js';
import { Modal, cx, useNow } from './components/ui.jsx';
import { TenantAvatar, TenantBanner } from './components/TenantBrand.jsx';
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
import Dashboard from './views/Dashboard.jsx';
import Team from './views/Team.jsx';
import Accounting from './views/Accounting.jsx';

const VIEWS = [
  { id: 'inicio', label: 'Inicio', icon: LayoutDashboard, C: Dashboard },
  { id: 'pos', label: 'Vender', icon: ShoppingCart, C: POS },
  { id: 'kds', label: 'Cocina', icon: ChefHat, C: Kitchen },
  { id: 'caja', label: 'Caja', icon: Wallet, C: Cash },
  { id: 'insumos', label: 'Insumos', icon: Package, C: Inventory },
  { id: 'corte', label: 'Corte', icon: BarChart3, C: Report },
  { id: 'menu', label: 'Menú', icon: UtensilsCrossed, C: MenuEditor },
  { id: 'equipo', label: 'Equipo', icon: Users, C: Team },
  { id: 'contabilidad', label: 'Contabilidad', icon: Calculator, C: Accounting },
  { id: 'ajustes', label: 'Ajustes', icon: SettingsIcon, C: Settings },
];

/** Pantallas que no necesitan un turno abierto. */
const WITHOUT_SHIFT = ['inicio', 'menu', 'equipo', 'contabilidad', 'ajustes'];

/** En celular caben 5 botones abajo; el resto va en "Más". */
const MOBILE_SLOTS = 5;

export default function App() {
  const { state, actions } = useStore();
  const { user } = state;
  const [selected, setSelected] = useState(null);
  const [moreOpen, setMoreOpen] = useState(false);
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
  const mobileMain = allowed.length > MOBILE_SLOTS ? allowed.slice(0, MOBILE_SLOTS - 1) : allowed;
  const mobileMore = allowed.length > MOBILE_SLOTS ? allowed.slice(MOBILE_SLOTS - 1) : [];
  // La cocina no abre turnos: solo espera a que caja lo abra.
  const Current = needsShift ? (user.role === 'cocina' ? WaitingShift : OpenShift) : VIEWS.find((v) => v.id === view).C;

  return (
    <div className="h-dvh flex flex-col md:flex-row">
      {/* Escritorio / tablet: barra lateral con todas las pantallas */}
      <nav className="hidden md:flex md:flex-col md:w-24 md:py-3 md:gap-1 bg-slate-900 border-r border-slate-800 overflow-y-auto scroll-thin">
        <div className="flex justify-center mb-2 shrink-0"><TenantAvatar logo={state.settings.logo} name={state.settings.businessName} size={64} /></div>
        {allowed.map((v) => <NavButton key={v.id} v={v} on={view === v.id} badge={badges[v.id]} onClick={() => setSelected(v.id)} />)}
      </nav>
      {/* Celular: barra inferior; si no caben, las demás pantallas van en "Más" */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-900 border-t border-slate-800 flex pb-[env(safe-area-inset-bottom)]">
        {mobileMain.map((v) => <NavButton key={v.id} v={v} on={view === v.id} badge={badges[v.id]} onClick={() => setSelected(v.id)} />)}
        {mobileMore.length > 0 && (
          <NavButton v={{ id: 'mas', label: 'Más', icon: MoreHorizontal }} on={mobileMore.some((v) => v.id === view)}
            badge={mobileMore.reduce((n, v) => n + (badges[v.id] || 0), 0)} onClick={() => setMoreOpen(true)} />
        )}
      </nav>
      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} size="sm" title="Más opciones">
        <div className="grid grid-cols-3 gap-2 pb-2">
          {mobileMore.map((v) => {
            const Icon = v.icon;
            return (
              <button key={v.id} onClick={() => { setSelected(v.id); setMoreOpen(false); }}
                className={cx('h-24 rounded-2xl flex flex-col items-center justify-center gap-2 text-xs font-bold', view === v.id ? 'bg-amber-400/15 text-amber-300' : 'bg-slate-800 text-slate-200')}>
                <Icon className="size-7" /> {v.label}
                {badges[v.id] > 0 && <span className="text-[11px] text-red-300">{badges[v.id]} alerta(s)</span>}
              </button>
            );
          })}
        </div>
      </Modal>
      <div className="flex-1 min-h-0 flex flex-col pb-16 md:pb-0">
        <TenantBanner logo={state.settings.logo} name={state.settings.businessName}
          presetClassName="md:hidden w-full aspect-[640/180] max-h-32 shrink-0 border-b-4 border-slate-950"
          className="md:hidden h-14 shrink-0 px-4 text-lg bg-slate-900 border-b border-slate-800" />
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
        <main className="flex-1 min-h-0"><Current navigate={setSelected} /></main>
      </div>
    </div>
  );
}

function NavButton({ v, on, badge, onClick }) {
  const Icon = v.icon;
  return (
    <button onClick={onClick}
      className={cx('relative shrink-0 flex-1 md:flex-none h-16 md:h-[4.5rem] md:mx-2 rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] md:text-xs font-bold transition',
        on ? 'text-amber-300 md:bg-amber-400/15' : 'text-slate-400 hover:text-slate-200')}>
      <Icon className="size-6" />
      <span className="max-w-full truncate px-1">{v.label}</span>
      {badge > 0 && (
        <span className={cx('absolute top-1 right-1/2 translate-x-5 min-w-5 h-5 px-1 rounded-full text-[11px] font-black grid place-items-center', v.id === 'kds' ? 'bg-amber-400 text-slate-950' : 'bg-red-500 text-white')}>{badge}</span>
      )}
    </button>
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
