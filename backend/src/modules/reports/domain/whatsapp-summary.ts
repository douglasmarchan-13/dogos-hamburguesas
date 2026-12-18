import { ShiftReport } from './shift-report';

const money = (n: number) =>
  '$' + n.toLocaleString('es-MX', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

const TZ = 'America/Mexico_City';
const time = (d: Date) => d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
const date = (d: Date) => d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });

function duration(ms: number): string {
  const mins = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h}h ${mins % 60}m` : `${mins} min`;
}

/** Texto del corte de caja listo para pegar en WhatsApp. */
export function buildWhatsAppSummary(businessName: string, r: ShiftReport, now = new Date()): string {
  const end = r.shift.closedAt ?? now;
  const L: string[] = [];
  L.push(`*🌭 CORTE DE CAJA – ${businessName}*`);
  L.push(`📅 ${date(end)}`);
  L.push(`⏰ Turno: ${time(r.shift.openedAt)} – ${time(end)} (${duration(end.getTime() - r.shift.openedAt.getTime())})`);
  L.push('');
  L.push(`*💰 VENTAS: ${money(r.sales.total)}*`);
  L.push(`${r.sales.orders} órdenes · ${r.sales.items} productos · ticket prom. ${money(r.sales.averageTicket)}`);
  L.push(`• Efectivo: ${money(r.sales.byMethod.efectivo)}`);
  L.push(`• Transferencia: ${money(r.sales.byMethod.transferencia)}`);
  L.push(`• Tarjeta: ${money(r.sales.byMethod.tarjeta)}`);
  if (r.byCashier.length > 1 || r.byCashier.some((c) => c.userId === null)) {
    L.push('');
    L.push('*👤 COBRADO POR*');
    r.byCashier.forEach((c) =>
      L.push(`• ${c.name}: ${money(c.total)} (${c.orders} órd.) · efectivo ${money(c.byMethod.efectivo)}`),
    );
  }
  L.push('');
  L.push(`*💸 GASTOS: ${money(r.expenses.total)}*`);
  if (r.expenses.list.length) r.expenses.list.forEach((e) => L.push(`• ${e.concept} – ${money(e.amount)}`));
  else L.push('• Sin gastos');
  L.push('');
  L.push('*🏦 CAJA*');
  L.push(`Fondo inicial: ${money(r.cash.opening)}`);
  L.push(`+ Ventas efectivo: ${money(r.cash.cashSales)}`);
  if (r.cash.keptCash) L.push(`+ Cancelaciones sin devolver: ${money(r.cash.keptCash)}`);
  L.push(`– Gastos: ${money(r.cash.expenses)}`);
  L.push(`= *Efectivo esperado: ${money(r.cash.expected)}*`);
  if (r.cash.counted !== null && r.cash.difference !== null) {
    const d = r.cash.difference;
    const label = d === 0 ? '✅ Cuadra' : d > 0 ? `Sobrante +${money(d)}` : `⚠️ Faltante -${money(Math.abs(d))}`;
    L.push(`Efectivo contado: ${money(r.cash.counted)} (${label})`);
  }
  if (r.topProducts.length) {
    L.push('');
    L.push('*🏆 TOP PRODUCTOS*');
    r.topProducts.slice(0, 5).forEach((p, i) => L.push(`${i + 1}. ${p.name} × ${p.quantity} (${money(p.total)})`));
  }
  L.push('');
  L.push('*📦 INSUMOS*');
  r.supplies.forEach((s) => L.push(`• ${s.name}: usados ${s.used} · quedan ${s.stock}${s.low ? ' ⚠️' : ''}`));
  if (r.cancelled.count) {
    L.push('');
    L.push(`❌ Cancelaciones: ${r.cancelled.count} (${money(r.cancelled.total)})`);
    if (r.cancelled.kept) L.push(`   De ellas, dinero NO devuelto: ${money(r.cancelled.kept)}`);
  }
  if (r.pendingPayment.count) L.push(`⏳ Órdenes sin cobrar: ${r.pendingPayment.count} (${money(r.pendingPayment.total)})`);
  return L.join('\n');
}
