import { VEGGIES, SAUCES, PAID_EXTRAS } from './catalog.js';

export const isCustomizable = (product) => !!product.kind || (product.options?.length ?? 0) > 0;

export function defaultMods(product) {
  const mods = { choices: {}, note: '' };
  if (product.kind) {
    mods.veggies = Object.fromEntries(VEGGIES.map((v) => [v.id, true]));
    mods.cebollaStyle = 'cruda';
    mods.sauces = Object.fromEntries(SAUCES.map((s) => [s.id, s.default]));
    mods.extras = Object.fromEntries(PAID_EXTRAS.map((e) => [e.id, 0]));
  }
  for (const opt of product.options ?? []) mods.choices[opt.id] = opt.choices[0];
  return mods;
}

export function extrasPrice(mods) {
  if (!mods?.extras) return 0;
  return PAID_EXTRAS.reduce((sum, e) => sum + (mods.extras[e.id] || 0) * e.price, 0);
}

export function lineConsumes(product, mods) {
  const out = { ...(product.consumes || {}) };
  if (mods?.extras) {
    for (const e of PAID_EXTRAS) {
      const n = mods.extras[e.id] || 0;
      if (!n || !e.consumes) continue;
      for (const [k, v] of Object.entries(e.consumes)) out[k] = (out[k] || 0) + v * n;
    }
  }
  return out;
}

/**
 * Devuelve notas de preparación legibles para cocina.
 * type: 'remove' (SIN), 'add' (CON / +extra), 'info'
 */
export function describeMods(product, mods) {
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
    for (const e of PAID_EXTRAS) {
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

export function buildLine(product, mods, qty = 1) {
  const m = mods ?? defaultMods(product);
  return {
    key: `${product.id}|${JSON.stringify(m)}`,
    productId: product.id,
    name: product.name,
    emoji: product.emoji,
    category: product.category,
    basePrice: product.price,
    unitPrice: product.price + extrasPrice(m),
    qty,
    mods: m,
    notes: describeMods(product, m),
    consumes: lineConsumes(product, m),
  };
}

export const cartTotal = (lines) => lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
export const cartCount = (lines) => lines.reduce((s, l) => s + l.qty, 0);

export function sumConsumes(lines) {
  const acc = {};
  for (const l of lines) for (const [k, v] of Object.entries(l.consumes || {})) acc[k] = (acc[k] || 0) + v * l.qty;
  return acc;
}
