import { DomainError } from '../../../common/errors/domain.error';
import { ProductKind } from '../../../common/enums';
import { mergeLines, orderTotal, priceLine, PricingExtra, PricingProduct, totalUsage } from './order-pricing';

const extras = new Map<string, PricingExtra>([
  ['tocino', { code: 'tocino', name: 'Tocino', price: 15, supplyId: null, supplyQty: 0 }],
  ['carne', { code: 'carne', name: 'Carne', price: 25, supplyId: 'sup-carne', supplyQty: 1 }],
]);

const dogo: PricingProduct = {
  id: 'p-dogo', name: 'Dogo Sencillo', emoji: '🌭', price: 35, kind: ProductKind.Dogo, active: true, options: [],
  supplies: [{ supplyId: 'sup-pan', quantity: 1 }, { supplyId: 'sup-salchicha', quantity: 1 }],
  ingredients: [
    { code: 'cebolla', name: 'Cebolla', included: true },
    { code: 'tomate', name: 'Tomate', included: true },
    { code: 'mostaza', name: 'Mostaza', included: true },
    { code: 'crema', name: 'Crema', included: false },
  ],
};
const burger: PricingProduct = { ...dogo, id: 'p-burger', name: 'Hamburguesa', price: 65, kind: ProductKind.Burger, supplies: [{ supplyId: 'sup-carne', quantity: 1 }] };
const combo: PricingProduct = {
  ...dogo, id: 'p-combo', name: 'Combo Dogo', price: 85,
  options: [{ code: 'refresco', label: 'Refresco', choices: ['Coca-Cola', 'Sprite'] }],
};
const papas: PricingProduct = { ...dogo, id: 'p-papas', name: 'Papas', price: 45, kind: null, supplies: [], ingredients: [] };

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
