import { useState } from 'react';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { Card, cx } from './ui.jsx';

// Gráficas ligeras en HTML (sin librerías). Una sola serie por gráfica, en el ámbar de la app:
// barras <= 24px, punta redondeada de 4px y base recta, rejilla tenue, etiqueta solo en el valor
// más alto, tooltip al pasar el cursor o tocar, y la misma información disponible como tabla.

/** Tope "redondo" del eje: 0 / 250 / 500, 0 / 1,000 / 2,000 ... */
function niceMax(max) {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow >= max / 2) * pow;
  return step * 2;
}

const compact = (n) => (n >= 10000 ? `${Math.round(n / 1000)}K` : n.toLocaleString('es-MX'));

/**
 * Columnas verticales.
 * data: [{ key, label, value, detail? }]  ·  highlight: key resaltada (las demás en gris)
 * onSelect: al tocar una columna  ·  format: valor -> texto
 */
export function ColumnChart({ data, format, height = 160, highlight, onSelect, empty = 'Sin datos', caption, tableHeaders = ['', 'Valor'] }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  if (!data.length || max === 0) {
    return <div className="grid place-items-center text-sm text-slate-500" style={{ height: height + 24 }}>{empty}</div>;
  }
  const top = niceMax(max);
  const peak = data.reduce((a, d) => (d.value > a.value ? d : a), data[0]);
  const every = Math.ceil(data.length / 12); // no más de ~12 etiquetas en el eje X

  return (
    <figure>
      <div className="flex gap-2">
        {/* Eje Y */}
        <div className="relative w-10 shrink-0 text-[11px] text-slate-500 tabular-nums" style={{ height }}>
          {[top, top / 2, 0].map((t, i) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${i * 50}%` }}>{compact(t)}</span>
          ))}
        </div>
        <div className="flex-1 min-w-0">
          <div className="relative" style={{ height }}>
            {[0, 50, 100].map((p) => <div key={p} className="absolute inset-x-0 h-px bg-slate-800" style={{ top: `${p}%` }} />)}
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {data.map((d) => {
                const on = hover === d.key;
                const dim = highlight && d.key !== highlight;
                return (
                  <button key={d.key} type="button"
                    className={cx('relative flex-1 h-full flex items-end justify-center outline-none', onSelect ? 'cursor-pointer' : 'cursor-default')}
                    onMouseEnter={() => setHover(d.key)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(d.key)} onBlur={() => setHover(null)}
                    onClick={() => (onSelect ? onSelect(d.key) : setHover(on ? null : d.key))}
                    aria-label={`${d.label}: ${format(d.value)}`}>
                    <span className={cx('block w-full max-w-6 rounded-t-[4px] transition-colors', dim ? 'bg-slate-600' : 'bg-amber-400', on && (dim ? 'bg-slate-400' : 'bg-amber-300'))}
                      style={{ height: `${(d.value / top) * 100}%` }} />
                    {d.key === peak.key && !on && (
                      <span className="absolute left-1/2 -translate-x-1/2 text-[11px] font-bold text-slate-200 tabular-nums whitespace-nowrap pointer-events-none"
                        style={{ bottom: `calc(${(d.value / top) * 100}% + 4px)` }}>{format(d.value)}</span>
                    )}
                    {on && (
                      <span className="absolute z-10 left-1/2 -translate-x-1/2 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 shadow-xl text-xs text-left whitespace-nowrap pointer-events-none"
                        style={{ bottom: `calc(${Math.min((d.value / top) * 100, 70)}% + 8px)` }}>
                        <span className="block text-slate-400">{d.label}</span>
                        <span className="block font-black text-slate-100 tabular-nums">{format(d.value)}</span>
                        {d.detail && <span className="block text-slate-400">{d.detail}</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          {/* Eje X */}
          <div className="flex gap-[2px] mt-1">
            {data.map((d, i) => (
              <span key={d.key} className={cx('flex-1 text-center text-[11px] truncate', d.key === highlight ? 'text-slate-200 font-bold' : 'text-slate-500')}>
                {i % every === 0 || d.key === highlight ? d.shortLabel ?? d.label : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
      <DataTable caption={caption} headers={tableHeaders} rows={data.map((d) => [d.label, format(d.value), d.detail])} />
    </figure>
  );
}

/** Barras horizontales etiquetadas: nombre a la izquierda, valor al final de la barra. */
export function BarList({ rows, format, empty = 'Sin datos' }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length || max === 0) return <p className="text-sm text-slate-500 py-4 text-center">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate text-slate-200 font-semibold">{r.label}</span>
            <span className="shrink-0 tabular-nums font-black">{format(r.value)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-slate-800 overflow-hidden" title={`${r.label}: ${format(r.value)}`}>
            <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.max((r.value / max) * 100, r.value > 0 ? 2 : 0)}%` }} />
          </div>
          {r.sub && <p className="text-xs text-slate-500 mt-0.5">{r.sub}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Tabla con los mismos datos de la gráfica (accesible y para copiar cifras). */
function DataTable({ caption = 'Ver como tabla', headers, rows }) {
  const hasDetail = rows.some((r) => r[2]);
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-slate-500 hover:text-slate-300 select-none">{caption}</summary>
      <table className="mt-2 w-full tabular-nums">
        <thead><tr className="text-slate-500">
          <th className="text-left font-semibold py-1">{headers[0]}</th>
          <th className="text-right font-semibold py-1">{headers[1]}</th>
          {hasDetail && <th className="text-right font-semibold py-1">{headers[2] ?? ''}</th>}
        </tr></thead>
        <tbody>
          {rows.map(([a, b, c]) => (
            <tr key={a} className="border-t border-slate-800">
              <td className="py-1 text-slate-300">{a}</td>
              <td className="py-1 text-right font-bold">{b}</td>
              {hasDetail && <td className="py-1 text-right text-slate-400">{c}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Cambio contra un periodo anterior: ícono + porcentaje + contra qué. Subir es bueno. */
export function Delta({ change, against }) {
  if (change == null) return <p className="text-xs text-slate-500">{against}: sin ventas para comparar</p>;
  const up = change > 0;
  const flat = change === 0;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <p className="text-xs flex items-center gap-1">
      <Icon className={cx('size-4 shrink-0', flat ? 'text-slate-400' : up ? 'text-emerald-400' : 'text-red-400')} />
      <span className={cx('font-black tabular-nums', flat ? 'text-slate-300' : up ? 'text-emerald-300' : 'text-red-300')}>
        {up ? '+' : ''}{change.toLocaleString('es-MX')}%
      </span>
      <span className="text-slate-400">{against}</span>
    </p>
  );
}

/** Tarjeta de indicador: etiqueta, valor y (opcional) comparativos. */
export function StatTile({ label, value, children, hero, icon: Icon, className }) {
  return (
    <Card className={cx('p-4 min-w-0', className)}>
      <p className="text-sm text-slate-400 font-bold flex items-center gap-1.5">{Icon && <Icon className="size-4 shrink-0" />} {label}</p>
      <p className={cx('font-black tabular-nums mt-1 truncate', hero ? 'text-4xl md:text-5xl text-amber-300' : 'text-2xl md:text-3xl')}>{value}</p>
      {children && <div className="mt-2 space-y-1">{children}</div>}
    </Card>
  );
}
