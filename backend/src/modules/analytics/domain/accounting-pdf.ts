import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { round2 } from '../../../common/utils/money';
import { CancelledRow, DailyRow, ExpenseRow, NonCashPaymentRow, PeriodSummary, ShiftRow } from './types';

export interface AccountingReport {
  business: { name: string; taxId: string };
  accountant: { name: string; whatsapp: string };
  period: { from: string; to: string; days: number };
  timezone: string;
  generatedAt: string;
  today: string;
  summary: PeriodSummary;
  cashDifferences: { shortages: number; overages: number; net: number; count: number };
  daily: DailyRow[];
  shifts: ShiftRow[];
  expenses: ExpenseRow[];
  nonCashPayments: NonCashPaymentRow[];
  cancelledOrders: CancelledRow[];
}

// -----------------------------------------------------------------------------
// Formato (es-MX). Las fechas ya vienen en hora local de la empresa.
// -----------------------------------------------------------------------------
const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
export const money = (n: number) => currency.format(n);
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** "2026-12-17" -> "17 dic 2026" */
export function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "2026-12-17" -> "jue 17/12" */
function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** "2026-12-17T21:05:00" -> "17/12 21:05" */
function dateTime(ts: string): string {
  return `${ts.slice(8, 10)}/${ts.slice(5, 7)} ${ts.slice(11, 16)}`;
}

/** "2026-12-17T21:05:00" -> "21:05" */
const hour = (ts: string | null) => (ts ? ts.slice(11, 16) : '—');

const METHOD_LABEL = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta' } as const;

// -----------------------------------------------------------------------------
// Piezas del documento
// -----------------------------------------------------------------------------
const INK = '#0f172a';
const MUTED = '#64748b';
const RULE = '#e2e8f0';
const HEAD_FILL = '#f1f5f9';
const ACCENT = '#d97706';

const right = (text: string, extra: { bold?: boolean; color?: string } = {}) => ({ text, alignment: 'right' as const, ...extra });
const head = (labels: (string | [string, 'right'])[]): TableCell[] =>
  labels.map((l) => (Array.isArray(l) ? { text: l[0], style: 'th', alignment: 'right' } : { text: l, style: 'th' }));
/** Renglón de totales: cada celda en negritas. */
const bold = (cells: (string | { text: string; alignment?: 'right' })[]): TableCell[] =>
  cells.map((c) => (typeof c === 'string' ? { text: c, bold: true } : { ...c, bold: true }));

const tableLayout = {
  hLineWidth: (i: number, node: { table: { body: unknown[] } }) => (i === 0 || i === node.table.body.length ? 0 : i === 1 ? 1 : 0.5),
  vLineWidth: () => 0,
  hLineColor: () => RULE,
  fillColor: (row: number) => (row === 0 ? HEAD_FILL : null),
  paddingTop: () => 4,
  paddingBottom: () => 4,
  paddingLeft: () => 5,
  paddingRight: () => 5,
};

function section(title: string, note?: string): Content[] {
  return [
    { text: title, style: 'h2', headlineLevel: 1, margin: [0, 16, 0, note ? 2 : 6] },
    ...(note ? [{ text: note, style: 'note', margin: [0, 0, 0, 6] } as Content] : []),
  ];
}

function table(widths: (string | number)[], body: TableCell[][], emptyText: string): Content {
  if (body.length <= 1) return { text: emptyText, style: 'note', margin: [0, 2, 0, 0] };
  return { table: { headerRows: 1, widths, body, dontBreakRows: true }, layout: tableLayout, style: 'table' };
}

const sum = <T>(rows: T[], pick: (r: T) => number) => round2(rows.reduce((acc, r) => acc + pick(r), 0));

