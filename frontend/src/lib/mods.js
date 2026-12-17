import { VEGGIES, SAUCES } from './catalog.js';

// Personalización de productos en el carrito.
// Los precios que se calculan aquí son solo una VISTA PREVIA: el servidor recalcula
// precio, notas de cocina e insumos al crear la orden.
// `extras` = agregados con costo que regresa la API: [{ id: 'tocino', label: 'Tocino', price: 15 }]

export const isCustomizable = (product) => !!product.kind || (product.options?.length ?? 0) > 0;

export function defaultMods(product, extras = []) {
  const mods = { choices: {}, note: '' };
  if (product.kind) {
    mods.veggies = Object.fromEntries(VEGGIES.map((v) => [v.id, true]));
    mods.cebollaStyle = 'cruda';
    mods.sauces = Object.fromEntries(SAUCES.map((s) => [s.id, s.default]));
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
  if (product.kind && mods.veggies) {
    const off = VEGGIES.filter((v) => !mods.veggies[v.id]);
    if (off.length === VEGGIES.length) notes.push({ type: 'remove', text: 'SIN verdura' });
    else off.forEach((v) => notes.push({ type: 'remove', text: `SIN ${v.label.toLowerCase()}` }));
    if (mods.veggies.cebolla && mods.cebollaStyle === 'asada') notes.push({ type: 'info', text: 'Cebolla ASADA' });

    for (const s of SAUCES) {
      const on = !!mods.sauces?.[s.id];
      if (s.default && !on) notes.push({ type: 'remove', text: `SIN ${(s.short || s.label).toLowerCase()}` });
      if (!s.default && on) notes.push({ type: 'add', text: `CON ${(s.short || s.label).toLowerCase()}` });
    }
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
  if (!mods.extras) return mods;
  return { ...mods, extras: Object.fromEntries(Object.entries(mods.extras).filter(([, n]) => n > 0)) };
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
