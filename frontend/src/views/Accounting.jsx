import { useEffect, useMemo, useState } from 'react';
import { Download, Loader2, Send, FileText, Pencil, Save, AlertTriangle, RefreshCw, UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useStore } from '../lib/store.jsx';
import { StatTile } from '../components/charts.jsx';
import { Btn, Card, Segmented, cx, inputCls, useUI } from '../components/ui.jsx';
import { Field } from '../components/accounts.jsx';
import { addDays } from './Dashboard.jsx';

// ---------- Periodos ----------
const todayIn = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const monthStart = (date) => `${date.slice(0, 8)}01`;
const monthEnd = (date) => addDays(`${addDays(`${date.slice(0, 8)}28`, 4).slice(0, 8)}01`, -1);

const PRESETS = [
  { id: 'month', label: 'Este mes' },
  { id: 'last', label: 'Mes anterior' },
  { id: 'week', label: '7 días' },
  { id: 'custom', label: 'Otro' },
];

function presetRange(id, today) {
  if (id === 'month') return { from: monthStart(today), to: today };
  if (id === 'last') {
    const end = addDays(monthStart(today), -1);
    return { from: monthStart(end), to: end };
  }
  return { from: addDays(today, -6), to: today };
}

const fmtDate = (date, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', ...opts }).format(new Date(Date.UTC(y, m - 1, d)));
};
const periodLabel = ({ from, to }) => {
  if (from === to) return fmtDate(from);
  if (from === monthStart(from) && to === monthEnd(from)) return fmtDate(from, { month: 'long', year: 'numeric' });
  return `${fmtDate(from)} al ${fmtDate(to)}`;
};

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ---------- Datos del contador ----------
function AccountantCard() {
  const { state, actions } = useStore();
  const { toast } = useUI();
  const s = state.settings;
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ accountantName: s.accountantName, accountantWhatsApp: s.accountantWhatsApp, taxId: s.taxId });
  const [saving, setSaving] = useState(false);
  const missing = !s.accountantWhatsApp;

  const save = async () => {
    setSaving(true);
    try {
      await actions.saveSettings({ ...s, ...f });
      toast('Datos del contador guardados');
      setEditing(false);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <Card className={cx('p-4 flex items-center gap-3', missing && 'border-yellow-500/50')}>
        <div className="size-11 shrink-0 rounded-full bg-slate-800 grid place-items-center"><UserRound className="size-6 text-slate-300" /></div>
        <div className="flex-1 min-w-0">
          <p className="font-black truncate">{s.accountantName || 'Contador sin capturar'}</p>
          <p className="text-sm text-slate-400 truncate">
            {s.accountantWhatsApp ? `WhatsApp ${s.accountantWhatsApp}` : 'Agrega su WhatsApp para enviarle el reporte'} · RFC {s.taxId || 'sin capturar'}
          </p>
        </div>
        <Btn size="sm" onClick={() => { setF({ accountantName: s.accountantName, accountantWhatsApp: s.accountantWhatsApp, taxId: s.taxId }); setEditing(true); }}>
          <Pencil className="size-4" /> <span className="hidden sm:inline">Editar</span>
        </Btn>
      </Card>
    );
  }
  return (
    <Card className="p-4 space-y-3 border-amber-400/40">
      <h2 className="font-black">Datos para el reporte</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Nombre del contador"><input className={inputCls} value={f.accountantName} placeholder="C.P. Laura Ríos" onChange={(e) => setF((x) => ({ ...x, accountantName: e.target.value }))} /></Field>
        <Field label="WhatsApp del contador" hint="Con lada de país, ej. 5215512345678">
          <input className={inputCls} inputMode="tel" value={f.accountantWhatsApp} placeholder="5215512345678" onChange={(e) => setF((x) => ({ ...x, accountantWhatsApp: e.target.value.replace(/\D/g, '') }))} />
        </Field>
        <Field label="RFC del negocio" hint="Aparece en el encabezado del PDF">
          <input className={inputCls + ' uppercase font-mono'} maxLength={13} value={f.taxId} placeholder="XAXX010101000" onChange={(e) => setF((x) => ({ ...x, taxId: e.target.value.toUpperCase().replace(/\s/g, '') }))} />
        </Field>
      </div>
      <div className="flex gap-2 justify-end">
        <Btn onClick={() => setEditing(false)}>Cancelar</Btn>
        <Btn variant="success" disabled={saving} onClick={save}>{saving ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-5" />} Guardar</Btn>
      </div>
    </Card>
  );
}

