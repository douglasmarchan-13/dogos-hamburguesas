import { ONION_CODE } from './catalog.js';

// Personalización de productos en el carrito.
// Los precios que se calculan aquí son solo una VISTA PREVIA: el servidor recalcula
// precio, notas de cocina e insumos al crear la orden.
// `extras` = agregados con costo que regresa la API: [{ id: 'tocino', label: 'Tocino', price: 15 }]

export const isCustomizable = (product) => !!product.kind || (product.options?.length ?? 0) > 0 || (product.ingredients?.length ?? 0) > 0;

export function defaultMods(product, extras = []) {
  const mods = { choices: {}, note: '' };
  if (product.ingredients?.length) {
    mods.ingredients = Object.fromEntries(product.ingredients.map((i) => [i.code, i.included]));
    if (mods.ingredients[ONION_CODE]) mods.cebollaStyle = 'cruda';
  }
  if (product.kind) {
    mods.extras = Object.fromEntries(extras.map((e) => [e.id, 0]));
  }
  for (const opt of product.options ?? []) mods.choices[opt.id] = opt.choices[0];
  return mods;
}

export function extrasPrice(mods, extras = []) {
  if (!mods?.extras) return 0;
  return extras.reduce((sum, e) => sum + (mods.extras[e.id] || 0) * e.price, 0);
}

/** Notas legibles para cocina. type: 'remove' (SIN), 'add' (CON / +extra), 'info' */
export function describeMods(product, mods, extras = []) {
  const notes = [];
  if (!mods) return notes;
  // Mismas reglas que el servidor (backend/src/modules/orders/domain/order-pricing.ts)
  const ingredients = product.ingredients ?? [];
  if (mods.ingredients && ingredients.length) {
    const included = ingredients.filter((i) => i.included);
    const removed = included.filter((i) => !mods.ingredients[i.code]);
    if (included.length > 1 && removed.length === included.length) notes.push({ type: 'remove', text: 'SIN ingredientes' });
    else removed.forEach((i) => notes.push({ type: 'remove', text: `SIN ${i.label.toLowerCase()}` }));
    ingredients.filter((i) => !i.included && mods.ingredients[i.code]).forEach((i) => notes.push({ type: 'add', text: `CON ${i.label.toLowerCase()}` }));
    if (mods.ingredients[ONION_CODE] && mods.cebollaStyle === 'asada') notes.push({ type: 'info', text: 'Cebolla ASADA' });
  }
  if (product.kind) {
    for (const e of extras) {
      const n = mods.extras?.[e.id] || 0;
      if (n) notes.push({ type: 'add', text: `+${n > 1 ? n + ' ' : ''}${e.label}` });
    }
  }
  for (const opt of product.options ?? []) {
    if (mods.choices?.[opt.id]) notes.push({ type: 'info', text: `${opt.label}: ${mods.choices[opt.id]}` });
  }
  if (mods.note?.trim()) notes.push({ type: 'info', text: `“${mods.note.trim()}”` });
  return notes;
}

/** Quita los agregados en 0 para que dos líneas iguales se junten en el carrito. */
function compactMods(mods) {
  const m = { ...mods };
  if (m.extras) m.extras = Object.fromEntries(Object.entries(m.extras).filter(([, n]) => n > 0));
  // El estilo de cebolla solo aplica si lleva cebolla.
  if (m.ingredients && !m.ingredients[ONION_CODE]) delete m.cebollaStyle;
  return m;
}

export function buildLine(product, mods, qty = 1, extras = []) {
  const m = compactMods(mods ?? defaultMods(product, extras));
  return {
    key: `${product.id}|${JSON.stringify(m)}`,
    productId: product.id,
    name: product.name,
    emoji: product.emoji,
    category: product.category,
    unitPrice: product.price + extrasPrice(m, extras),
    qty,
    mods: m,
    notes: describeMods(product, m, extras),
  };
}

export const cartTotal = (lines) => lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
export const cartCount = (lines) => lines.reduce((s, l) => s + l.qty, 0);
