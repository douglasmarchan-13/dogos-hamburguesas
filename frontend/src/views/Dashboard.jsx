import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft, ChevronRight, CalendarDays, ShoppingCart, Receipt, Ticket, Wallet, AlertTriangle, PackageX, Clock, Ban,
  Loader2, RefreshCw, CheckCircle2, Lock, Unlock, Users,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { BarList, ColumnChart, Delta, StatTile } from '../components/charts.jsx';
import { Btn, Card, cx } from '../components/ui.jsx';

const REFRESH_MS = 30000;

// ---------- Fechas YYYY-MM-DD (día operativo de la empresa) ----------
const toUTC = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const addDays = (date, n) => {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const fmt = (date, opts) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', ...opts }).format(toUTC(date));
const longDay = (date) => fmt(date, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = (date) => fmt(date, { weekday: 'short', day: 'numeric' });
/** "2026-12-17T21:05:00" (hora local de la empresa) -> "21:05" */
const hhmm = (ts) => (ts ? ts.slice(11, 16) : '');

function relativeDay(date, today) {
  if (date === today) return 'Hoy';
  if (date === addDays(today, -1)) return 'Ayer';
  return null;
}

// ---------- Piezas ----------
function Panel({ title, subtitle, action, children, className }) {
  return (
    <Card className={cx('p-4 min-w-0', className)}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h2 className="font-black">{title}</h2>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

const TONES = {
  critical: 'bg-red-500/10 border-red-500/40 text-red-200',
  warning: 'bg-yellow-500/10 border-yellow-500/40 text-yellow-100',
  good: 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100',
  info: 'bg-slate-800/60 border-slate-700 text-slate-200',
};

function Alert({ tone, icon: Icon, children, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={cx('flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold text-left', TONES[tone], onClick && 'hover:brightness-125')}>
      <Icon className="size-4 shrink-0" /> <span className="min-w-0">{children}</span>
    </Tag>
  );
}

/** Puntos de atención del día, del más grave al más leve. */
function Attention({ d, navigate }) {
  const items = [];
  const short = d.shifts.filter((s) => s.difference != null && s.difference < 0);
  for (const s of short) {
    items.push(<Alert key={`f-${s.id}`} tone="critical" icon={AlertTriangle}>Faltante de {money(-s.difference)} en el corte de {hhmm(s.openedAt)} ({s.closedBy || s.openedBy})</Alert>);
  }
  if (d.lowSupplies.length) {
    items.push(
      <Alert key="low" tone="warning" icon={PackageX} onClick={() => navigate('insumos')}>
        {d.lowSupplies.length === 1 ? `${d.lowSupplies[0].name} está en su mínimo` : `${d.lowSupplies.length} insumos en su mínimo`} · ver insumos
      </Alert>,
    );
  }
  if (d.summary.pending.count) {
    items.push(<Alert key="pend" tone="warning" icon={Clock}>{d.summary.pending.count} orden(es) sin cobrar · {money(d.summary.pending.total)}</Alert>);
  }
  if (d.summary.cancelled.count) {
    items.push(<Alert key="canc" tone="info" icon={Ban}>{d.summary.cancelled.count} cancelación(es) · {money(d.summary.cancelled.total)}</Alert>);
  }
  const open = d.shifts.find((s) => s.status === 'abierto');
  if (open) items.push(<Alert key="open" tone="good" icon={Unlock}>Turno abierto desde {hhmm(open.openedAt)} por {open.openedBy}</Alert>);
  else if (d.isToday) items.push(<Alert key="closed" tone="info" icon={Lock} onClick={() => navigate('pos')}>No hay turno abierto · abrir para vender</Alert>);
  const over = d.shifts.filter((s) => s.difference != null && s.difference > 0);
  for (const s of over) items.push(<Alert key={`s-${s.id}`} tone="info" icon={Wallet}>Sobrante de {money(s.difference)} en el corte de {hhmm(s.openedAt)}</Alert>);
  if (!items.length) items.push(<Alert key="ok" tone="good" icon={CheckCircle2}>Todo en orden</Alert>);
  return <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">{items}</div>;
}

function ShiftsTable({ shifts }) {
  if (!shifts.length) return <p className="text-sm text-slate-500 py-4 text-center">No hubo turnos este día.</p>;
  return (
    <div className="overflow-x-auto scroll-thin -mx-1">
      <table className="w-full text-sm tabular-nums min-w-[520px]">
        <thead>
          <tr className="text-xs text-slate-500">
            <th className="text-left font-semibold py-1 px-1">Horario</th>
            <th className="text-left font-semibold py-1 px-1">Abrió</th>
            <th className="text-right font-semibold py-1 px-1">Ventas</th>
            <th className="text-right font-semibold py-1 px-1">Efvo. esperado</th>
            <th className="text-right font-semibold py-1 px-1">Contado</th>
            <th className="text-right font-semibold py-1 px-1">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          {shifts.map((s) => (
            <tr key={s.id} className="border-t border-slate-800">
              <td className="py-2 px-1">{hhmm(s.openedAt)} – {s.status === 'abierto' ? <span className="text-emerald-300 font-bold">abierto</span> : hhmm(s.closedAt)}</td>
              <td className="py-2 px-1 text-slate-300">{s.openedBy}</td>
              <td className="py-2 px-1 text-right font-bold">{money(s.sales)}</td>
              <td className="py-2 px-1 text-right">{money(s.expectedCash)}</td>
              <td className="py-2 px-1 text-right">{s.countedCash == null ? '—' : money(s.countedCash)}</td>
              <td className="py-2 px-1 text-right">
                {s.difference == null ? '—' : (
                  <span className={cx('inline-flex items-center gap-1 font-black', s.difference < 0 ? 'text-red-300' : s.difference > 0 ? 'text-emerald-300' : 'text-slate-300')}>
                    {s.difference < 0 && <AlertTriangle className="size-3.5" />}
                    {s.difference < 0 ? 'Faltan ' : s.difference > 0 ? 'Sobran ' : ''}{money(Math.abs(s.difference))}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Pantalla ----------
export default function Dashboard({ navigate }) {
  const [date, setDate] = useState(null); // null = hoy
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      setData(await api.get(`/dashboard${date ? `?date=${date}` : ''}`));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { load(); }, [load]);

  // El día de hoy se actualiza solo mientras la pantalla está visible.
  useEffect(() => {
    if (!data?.isToday) return undefined;
    const id = setInterval(() => !document.hidden && load(true), REFRESH_MS);
    return () => clearInterval(id);
  }, [data?.isToday, load]);

  const go = (d) => setDate(d === data?.today ? null : d);

  if (!data) {
    return (
      <div className="h-full grid place-items-center text-slate-400 p-6 text-center">
        {error ? (
          <div className="space-y-3"><p className="text-red-300 font-bold">{error}</p><Btn onClick={() => load()}><RefreshCw className="size-5" /> Reintentar</Btn></div>
        ) : <Loader2 className="size-10 animate-spin text-amber-400" />}
      </div>
    );
  }

  const { summary: s, comparison: c } = data;
  const rel = relativeDay(data.date, data.today);
  const vsYesterday = rel === 'Hoy' ? 'vs ayer' : `vs ${shortDay(c.previousDay.date)}`;
  const vsWeek = `vs ${fmt(c.sameDayLastWeek.date, { weekday: 'long' })} pasado`;
  const methods = [
    { key: 'efectivo', label: 'Efectivo', value: s.byMethod.efectivo },
    { key: 'transferencia', label: 'Transferencia', value: s.byMethod.transferencia },
    { key: 'tarjeta', label: 'Tarjeta', value: s.byMethod.tarjeta },
  ];

  return (
    <div className="h-full overflow-y-auto scroll-thin">
      <div className="max-w-6xl mx-auto p-3 md:p-5 space-y-4">
        {/* Navegación por días */}
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Btn size="sm" onClick={() => go(addDays(data.date, -1))} aria-label="Día anterior"><ChevronLeft className="size-5" /></Btn>
            <div className="min-w-0 px-1">
              <h1 className="text-xl md:text-2xl font-black first-letter:uppercase truncate">{rel ?? longDay(data.date)}</h1>
              <p className="text-xs text-slate-400 first-letter:uppercase">{rel ? longDay(data.date) : fmt(data.date, { year: 'numeric' })}{loading && ' · actualizando…'}</p>
            </div>
            <Btn size="sm" onClick={() => go(addDays(data.date, 1))} disabled={data.isToday} aria-label="Día siguiente"><ChevronRight className="size-5" /></Btn>
          </div>
          <div className="flex items-center gap-2">
            <label className="relative h-10 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center gap-2 text-sm font-bold cursor-pointer">
              <CalendarDays className="size-4" /> <span className="hidden sm:inline">Elegir día</span>
              <input type="date" className="absolute inset-0 opacity-0 cursor-pointer" max={data.today} value={data.date}
                onChange={(e) => e.target.value && go(e.target.value)} aria-label="Elegir día" />
            </label>
            {!data.isToday && <Btn size="sm" onClick={() => setDate(null)}>Hoy</Btn>}
            <Btn size="sm" variant="primary" onClick={() => navigate('pos')}><ShoppingCart className="size-4" /> Vender</Btn>
          </div>
        </div>

        {error && <p className="text-sm text-red-300 font-bold">{error}</p>}

        <Attention d={data} navigate={navigate} />

        {/* Indicadores */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatTile hero label="Ventas" value={money(s.total)} icon={Receipt} className="col-span-2 lg:col-span-1">
            <Delta change={c.previousDay.change} against={vsYesterday} />
            <Delta change={c.sameDayLastWeek.change} against={vsWeek} />
          </StatTile>
          <StatTile label="Tickets" value={s.orders} icon={Ticket}>
            <p className="text-xs text-slate-400">{s.items} productos vendidos</p>
          </StatTile>
          <StatTile label="Ticket promedio" value={money(s.averageTicket)} icon={Users} />
          <StatTile label="Ventas − gastos" value={money(s.net)} icon={Wallet}>
            <p className="text-xs text-slate-400">Gastos de caja: {money(s.expenses)}</p>
          </StatTile>
        </div>

        <div className="grid lg:grid-cols-3 gap-3">
          <Panel className="lg:col-span-2" title="Ventas por hora" subtitle="Hora en que se tomó cada orden cobrada">
            <ColumnChart format={money} tableHeaders={['Hora', 'Ventas', 'Órdenes']} empty="Sin ventas este día"
              data={data.hourly.map((h) => ({ key: h.slot, label: h.label, value: h.total, detail: `${h.orders} orden(es)` }))} />
          </Panel>
          <Panel title="Cómo pagaron" subtitle="Un pago mixto suma a sus dos métodos">
            <BarList format={money} empty="Sin cobros" rows={methods.map((m) => ({ ...m, sub: m.value && s.total ? `${Math.round((m.value / s.total) * 100)}% del total` : null }))} />
          </Panel>
        </div>

        <div className="grid lg:grid-cols-3 gap-3">
          <Panel className="lg:col-span-2" title="Últimos 7 días" subtitle="Toca un día para verlo">
            <ColumnChart format={money} highlight={data.date} onSelect={go} tableHeaders={['Día', 'Ventas', 'Órdenes']} empty="Sin ventas en la semana"
              data={data.trend.map((t) => ({ key: t.date, label: longDay(t.date), shortLabel: shortDay(t.date), value: t.total, detail: `${t.orders} orden(es)` }))} />
          </Panel>
          <Panel title="Más vendidos" subtitle="Por piezas">
            <BarList format={(n) => `${n} pz`} empty="Sin ventas"
              rows={data.topProducts.map((p) => ({ key: p.name, label: `${p.emoji} ${p.name}`, value: p.quantity, sub: money(p.total) }))} />
          </Panel>
        </div>

        <div className="grid lg:grid-cols-3 gap-3">
          <Panel className="lg:col-span-2" title="Cortes de caja" subtitle="Efectivo esperado = fondo + ventas en efectivo − gastos">
            <ShiftsTable shifts={data.shifts} />
          </Panel>
          <div className="space-y-3 min-w-0">
            <Panel title="Ventas por persona" subtitle="Quién tomó la orden">
              <BarList format={money} empty="Sin ventas" rows={data.sellers.map((v) => ({ key: v.name, label: v.name, value: v.total, sub: `${v.orders} orden(es)` }))} />
            </Panel>
            {data.lowSupplies.length > 0 && (
              <Panel title="Insumos por resurtir" subtitle="Existencia actual" action={<Btn size="sm" onClick={() => navigate('insumos')}>Ver</Btn>}>
                <ul className="space-y-1 text-sm">
                  {data.lowSupplies.map((i) => (
                    <li key={i.id} className="flex justify-between gap-2">
                      <span className="flex items-center gap-1.5 min-w-0"><PackageX className="size-4 text-yellow-300 shrink-0" /><span className="truncate">{i.name}</span></span>
                      <span className="tabular-nums font-bold shrink-0">{i.stock} {i.unit} <span className="text-slate-500 font-normal">/ mín {i.minStock}</span></span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