// -----------------------------------------------------------------------------
// Documento
// -----------------------------------------------------------------------------
export function buildAccountingPdf(r: AccountingReport): TDocumentDefinitions {
  const s = r.summary;
  const periodText = r.period.from === r.period.to ? longDate(r.period.from) : `${longDate(r.period.from)} al ${longDate(r.period.to)}`;
  const generated = new Intl.DateTimeFormat('es-MX', { timeZone: r.timezone, dateStyle: 'long', timeStyle: 'short' }).format(new Date(r.generatedAt));
  const inProgress = r.period.to >= r.today;

  const summaryRows: [string, string][] = [
    ['Ventas cobradas', money(s.total)],
    ['Tickets', String(s.orders)],
    ['Ticket promedio', money(s.averageTicket)],
    ['   Efectivo', money(s.byMethod.efectivo)],
    ['   Transferencia', money(s.byMethod.transferencia)],
    ['   Tarjeta', money(s.byMethod.tarjeta)],
    ['Gastos pagados de caja', money(s.expenses)],
    ['Ventas menos gastos de caja', money(s.net)],
    ['Cancelaciones', `${s.cancelled.count} · ${money(s.cancelled.total)}`],
    ['Faltantes de caja', money(r.cashDifferences.shortages)],
    ['Sobrantes de caja', money(r.cashDifferences.overages)],
  ];
  if (s.pending.count) summaryRows.push(['Órdenes sin cobrar (no incluidas)', `${s.pending.count} · ${money(s.pending.total)}`]);

  const daily: TableCell[][] = [
    head(['Día', ['Tickets', 'right'], ['Efectivo', 'right'], ['Transferencia', 'right'], ['Tarjeta', 'right'], ['Total', 'right'], ['Gastos', 'right']]),
    ...r.daily.map((d) => [shortDate(d.date), right(String(d.orders)), right(money(d.efectivo)), right(money(d.transferencia)), right(money(d.tarjeta)), right(money(d.total)), right(money(d.expenses))]),
  ];
  if (r.daily.length > 1) {
    daily.push(bold(['Total', right(String(sum(r.daily, (d) => d.orders))), right(money(sum(r.daily, (d) => d.efectivo))), right(money(sum(r.daily, (d) => d.transferencia))),
      right(money(sum(r.daily, (d) => d.tarjeta))), right(money(sum(r.daily, (d) => d.total))), right(money(sum(r.daily, (d) => d.expenses)))]));
  }

  const shifts: TableCell[][] = [
    head(['Día', 'Horario', 'Abrió / cerró', ['Fondo', 'right'], ['Ventas', 'right'], ['Efvo. esperado', 'right'], ['Contado', 'right'], ['Diferencia', 'right']]),
    ...r.shifts.map((x) => [
      shortDate(x.date),
      `${hour(x.openedAt)} – ${x.status === 'abierto' ? 'abierto' : hour(x.closedAt)}`,
      { text: x.closedBy && x.closedBy !== x.openedBy ? `${x.openedBy} / ${x.closedBy}` : x.openedBy, fontSize: 7.5 },
      right(money(x.openingCash)),
      right(money(x.sales)),
      right(money(x.expectedCash)),
      right(x.countedCash == null ? '—' : money(x.countedCash)),
      right(x.difference == null ? '—' : money(x.difference), x.difference && x.difference < 0 ? { color: '#b91c1c', bold: true } : {}),
    ]),
  ];

  const expenses: TableCell[][] = [
    head(['Fecha', 'Concepto', 'Registró', ['Monto', 'right']]),
    ...r.expenses.map((e: ExpenseRow) => [dateTime(e.createdAt), e.concept, e.createdBy, right(money(e.amount))]),
  ];
  if (r.expenses.length) expenses.push(bold(['Total', '', '', right(money(sum(r.expenses, (e) => e.amount)))]));

  const payments: TableCell[][] = [
    head(['Fecha', ['Orden', 'right'], 'Método', 'Referencia', 'Terminal', ['Monto', 'right']]),
    ...r.nonCashPayments.map((p) => [dateTime(p.paidAt), right(`#${p.orderNumber}`), METHOD_LABEL[p.method], p.reference || '—', p.terminal || '—', right(money(p.amount))]),
  ];
  if (r.nonCashPayments.length) {
    for (const method of ['transferencia', 'tarjeta'] as const) {
      const rows = r.nonCashPayments.filter((p) => p.method === method);
      if (rows.length) payments.push(bold([`Total ${METHOD_LABEL[method].toLowerCase()}`, '', '', '', '', right(money(sum(rows, (p) => p.amount)))]));
    }
  }

  const cancelled: TableCell[][] = [
    head(['Fecha', ['Orden', 'right'], 'Motivo', 'Estaba cobrada', ['Monto', 'right']]),
    ...r.cancelledOrders.map((c) => [dateTime(c.createdAt), right(`#${c.orderNumber}`), c.reason || '—', c.wasPaid ? 'Sí (insumos devueltos)' : 'No', right(money(c.total))]),
  ];

  return {
    pageSize: 'LETTER',
    pageMargins: [40, 40, 40, 50],
    // Un título nunca queda solo al pie de la página: si después de él solo cabe su nota, pasa a la siguiente.
    pageBreakBefore: (node, nodes) =>
      node.headlineLevel === 1 &&
      nodes.getFollowingNodesOnPage().every((n) => n.style === 'note' || (Array.isArray(n.style) && n.style.includes('note'))),
    info: { title: `Reporte contable ${r.business.name} ${r.period.from} a ${r.period.to}`, author: r.business.name, creator: 'POS' },
    defaultStyle: { font: 'Helvetica', fontSize: 9, color: INK, lineHeight: 1.15 },
    styles: {
      h1: { fontSize: 18, bold: true },
      h2: { fontSize: 12, bold: true, color: INK },
      th: { bold: true, fontSize: 8, color: MUTED },
      note: { fontSize: 8, color: MUTED },
      table: { fontSize: 8.5 },
      label: { color: MUTED },
    },
    footer: (page: number, pages: number) => ({
      columns: [
        { text: `${r.business.name} · ${periodText}`, style: 'note' },
        { text: `Página ${page} de ${pages}`, style: 'note', alignment: 'right' },
      ],
      margin: [40, 16, 40, 0],
    }),
    content: [
      {
        columns: [
          [
            { text: 'Reporte para contabilidad', style: 'note', bold: true, color: ACCENT },
            { text: r.business.name || 'Negocio', style: 'h1', margin: [0, 2, 0, 0] },
            { text: r.business.taxId ? `RFC: ${r.business.taxId}` : 'RFC: sin capturar', style: 'note', margin: [0, 2, 0, 0] },
          ],
          [
            { text: 'Periodo', style: 'note', alignment: 'right' },
            { text: periodText, bold: true, fontSize: 11, alignment: 'right' },
            { text: `${r.period.days} día(s) · generado ${generated}`, style: 'note', alignment: 'right' },
            ...(r.accountant.name ? [{ text: `Para: ${r.accountant.name}`, style: 'note', alignment: 'right' } as Content] : []),
          ],
        ],
      },
      { canvas: [{ type: 'line', x1: 0, y1: 8, x2: 532, y2: 8, lineWidth: 2, lineColor: ACCENT }] },
      ...(inProgress ? [{ text: 'El periodo incluye el día de hoy: las cifras pueden cambiar si hay turnos abiertos.', style: 'note', color: ACCENT, margin: [0, 8, 0, 0] } as Content] : []),

      ...section('Resumen'),
      {
        columns: [{
          width: 320,
          table: { widths: ['*', 'auto'], body: summaryRows.map(([label, value]) => [{ text: label, style: label.startsWith('   ') ? 'label' : undefined }, right(value, { bold: !label.startsWith('   ') })]) },
          layout: { ...tableLayout, fillColor: () => null, hLineWidth: (i: number) => (i === 0 ? 0 : 0.5) },
          style: 'table',
        }, { width: '*', text: '' }],
      },

      ...section('Ventas por día'),
      table(['auto', 'auto', '*', '*', '*', '*', '*'], daily, 'Sin ventas en el periodo.'),

      ...section('Cortes de caja', 'Efectivo esperado = fondo inicial + ventas en efectivo - gastos. Diferencia negativa = faltante.'),
      table(['auto', 'auto', '*', 'auto', 'auto', 'auto', 'auto', 'auto'], shifts, 'Sin turnos en el periodo.'),

      ...section('Gastos pagados de caja'),
      table(['auto', '*', 'auto', 'auto'], expenses, 'Sin gastos en el periodo.'),

      ...section('Pagos con transferencia y tarjeta', 'Para conciliar contra los estados de cuenta del banco y de la terminal.'),
      table(['auto', 'auto', 'auto', '*', 'auto', 'auto'], payments, 'Sin pagos con transferencia ni tarjeta.'),

      ...section('Cancelaciones'),
      table(['auto', 'auto', '*', 'auto', 'auto'], cancelled, 'Sin cancelaciones.'),

      {
        text: 'Cada venta se asigna al día en que se abrió su turno. Montos en pesos mexicanos, tal como se cobraron al cliente. '
          + 'Las órdenes canceladas y las no cobradas no forman parte de las ventas.',
        style: 'note',
        margin: [0, 18, 0, 0],
      },
    ],
  };
}
