// Traducen las respuestas de la API al formato que usan las pantallas (y viceversa).

const ms = (iso) => (iso ? new Date(iso).getTime() : null);

/** supplies: insumos obligatorios de la categoría, { [supplyId]: cantidad } (mismo formato que product.consumes). */
export const toCategory = (c) => ({
  id: c.id,
  label: c.name,
  emoji: c.emoji,
  sortOrder: c.sortOrder,
  supplies: Object.fromEntries((c.supplies ?? []).map((s) => [s.supplyId, s.quantity])),
});

export const toProduct = (p) => ({
  id: p.id,
  code: p.code,
  category: p.categoryId,
  name: p.name,
  desc: p.description || '',
  price: p.price,
  emoji: p.emoji,
  kind: p.kind,
  active: p.active,
  sortOrder: p.sortOrder,
  options: (p.options ?? []).map((o) => ({ id: o.code, label: o.label, choices: o.choices })),
  consumes: Object.fromEntries((p.supplies ?? []).map((s) => [s.supplyId, s.quantity])),
  // [{ id, code, label, included }] — included: va por defecto (se puede quitar); si no, es opcional (se puede pedir).
  ingredients: [...(p.ingredients ?? [])]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((i) => ({ id: i.ingredientId, code: i.ingredient?.code, label: i.ingredient?.name, included: i.included })),
  // Combos: [{ label, category, productIds }] — productIds vacío = cualquier producto de la categoría.
  slots: [...(p.slots ?? [])]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => ({ label: s.label, category: s.categoryId, productIds: s.productIds ?? [] })),
});

/** Producto del editor de menú -> cuerpo para POST/PATCH /products */
export const fromProductForm = (p) => ({
  categoryId: p.category,
  name: p.name,
  description: p.desc || null,
  price: p.price,
  emoji: p.emoji,
  kind: p.kind || null,
  active: p.active,
  supplies: Object.entries(p.consumes || {}).map(([supplyId, quantity]) => ({ supplyId, quantity })),
  ingredients: (p.ingredients || []).map((i) => ({ ingredientId: i.id, included: i.included })),
  slots: (p.slots || []).map((s) => ({ label: s.label.trim(), categoryId: s.category, productIds: s.productIds || [] })),
});

export const toIngredient = (i) => ({ id: i.id, code: i.code, label: i.name, sortOrder: i.sortOrder });

export const toExtra = (e) => ({ id: e.code, dbId: e.id, label: e.name, price: e.price });

export const toSupply = (s) => ({ id: s.id, code: s.code, name: s.name, qty: s.stock, min: s.minStock });

export const toShift = (s) => s && { id: s.id, openedAt: ms(s.openedAt), openingCash: s.openingCash, seq: s.orderSeq };

export const toExpense = (e) => ({ id: e.id, shiftId: e.shiftId, createdAt: ms(e.createdAt), concept: e.concept, amount: e.amount });

export const toSettings = (s) => ({
  businessName: s.businessName,
  logo: s.logo ?? '',
  ownerWhatsApp: s.ownerWhatsapp,
  bankName: s.bankName,
  clabe: s.clabe,
  accountHolder: s.accountHolder,
  yellowMinutes: s.yellowMinutes,
  redMinutes: s.redMinutes,
  timezone: s.timezone,
  taxId: s.taxId ?? '',
  accountantName: s.accountantName ?? '',
  accountantWhatsApp: s.accountantWhatsapp ?? '',
});

export const fromSettings = (s) => ({
  businessName: s.businessName,
  ownerWhatsapp: (s.ownerWhatsApp || '').replace(/\D/g, ''),
  bankName: s.bankName,
  clabe: s.clabe,
  accountHolder: s.accountHolder,
  yellowMinutes: Number(s.yellowMinutes),
  redMinutes: Number(s.redMinutes),
  timezone: s.timezone,
  taxId: (s.taxId || '').trim().toUpperCase(),
  accountantName: (s.accountantName || '').trim(),
  accountantWhatsapp: (s.accountantWhatsApp || '').replace(/\D/g, ''),
});

export function toOrder(o) {
  const cash = o.payments?.find((p) => p.method === 'efectivo');
  return {
    id: o.id,
    number: o.number,
    shiftId: o.shiftId,
    customer: o.customer,
    mode: o.mode,
    status: o.status,
    total: o.total,
    paid: o.paid,
    createdAt: ms(o.createdAt),
    statusAt: ms(o.statusAt),
    paidAt: ms(o.paidAt),
    items: (o.items ?? []).map((i) => ({ key: i.id, name: i.productName, emoji: i.emoji, qty: i.quantity, unitPrice: i.unitPrice, notes: i.notes })),
    payment: o.paid
      ? {
          method: o.paymentMethod,
          parts: (o.payments ?? []).map((p) => ({ method: p.method, amount: p.amount })),
          received: cash?.received ?? null,
          change: cash?.changeGiven ?? 0,
        }
      : null,
  };
}

/** Pago armado por PaymentModal -> cuerpo de la API */
export function fromPayment(p) {
  switch (p.method) {
    case 'efectivo':
      return { method: 'efectivo', received: p.received };
    case 'transferencia':
      return { method: 'transferencia', reference: p.reference || undefined };
    case 'tarjeta':
      return { method: 'tarjeta', terminal: p.terminal || undefined, reference: p.reference || undefined };
    case 'mixto':
      return { method: 'mixto', cashAmount: p.parts[0].amount, restMethod: p.parts[1].method, terminal: p.terminal || undefined };
    default:
      throw new Error('Método de pago desconocido');
  }
}

/** Línea del carrito -> renglón de la orden. El servidor recalcula precio, notas e insumos. */
export const fromCartLine = (l) => ({ productId: l.productId, quantity: l.qty, mods: l.mods });

/** Corte de la API -> nombres que usan las pantallas de Caja, Insumos y Corte. */
export function toReport(r) {
  if (!r) return null;
  return {
    totalSales: r.sales.total,
    soldCount: r.sales.orders,
    itemsSold: r.sales.items,
    avgTicket: r.sales.averageTicket,
    byMethod: r.sales.byMethod,
    openingCash: r.cash.opening,
    totalExpenses: r.expenses.total,
    expectedCash: r.cash.expected,
    topProducts: r.topProducts.map((p) => ({ name: p.name, emoji: p.emoji, qty: p.quantity, total: p.total })),
    consumed: Object.fromEntries(r.supplies.map((s) => [s.id, s.used])),
    cancelledCount: r.cancelled.count,
    cancelledTotal: r.cancelled.total,
    pendingCount: r.pendingPayment.count,
    pendingTotal: r.pendingPayment.total,
    activeCount: r.activeOrders,
    byCashier: r.byCashier ?? [],
  };
}
