import { DEFAULT_INVENTORY, PAID_EXTRAS, VEGGIES } from './catalog.js';
import { buildLine, cartTotal, defaultMods, sumConsumes } from './mods.js';
import { uid } from './format.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const NAMES = ['Juan', 'Lupita', 'Don Beto', 'Mesa 1', 'Mesa 2', 'Mesa 3', 'Karla', 'El Chino', 'Paco - gorra azul', 'Sra. Mari', 'Toño', 'Fer', 'Mesa 4', 'Luis - camisa roja', ''];

function randomMods(product) {
  const mods = defaultMods(product);
  if (product.kind && Math.random() < 0.55) {
    if (Math.random() < 0.4) mods.veggies[pick(VEGGIES).id] = false;
    if (Math.random() < 0.25) mods.cebollaStyle = 'asada';
    if (Math.random() < 0.3) mods.sauces.mostaza = false;
    if (Math.random() < 0.25) mods.sauces.quesoLiquido = true;
    if (Math.random() < 0.2) mods.sauces.picante = true;
    if (Math.random() < 0.3) mods.extras[pick(PAID_EXTRAS).id] = 1;
  }
  for (const opt of product.options ?? []) mods.choices[opt.id] = pick(opt.choices);
  return mods;
}

function randomCart(products) {
  const mains = products.filter((p) => p.active && ['dogos', 'hamburguesas', 'combos'].includes(p.category));
  const sides = products.filter((p) => p.active && p.category === 'extras');
  const drinks = products.filter((p) => p.active && p.category === 'bebidas');
  // Ponderamos: el dogo sencillo y la burger sencilla se venden más
  const weighted = [...mains, ...mains.filter((p) => /sencill|combo/i.test(p.name)), ...mains.filter((p) => /sencill/i.test(p.name))];
  const lines = [];
  const add = (product, qty = 1) => {
    const line = buildLine(product, product.kind || product.options?.length ? randomMods(product) : null, qty);
    const ex = lines.find((l) => l.key === line.key);
    if (ex) ex.qty += qty;
    else lines.push(line);
  };
  const nMains = rand(1, 3);
  for (let i = 0; i < nMains; i++) add(pick(weighted), Math.random() < 0.25 ? 2 : 1);
  if (Math.random() < 0.45 && sides.length) add(pick(sides));
  if (Math.random() < 0.6 && drinks.length) add(pick(drinks), rand(1, 2));
  return lines;
}

function randomPayment(total) {
  const r = Math.random();
  if (r < 0.55) {
    const bills = [50, 100, 200, 500].filter((b) => b >= total);
    const received = Math.random() < 0.3 || !bills.length ? total : bills[0];
    return { method: 'efectivo', parts: [{ method: 'efectivo', amount: total }], received, change: received - total };
  }
  if (r < 0.8) return { method: 'transferencia', parts: [{ method: 'transferencia', amount: total }] };
  if (r < 0.95) return { method: 'tarjeta', terminal: pick(['Clip', 'Mercado Pago']), parts: [{ method: 'tarjeta', amount: total }] };
  const cash = Math.min(100, Math.floor(total / 2));
  return {
    method: 'mixto',
    parts: [{ method: 'efectivo', amount: cash }, { method: 'transferencia', amount: total - cash }],
    received: cash, change: 0,
  };
}

/** Genera un turno de ~5 horas con ventas, gastos y órdenes activas en cocina. */
export function generateMockData(state) {
  const now = Date.now();
  const openedAt = now - (5 * 60 + 10) * 60000;
  const shift = { id: uid(), openedAt, openingCash: 500, seq: 0 };
  let inventory = DEFAULT_INVENTORY.map((i) => ({ ...i, qty: i.qty + 40 }));
  const orders = [];

  const makeOrder = (createdAt, status, paid) => {
    const items = randomCart(state.products);
    const total = cartTotal(items);
    const consumes = sumConsumes(items);
    shift.seq += 1;
    const order = {
      id: uid(), number: shift.seq, shiftId: shift.id, createdAt, statusAt: createdAt + 60000,
      customer: pick(NAMES), mode: pick(['aqui', 'aqui', 'llevar', 'llevar', 'whatsapp']),
      items, total, consumes, status, paid, payment: null,
    };
    if (paid) {
      order.payment = randomPayment(total);
      order.paidAt = createdAt;
      inventory = inventory.map((i) => (consumes[i.id] ? { ...i, qty: i.qty - consumes[i.id] } : i));
    }
    if (status === 'entregado') order.deliveredAt = createdAt + rand(5, 14) * 60000;
    orders.push(order);
    return order;
  };

  const historic = 30;
  for (let i = 0; i < historic; i++) {
    const t = openedAt + Math.floor(((now - 25 * 60000 - openedAt) * i) / historic) + rand(0, 4) * 60000;
    makeOrder(t, 'entregado', true);
  }
  // Una cancelada
  const c = makeOrder(openedAt + 95 * 60000, 'cancelado', false);
  c.cancelReason = 'Cliente se fue';

  // Activas en cocina para ver los colores del KDS
  makeOrder(now - 17 * 60000, 'preparando', true);
  makeOrder(now - 10 * 60000, 'preparando', true);
  makeOrder(now - 6 * 60000, 'listo', true);
  const wa = makeOrder(now - 2 * 60000, 'nuevo', false);
  wa.mode = 'whatsapp';
  wa.customer = 'Pedido WhatsApp - Sra. Mari';
  makeOrder(now - 1 * 60000, 'nuevo', true);

  const expenses = [
    { concept: 'Compra de hielo', amount: 40, at: 40 },
    { concept: 'Bolsas y servilletas', amount: 60, at: 120 },
    { concept: 'Refrescos en tienda', amount: 150, at: 200 },
  ].map((e) => ({ id: uid(), shiftId: shift.id, createdAt: openedAt + e.at * 60000, concept: e.concept, amount: e.amount }));

  return {
    ...state,
    shift,
    inventory,
    orders: [...state.orders.filter((o) => o.shiftId === undefined), ...orders],
    expenses,
    cart: [],
  };
}
