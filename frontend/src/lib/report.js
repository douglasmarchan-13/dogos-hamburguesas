import { money, time, dateLong, duration } from './format.js';

export const ACTIVE_STATUSES = ['nuevo', 'preparando', 'listo'];

export function computeReport(state, now = Date.now()) {
  const shift = state.shift;
  const shiftId = shift?.id;
  const orders = state.orders.filter((o) => o.shiftId === shiftId);
  const sold = orders.filter((o) => o.paid && o.status !== 'cancelado');
  const cancelled = orders.filter((o) => o.status === 'cancelado');
  const pendingPayment = orders.filter((o) => !o.paid && o.status !== 'cancelado');
  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));

  const byMethod = { efectivo: 0, transferencia: 0, tarjeta: 0 };
  for (const o of sold) for (const part of o.payment?.parts ?? []) byMethod[part.method] = (byMethod[part.method] || 0) + part.amount;

  const totalSales = sold.reduce((s, o) => s + o.total, 0);
  const expenses = state.expenses.filter((e) => e.shiftId === shiftId);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const openingCash = shift?.openingCash || 0;
  const expectedCash = openingCash + byMethod.efectivo - totalExpenses;

  const prod = {};
  let itemsSold = 0;
  for (const o of sold) {
    for (const l of o.items) {
      prod[l.name] ??= { name: l.name, emoji: l.emoji, qty: 0, total: 0 };
      prod[l.name].qty += l.qty;
      prod[l.name].total += l.unitPrice * l.qty;
      itemsSold += l.qty;
    }
  }
  const topProducts = Object.values(prod).sort((a, b) => b.qty - a.qty || b.total - a.total);

  const consumed = {};
  for (const o of sold) for (const [k, v] of Object.entries(o.consumes || {})) consumed[k] = (consumed[k] || 0) + v;

  return {
    shift, orders, sold, cancelled, pendingPayment, active, byMethod, totalSales, expenses, totalExpenses,
    openingCash, expectedCash, topProducts, consumed, itemsSold,
    avgTicket: sold.length ? totalSales / sold.length : 0,
    cancelledTotal: cancelled.reduce((s, o) => s + o.total, 0),
    shiftDuration: shift ? now - shift.openedAt : 0,
  };
}

export function buildWhatsAppSummary(state, report, countedCash, now = Date.now()) {
  const r = report;
  const L = [];
  L.push(`*🌭 CORTE DE CAJA – ${state.settings.businessName}*`);
  L.push(`📅 ${dateLong(now)}`);
  if (r.shift) L.push(`⏰ Turno: ${time(r.shift.openedAt)} – ${time(now)} (${duration(now - r.shift.openedAt)})`);
  L.push('');
  L.push(`*💰 VENTAS: ${money(r.totalSales)}*`);
  L.push(`${r.sold.length} órdenes · ${r.itemsSold} productos · ticket prom. ${money(r.avgTicket)}`);
  L.push(`• Efectivo: ${money(r.byMethod.efectivo)}`);
  L.push(`• Transferencia: ${money(r.byMethod.transferencia)}`);
  L.push(`• Tarjeta: ${money(r.byMethod.tarjeta)}`);
  L.push('');
  L.push(`*💸 GASTOS: ${money(r.totalExpenses)}*`);
  if (r.expenses.length) r.expenses.forEach((e) => L.push(`• ${e.concept} – ${money(e.amount)}`));
  else L.push('• Sin gastos');
  L.push('');
  L.push('*🏦 CAJA*');
  L.push(`Fondo inicial: ${money(r.openingCash)}`);
  L.push(`+ Ventas efectivo: ${money(r.byMethod.efectivo)}`);
  L.push(`– Gastos: ${money(r.totalExpenses)}`);
  L.push(`= *Efectivo esperado: ${money(r.expectedCash)}*`);
  if (countedCash != null && countedCash !== '') {
    const diff = Number(countedCash) - r.expectedCash;
    const label = diff === 0 ? '✅ Cuadra' : diff > 0 ? `Sobrante +${money(diff)}` : `⚠️ Faltante -${money(Math.abs(diff))}`;
    L.push(`Efectivo contado: ${money(countedCash)} (${label})`);
  }
  L.push('');
  if (r.topProducts.length) {
    L.push('*🏆 TOP PRODUCTOS*');
    r.topProducts.slice(0, 5).forEach((p, i) => L.push(`${i + 1}. ${p.name} × ${p.qty} (${money(p.total)})`));
    L.push('');
  }
  L.push('*📦 INSUMOS*');
  for (const item of state.inventory) {
    const used = r.consumed[item.id] || 0;
    L.push(`• ${item.name}: usados ${used} · quedan ${item.qty}${item.qty <= item.min ? ' ⚠️' : ''}`);
  }
  if (r.cancelled.length) {
    L.push('');
    L.push(`❌ Cancelaciones: ${r.cancelled.length} (${money(r.cancelledTotal)})`);
  }
  if (r.pendingPayment.length) {
    L.push(`⏳ Órdenes sin cobrar: ${r.pendingPayment.length} (${money(r.pendingPayment.reduce((s, o) => s + o.total, 0))})`);
  }
  return L.join('\n');
}
