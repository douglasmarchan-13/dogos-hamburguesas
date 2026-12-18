// Genera ventas de ejemplo REALES a través de la API, para probar cocina, caja y corte.
import { api } from './api.js';
import { isCombo, slotCandidates } from './mods.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;

const NAMES = ['Juan', 'Lupita', 'Don Beto', 'Mesa 1', 'Mesa 2', 'Mesa 3', 'Karla', 'Paco - gorra azul', 'Sra. Mari', 'Toño', 'Luis - camisa roja', ''];

function randomMods(product, products = []) {
  const mods = { choices: {} };
  const ingredients = product.ingredients ?? [];
  if (ingredients.length && chance(0.4)) {
    const i = pick(ingredients);
    mods.ingredients = { [i.code]: !i.included };
  }
  if (product.kind) {
    if (chance(0.3)) mods.extras = { [pick(['tocino', 'queso', 'carne', 'salchicha'])]: 1 };
  }
  for (const opt of product.options ?? []) mods.choices[opt.id] = pick(opt.choices);
  if (isCombo(product)) {
    mods.components = product.slots.map((slot) => {
      const part = pick(slotCandidates(slot, products));
      return { productId: part.id, mods: randomMods(part) };
    });
  }
  return mods;
}

function randomItems(products) {
  const active = products.filter((p) => p.active);
  // Combos solo si se pueden armar (cada espacio tiene al menos un producto).
  const mains = active.filter((p) => ['dogos', 'hamburguesas', 'combos'].includes(p.category) && (!isCombo(p) || p.slots.every((s) => slotCandidates(s, active).length)));
  const sides = active.filter((p) => ['papas', 'extras'].includes(p.category) && !p.name.startsWith('Extra'));
  const drinks = active.filter((p) => p.category === 'bebidas');
  const items = [];
  const n = 1 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) {
    const product = pick(mains);
    items.push({ productId: product.id, quantity: chance(0.25) ? 2 : 1, mods: randomMods(product, active) });
  }
  if (sides.length && chance(0.4)) items.push({ productId: pick(sides).id, quantity: 1 });
  if (drinks.length && chance(0.55)) items.push({ productId: pick(drinks).id, quantity: 1 });
  return items;
}

function randomPayment() {
  const r = Math.random();
  if (r < 0.55) return { method: 'efectivo', received: pick([200, 500]) };
  if (r < 0.8) return { method: 'transferencia' };
  if (r < 0.95) return { method: 'tarjeta', terminal: pick(['Clip', 'Mercado Pago']) };
  return { method: 'mixto', cashAmount: 50, restMethod: 'transferencia' };
}

const FLOW = ['preparando', 'listo', 'entregado'];

/** Crea `count` órdenes con distintos estados y pagos, más un par de gastos. */
export async function createDemoSales(products, count = 12) {
  for (let i = 0; i < count; i++) {
    const unpaid = i === count - 1; // la última queda "por cobrar" (pedido WhatsApp)
    const order = await api.post('/orders', {
      customer: unpaid ? 'Pedido WhatsApp - Sra. Mari' : pick(NAMES) || undefined,
      mode: unpaid ? 'whatsapp' : pick(['aqui', 'aqui', 'llevar']),
      items: randomItems(products),
      payment: unpaid ? undefined : randomPayment(),
    });
    // Las primeras quedan entregadas; las últimas se reparten en cocina.
    const steps = unpaid ? 0 : i < count - 4 ? 3 : (count - 1 - i) % 3;
    for (const status of FLOW.slice(0, steps)) await api.patch(`/orders/${order.id}/status`, { status });
  }
  await api.post('/expenses', { concept: 'Compra de hielo', amount: 40 });
  await api.post('/expenses', { concept: 'Bolsas y servilletas', amount: 60 });
  return count;
}
