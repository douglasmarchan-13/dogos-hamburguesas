import { DomainError } from '../../../common/errors/domain.error';
import { ProductKind } from '../../../common/enums';
import { mergeLines, orderTotal, priceLine, PricingExtra, PricingProduct, totalUsage } from './order-pricing';

const extras = new Map<string, PricingExtra>([
  ['tocino', { code: 'tocino', name: 'Tocino', price: 15, supplyId: null, supplyQty: 0 }],
  ['carne', { code: 'carne', name: 'Carne', price: 25, supplyId: 'sup-carne', supplyQty: 1 }],
]);

const dogo: PricingProduct = {
  id: 'p-dogo', name: 'Dogo Sencillo', emoji: '🌭', price: 35, kind: ProductKind.Dogo, active: true, categoryId: 'dogos', options: [], slots: [],
  supplies: [{ supplyId: 'sup-pan', quantity: 1 }, { supplyId: 'sup-salchicha', quantity: 1 }],
  ingredients: [
    { code: 'cebolla', name: 'Cebolla', included: true },
    { code: 'tomate', name: 'Tomate', included: true },
    { code: 'mostaza', name: 'Mostaza', included: true },
    { code: 'crema', name: 'Crema', included: false },
  ],
};
const burger: PricingProduct = { ...dogo, id: 'p-burger', name: 'Hamburguesa', price: 65, kind: ProductKind.Burger, categoryId: 'hamburguesas', supplies: [{ supplyId: 'sup-carne', quantity: 1 }] };
const combo: PricingProduct = {
  ...dogo, id: 'p-combo', name: 'Combo Dogo', price: 85,
  options: [{ code: 'refresco', label: 'Refresco', choices: ['Coca-Cola', 'Sprite'] }],
};
const papas: PricingProduct = { ...dogo, id: 'p-papas', name: 'Papas', emoji: '🍟', price: 45, kind: null, categoryId: 'papas', supplies: [], ingredients: [] };

describe('priceLine', () => {
  it('un dogo "con todo" no genera notas y cobra el precio base', () => {
    const line = priceLine(dogo, extras, undefined, 2);
    expect(line.unitPrice).toBe(35);
    expect(line.notes).toEqual([]);
    expect(line.usage.get('sup-salchicha')).toBe(2);
  });

  it('suma el costo de los agregados y genera notas de cocina', () => {
    const line = priceLine(dogo, extras, { ingredients: { cebolla: false, crema: true }, extras: { tocino: 2 } }, 1);
    expect(line.unitPrice).toBe(65);
    expect(line.notes.map((n) => n.text)).toEqual(['SIN cebolla', 'CON crema', '+2 Tocino']);
  });

  it('el extra de carne descuenta insumo', () => {
    const line = priceLine(burger, extras, { extras: { carne: 1 } }, 3);
    expect(line.unitPrice).toBe(90);
    expect(line.usage.get('sup-carne')).toBe(6); // (1 receta + 1 extra) x 3
  });

  it('marca "SIN ingredientes" cuando se quitan todos los incluidos', () => {
    const line = priceLine(dogo, extras, { ingredients: { cebolla: false, tomate: false, mostaza: false } }, 1);
    expect(line.notes[0]).toEqual({ type: 'remove', text: 'SIN ingredientes' });
  });

  it('cebolla asada solo si lleva cebolla; rechaza ingredientes que el producto no tiene', () => {
    expect(priceLine(dogo, extras, { cebollaStyle: 'asada' }, 1).notes).toContainEqual({ type: 'info', text: 'Cebolla ASADA' });
    expect(priceLine(dogo, extras, { ingredients: { cebolla: false }, cebollaStyle: 'asada' }, 1).mods.cebollaStyle).toBeUndefined();
    expect(() => priceLine(dogo, extras, { ingredients: { jamon: true } }, 1)).toThrow(/ya no lleva/);
  });

  it('exige la elección del combo y valida que exista', () => {
    expect(() => priceLine(combo, extras, {}, 1)).toThrow(DomainError);
    expect(() => priceLine(combo, extras, { choices: { refresco: 'Pepsi' } }, 1)).toThrow(/no es una opción válida/);
    expect(priceLine(combo, extras, { choices: { refresco: 'Sprite' } }, 1).notes).toContainEqual({ type: 'info', text: 'Refresco: Sprite' });
  });

  it('rechaza agregados en productos simples, extras inexistentes y productos inactivos', () => {
    expect(() => priceLine(papas, extras, { extras: { tocino: 1 } }, 1)).toThrow(/no admite agregados/);
    expect(() => priceLine(dogo, extras, { extras: { jamon: 1 } }, 1)).toThrow(/no existe/);
    expect(() => priceLine({ ...dogo, active: false }, extras, undefined, 1)).toThrow(/no está disponible/);
  });
});

