import { DomainError } from '../../../common/errors/domain.error';
import { ProductKind } from '../../../common/enums';
import { round2 } from '../../../common/utils/money';
import { MAX_EXTRA_PER_ITEM, ONION_CODE, OnionStyle } from '../../catalog/domain/customization';

// ---------------------------------------------------------------------------
// Tipos (independientes de TypeORM para que el dominio sea puro y testeable)
// ---------------------------------------------------------------------------

export interface PricingProduct {
  id: string;
  name: string;
  emoji: string;
  price: number;
  kind: ProductKind | null;
  active: boolean;
  options: { code: string; label: string; choices: string[] }[];
  supplies: { supplyId: string; quantity: number }[];
  /** Ingredientes sin costo. included = va por defecto (se puede quitar); false = opcional (se puede pedir). */
  ingredients: { code: string; name: string; included: boolean }[];
}

export interface PricingExtra {
  code: string;
  name: string;
  price: number;
  supplyId: string | null;
  supplyQty: number;
}

/** Personalización tal como llega del cliente. */
export interface ItemModsInput {
  /** Código de ingrediente -> lo lleva. Lo que no venga toma el valor por defecto del producto. */
  ingredients?: Record<string, boolean>;
  cebollaStyle?: OnionStyle;
  extras?: Record<string, number>;
  choices?: Record<string, string>;
  note?: string;
}

/** Personalización normalizada que se guarda en la orden. */
export interface ItemMods {
  ingredients?: Record<string, boolean>;
  cebollaStyle?: OnionStyle;
  extras?: Record<string, number>;
  choices: Record<string, string>;
  note: string;
}

export type PrepNoteType = 'remove' | 'add' | 'info';
export interface PrepNote {
  type: PrepNoteType;
  text: string;
}

export interface PricedLine {
  productId: string;
  productName: string;
  emoji: string;
  basePrice: number;
  unitPrice: number;
  quantity: number;
  mods: ItemMods;
  notes: PrepNote[];
  /** Insumos totales de la línea (ya multiplicados por la cantidad). supplyId -> piezas */
  usage: Map<string, number>;
}

// ---------------------------------------------------------------------------
// Lógica
// ---------------------------------------------------------------------------

function normalizeMods(product: PricingProduct, input: ItemModsInput, extras: Map<string, PricingExtra>): ItemMods {
  const mods: ItemMods = { choices: {}, note: (input.note ?? '').trim().slice(0, 120) };

  if (product.ingredients.length) {
    for (const code of Object.keys(input.ingredients ?? {})) {
      if (!product.ingredients.some((i) => i.code === code)) {
        throw new DomainError(`"${product.name}" ya no lleva el ingrediente "${code}". Vuelve a agregarlo al carrito.`);
      }
    }
    mods.ingredients = Object.fromEntries(product.ingredients.map((i) => [i.code, input.ingredients?.[i.code] ?? i.included]));
    if (mods.ingredients[ONION_CODE]) mods.cebollaStyle = input.cebollaStyle ?? 'cruda';
  }

  if (product.kind) {
    mods.extras = {};
    for (const [code, count] of Object.entries(input.extras ?? {})) {
      if (!extras.has(code)) throw new DomainError(`El agregado "${code}" no existe o no está disponible`);
      if (!Number.isInteger(count) || count < 0 || count > MAX_EXTRA_PER_ITEM) {
        throw new DomainError(`Cantidad inválida para el agregado "${code}" (0 a ${MAX_EXTRA_PER_ITEM})`);
      }
      if (count > 0) mods.extras[code] = count;
    }
  } else if (Object.values(input.extras ?? {}).some((n) => n > 0)) {
    throw new DomainError(`"${product.name}" no admite agregados`);
  }

  for (const option of product.options) {
    const choice = input.choices?.[option.code];
    if (!choice) throw new DomainError(`Elige ${option.label.toLowerCase()} para "${product.name}"`);
    if (!option.choices.includes(choice)) throw new DomainError(`"${choice}" no es una opción válida de ${option.label}`);
    mods.choices[option.code] = choice;
  }
  return mods;
}