// ---------- Pantalla ----------
export default function Accounting() {
  const { state } = useStore();
  const { toast } = useUI();
  const settings = state.settings;
  const today = todayIn(settings.timezone || 'America/Mexico_City');
  const [preset, setPreset] = useState('month');
  const [custom, setCustom] = useState(() => presetRange('month', today));
  const period = useMemo(() => (preset === 'custom' ? custom : presetRange(preset, today)), [preset, custom, today]);
  const validPeriod = period.from && period.to && period.from <= period.to;

  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pdf, setPdf] = useState(null); // PDF del periodo, listo para compartir al instante
  const [sending, setSending] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const query = `from=${period.from}&to=${period.to}`;

  useEffect(() => {
    if (!validPeriod) return undefined;
    let alive = true;
    setLoading(true);
    setPdf(null);
    const t = setTimeout(async () => {
      try {
        const data = await api.get(`/accounting/report?${query}`);
        if (!alive) return;
        setReport(data);
        setError(null);
        // Se prepara el PDF de una vez: compartir debe ocurrir justo después del toque del usuario.
        const file = await api.download(`/accounting/report.pdf?${query}`);
        if (alive) setPdf(file);
      } catch (err) {
        if (alive) setError(err.message);
      } finally {
        if (alive) setLoading(false);
      }
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [query, validPeriod, reloadKey]);

  const getPdf = async () => pdf ?? (await api.download(`/accounting/report.pdf?${query}`));

  const download = async () => {
    setSending('download');
    try {
      const { blob, filename } = await getPdf();
      saveBlob(blob, filename);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(null);
    }
  };

  const sendWhatsApp = async () => {
    setSending('whatsapp');
    const name = settings.accountantName ? ` ${settings.accountantName}` : '';
    const text = `Hola${name}, te comparto el reporte de ventas, gastos y cortes de ${settings.businessName} (${periodLabel(period)}).`;
    try {
      const { blob, filename } = await getPdf();
      const file = new File([blob], filename, { type: 'application/pdf' });
      // En el celular (y en Chrome/Edge de escritorio) se abre el menú de compartir: elige WhatsApp y el PDF va adjunto.
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: filename, text });
        } catch (err) {
          if (err.name !== 'AbortError') throw err;
        }
        return;
      }
      // Sin "compartir archivos" (p. ej. http en la red local): se descarga y se abre el chat del contador.
      saveBlob(blob, filename);
      const phone = (settings.accountantWhatsApp || '').replace(/\D/g, '');
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(`${text} Te lo envío adjunto.`)}`, '_blank');
      toast('PDF descargado: adjúntalo en el chat de WhatsApp');
    } catch (err) {
      toast(err.message || 'No se pudo compartir', 'error');
    } finally {
      setSending(null);
    }
  };

  const s = report?.summary;
  const diff = report?.cashDifferences;

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-black">Contabilidad</h1>
        <p className="text-sm text-slate-400">Ventas, cobros por método, gastos, cortes y cancelaciones en un PDF para tu contador.</p>
      </div>

      <AccountantCard />

      <Card className="p-4 space-y-3">
        <Segmented value={preset} onChange={setPreset} options={PRESETS} />
        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde"><input type="date" className={inputCls} max={today} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} /></Field>
            <Field label="Hasta"><input type="date" className={inputCls} max={today} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} /></Field>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="font-black first-letter:uppercase">{validPeriod ? periodLabel(period) : 'Elige un periodo válido'}
            {loading && <Loader2 className="inline size-4 ml-2 animate-spin text-slate-400" />}</p>
          <div className="flex gap-2 w-full sm:w-auto">
            <Btn className="flex-1 sm:flex-none" disabled={!report || !!sending || !validPeriod} onClick={download}>
              {sending === 'download' ? <Loader2 className="size-5 animate-spin" /> : <Download className="size-5" />} PDF
            </Btn>
            <Btn variant="success" className="flex-1 sm:flex-none" disabled={!report || !!sending || !validPeriod} onClick={sendWhatsApp}>
              {sending === 'whatsapp' ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />} Enviar por WhatsApp
            </Btn>
          </div>
        </div>
      </Card>

      {error && (
        <Card className="p-4 flex items-center justify-between gap-3">
          <p className="text-red-300 font-bold">{error}</p>
          <Btn size="sm" onClick={() => setReloadKey((k) => k + 1)}><RefreshCw className="size-4" /> Reintentar</Btn>
        </Card>
      )}

      {s && (
        <div className={cx('space-y-4 transition-opacity', loading && 'opacity-60')}>
          {report.period.to >= report.today && (
            <p className="text-xs text-yellow-200 flex items-center gap-1.5"><AlertTriangle className="size-4" /> Incluye el día de hoy: las cifras pueden cambiar mientras haya turnos abiertos.</p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <StatTile hero label="Ventas cobradas" value={money(s.total)} className="col-span-2 md:col-span-1">
              <p className="text-xs text-slate-400">{s.orders} tickets · promedio {money(s.averageTicket)}</p>
            </StatTile>
            <StatTile label="Efectivo" value={money(s.byMethod.efectivo)} />
            <StatTile label="Transferencia" value={money(s.byMethod.transferencia)} />
            <StatTile label="Tarjeta" value={money(s.byMethod.tarjeta)} />
            <StatTile label="Gastos de caja" value={money(s.expenses)}>
              <p className="text-xs text-slate-400">{report.expenses.length} gasto(s)</p>
            </StatTile>
            <StatTile label="Diferencias de caja" value={money(diff.net)}>
              <p className="text-xs text-slate-400">Faltantes {money(Math.abs(diff.shortages))} · sobrantes {money(diff.overages)}</p>
            </StatTile>
          </div>

          <Card className="p-4">
            <h2 className="font-black mb-2">Ventas por día</h2>
            {report.daily.length === 0 ? <p className="text-sm text-slate-500 py-4 text-center">Sin ventas en el periodo.</p> : (
              <div className="overflow-x-auto scroll-thin">
                <table className="w-full text-sm tabular-nums min-w-[560px]">
                  <thead><tr className="text-xs text-slate-500">
                    {['Día', 'Tickets', 'Efectivo', 'Transferencia', 'Tarjeta', 'Total', 'Gastos'].map((h, i) => <th key={h} className={cx('font-semibold py-1 px-1', i ? 'text-right' : 'text-left')}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {report.daily.map((d) => (
                      <tr key={d.date} className="border-t border-slate-800">
                        <td className="py-1.5 px-1 first-letter:uppercase">{fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                        <td className="py-1.5 px-1 text-right">{d.orders}</td>
                        <td className="py-1.5 px-1 text-right">{money(d.efectivo)}</td>
                        <td className="py-1.5 px-1 text-right">{money(d.transferencia)}</td>
                        <td className="py-1.5 px-1 text-right">{money(d.tarjeta)}</td>
                        <td className="py-1.5 px-1 text-right font-black">{money(d.total)}</td>
                        <td className="py-1.5 px-1 text-right text-slate-400">{money(d.expenses)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr className="border-t-2 border-slate-700 font-black">
                    <td className="py-1.5 px-1">Total</td>
                    <td className="py-1.5 px-1 text-right">{s.orders}</td>
                    <td className="py-1.5 px-1 text-right">{money(s.byMethod.efectivo)}</td>
                    <td className="py-1.5 px-1 text-right">{money(s.byMethod.transferencia)}</td>
                    <td className="py-1.5 px-1 text-right">{money(s.byMethod.tarjeta)}</td>
                    <td className="py-1.5 px-1 text-right">{money(s.total)}</td>
                    <td className="py-1.5 px-1 text-right">{money(s.expenses)}</td>
                  </tr></tfoot>
                </table>
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="font-black mb-2 flex items-center gap-2"><FileText className="size-5 text-amber-400" /> El PDF incluye</h2>
            <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-slate-300">
              <li>• Resumen con ventas por método de pago</li>
              <li>• Ventas por día ({report.daily.length})</li>
              <li>• Cortes de caja con faltantes y sobrantes ({report.shifts.length})</li>
              <li>• Gastos pagados de caja ({report.expenses.length})</li>
              <li>• Transferencias y tarjeta con referencia ({report.nonCashPayments.length})</li>
              <li>• Cancelaciones ({report.cancelledOrders.length})</li>
            </ul>
            <p className="text-xs text-slate-500 mt-3">Cada venta cuenta en el día en que se abrió su turno, igual que en el corte de caja.</p>
          </Card>
        </div>
      )}
    </div>
  );
}