describe('mergeLines / orderTotal / totalUsage', () => {
  it('une líneas idénticas y calcula totales', () => {
    const lines = mergeLines([priceLine(dogo, extras, undefined, 1), priceLine(dogo, extras, undefined, 2), priceLine(papas, extras, undefined, 1)]);
    expect(lines).toHaveLength(2);
    expect(lines[0].quantity).toBe(3);
    expect(orderTotal(lines)).toBe(150);
    expect(totalUsage(lines).get('sup-pan')).toBe(3);
  });
});

describe('combos armados', () => {
  const refresco: PricingProduct = { ...papas, id: 'p-coca', name: 'Coca-Cola', emoji: '🥤', price: 35, categoryId: 'bebidas', supplies: [{ supplyId: 'sup-refresco', quantity: 1 }] };
  const agua: PricingProduct = { ...refresco, id: 'p-agua', name: 'Agua', price: 25, supplies: [] };
  const combo4: PricingProduct = {
    ...papas, id: 'p-combo4', name: 'Combo #4', emoji: '🎁', price: 180, categoryId: 'combos',
    slots: [
      { label: 'Dogo', categoryId: 'dogos', productIds: [] },
      { label: 'Papas', categoryId: 'papas', productIds: [] },
      { label: 'Hamburguesa', categoryId: 'hamburguesas', productIds: [] },
      { label: 'Bebida', categoryId: 'bebidas', productIds: ['p-coca', 'p-agua'] },
    ],
  };
  const catalog = new Map([dogo, papas, burger, refresco, agua, combo4].map((p) => [p.id, p]));
  const pick = (bebida = 'p-coca') => [
    { productId: 'p-dogo', mods: { ingredients: { cebolla: false }, extras: { tocino: 1 } } },
    { productId: 'p-papas' },
    { productId: 'p-burger' },
    { productId: bebida },
  ];

  it('cobra el precio del combo más los agregados de sus partes y descuenta los insumos de cada parte', () => {
    const line = priceLine(combo4, extras, { components: pick() }, 2, catalog);
    expect(line.unitPrice).toBe(195);
    expect(line.usage.get('sup-salchicha')).toBe(2);
    expect(line.usage.get('sup-carne')).toBe(2);
    expect(line.usage.get('sup-refresco')).toBe(2);
    expect(line.notes.map((n) => n.text)).toEqual(['🌭 Dogo Sencillo', 'SIN cebolla', '+Tocino', '🍟 Papas', '🌭 Hamburguesa', '🥤 Coca-Cola']);
    expect(line.mods.components?.map((c) => c.slot)).toEqual(['Dogo', 'Papas', 'Hamburguesa', 'Bebida']);
  });

  it('respeta la lista de productos permitidos y la categoría de cada espacio', () => {
    expect(priceLine(combo4, extras, { components: pick('p-agua') }, 1, catalog).unitPrice).toBe(195);
    const wrong = pick();
    wrong[1] = { productId: 'p-burger' };
    expect(() => priceLine(combo4, extras, { components: wrong }, 1, catalog)).toThrow(/no se puede elegir como papas/);
  });

  it('exige un producto por espacio, rechaza partes inactivas y combos dentro de combos', () => {
    expect(() => priceLine(combo4, extras, {}, 1, catalog)).toThrow(/Elige dogo, papas, hamburguesa, bebida/);
    const inactive = new Map(catalog).set('p-papas', { ...papas, active: false });
    expect(() => priceLine(combo4, extras, { components: pick() }, 1, inactive)).toThrow(/no está disponible/);
    const nested = { ...combo4, id: 'p-x', slots: [{ label: 'Combo', categoryId: 'combos', productIds: [] }] };
    expect(() => priceLine(nested, extras, { components: [{ productId: 'p-combo4' }] }, 1, catalog)).toThrow(/no puede ir dentro/);
  });

  it('combos con las mismas partes se juntan; con partes distintas no', () => {
    const a = priceLine(combo4, extras, { components: pick() }, 1, catalog);
    const b = priceLine(combo4, extras, { components: pick() }, 1, catalog);
    const c = priceLine(combo4, extras, { components: pick('p-agua') }, 1, catalog);
    expect(mergeLines([a, b, c]).map((l) => l.quantity)).toEqual([2, 1]);
  });
});