/** Notas legibles para la cocina: solo lo que cambia respecto a la receta normal. */
export function describeMods(product: Pick<PricingProduct, 'kind' | 'options' | 'ingredients'>, mods: ItemMods, extras: Map<string, PricingExtra>): PrepNote[] {
  const notes: PrepNote[] = [];
  if (mods.ingredients) {
    const included = product.ingredients.filter((i) => i.included);
    const removed = included.filter((i) => !mods.ingredients![i.code]);
    if (included.length > 1 && removed.length === included.length) notes.push({ type: 'remove', text: 'SIN ingredientes' });
    else removed.forEach((i) => notes.push({ type: 'remove', text: `SIN ${i.name.toLowerCase()}` }));
    product.ingredients
      .filter((i) => !i.included && mods.ingredients![i.code])
      .forEach((i) => notes.push({ type: 'add', text: `CON ${i.name.toLowerCase()}` }));
    if (mods.ingredients[ONION_CODE] && mods.cebollaStyle === 'asada') notes.push({ type: 'info', text: 'Cebolla ASADA' });
  }
  if (product.kind) {
    for (const [code, count] of Object.entries(mods.extras ?? {})) {
      const name = extras.get(code)?.name ?? code;
      notes.push({ type: 'add', text: `+${count > 1 ? `${count} ` : ''}${name}` });
    }
  }
  for (const option of product.options) {
    const choice = mods.choices[option.code];
    if (choice) notes.push({ type: 'info', text: `${option.label}: ${choice}` });
  }
  if (mods.note) notes.push({ type: 'info', text: `“${mods.note}”` });
  return notes;
}

/** Calcula precio, notas e insumos de una línea. El precio SIEMPRE lo decide el servidor. */
export function priceLine(
  product: PricingProduct,
  extras: Map<string, PricingExtra>,
  input: ItemModsInput | undefined,
  quantity: number,
): PricedLine {
  if (!product.active) throw new DomainError(`"${product.name}" no está disponible`);
  if (!Number.isInteger(quantity) || quantity < 1) throw new DomainError('La cantidad debe ser un entero mayor a cero');

  const mods = normalizeMods(product, input ?? {}, extras);
  const extrasCost = Object.entries(mods.extras ?? {}).reduce((acc, [code, n]) => acc + extras.get(code)!.price * n, 0);

  const usagePerUnit = new Map<string, number>();
  const add = (supplyId: string, qty: number) => usagePerUnit.set(supplyId, (usagePerUnit.get(supplyId) ?? 0) + qty);
  product.supplies.forEach((s) => add(s.supplyId, s.quantity));
  for (const [code, n] of Object.entries(mods.extras ?? {})) {
    const extra = extras.get(code)!;
    if (extra.supplyId && extra.supplyQty > 0) add(extra.supplyId, extra.supplyQty * n);
  }

  return {
    productId: product.id,
    productName: product.name,
    emoji: product.emoji,
    basePrice: product.price,
    unitPrice: round2(product.price + extrasCost),
    quantity,
    mods,
    notes: describeMods(product, mods, extras),
    usage: new Map([...usagePerUnit].map(([id, qty]) => [id, qty * quantity])),
  };
}

/** Une líneas idénticas (mismo producto y misma personalización). */
export function mergeLines(lines: PricedLine[]): PricedLine[] {
  const byKey = new Map<string, PricedLine>();
  for (const line of lines) {
    const key = `${line.productId}|${JSON.stringify(line.mods)}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...line, usage: new Map(line.usage) });
      continue;
    }
    existing.quantity += line.quantity;
    line.usage.forEach((qty, id) => existing.usage.set(id, (existing.usage.get(id) ?? 0) + qty));
  }
  return [...byKey.values()];
}

export const orderTotal = (lines: PricedLine[]): number => round2(lines.reduce((acc, l) => acc + l.unitPrice * l.quantity, 0));

export function totalUsage(lines: PricedLine[]): Map<string, number> {
  const usage = new Map<string, number>();
  lines.forEach((l) => l.usage.forEach((qty, id) => usage.set(id, (usage.get(id) ?? 0) + qty)));
  return usage;
}
