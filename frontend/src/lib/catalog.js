// Catálogo base de un carrito de dogos y hamburguesas en México.
// Todo es editable desde el módulo "Menú" y queda guardado en localStorage.

export const CATEGORIES = [
  { id: 'todos', label: 'Todos', emoji: '⭐' },
  { id: 'dogos', label: 'Dogos', emoji: '🌭' },
  { id: 'hamburguesas', label: 'Hamburguesas', emoji: '🍔' },
  { id: 'extras', label: 'Extras', emoji: '🍟' },
  { id: 'bebidas', label: 'Bebidas', emoji: '🥤' },
  { id: 'combos', label: 'Combos', emoji: '🎁' },
];

// Insumos críticos que se cuentan por pieza en cada turno
export const DEFAULT_INVENTORY = [
  { id: 'panDogo', name: 'Pan de dogo', qty: 60, min: 15 },
  { id: 'panHamburguesa', name: 'Pan de hamburguesa', qty: 40, min: 10 },
  { id: 'salchicha', name: 'Salchichas', qty: 80, min: 20 },
  { id: 'carne', name: 'Carnes de hamburguesa', qty: 40, min: 10 },
  { id: 'refresco', name: 'Refrescos', qty: 48, min: 12 },
];

const REFRESCOS = ['Coca-Cola', 'Mundet', 'Fresca', 'Sprite'];

// kind: 'dogo' | 'burger' -> abre el modal de preparación (verduras/aderezos/extras)
// options: elecciones obligatorias (ej. refresco del combo)
// consumes: piezas de insumo que se descuentan al cobrar
const p = (id, category, name, price, emoji, extra = {}) => ({
  id, category, name, price, emoji, active: true, kind: null, consumes: {}, options: [], ...extra,
});

export const DEFAULT_PRODUCTS = [
  // Dogos
  p('dogo-sencillo', 'dogos', 'Dogo Sencillo', 35, '🌭', { kind: 'dogo', consumes: { panDogo: 1, salchicha: 1 } }),
  p('dogo-especial', 'dogos', 'Dogo Especial', 50, '🌭', { kind: 'dogo', desc: 'Con tocino y salchicha asada', consumes: { panDogo: 1, salchicha: 1 } }),
  p('dogo-doble', 'dogos', 'Dogo Doble', 55, '🌭', { kind: 'dogo', desc: 'Doble salchicha', consumes: { panDogo: 1, salchicha: 2 } }),
  p('chili-dogo', 'dogos', 'Chili Dogo', 55, '🌶️', { kind: 'dogo', desc: 'Con chili con carne', consumes: { panDogo: 1, salchicha: 1 } }),
  p('dogo-momia', 'dogos', 'Dogo Momia', 60, '🧟', { kind: 'dogo', desc: 'Envuelto en tocino y queso', consumes: { panDogo: 1, salchicha: 1 } }),

  // Hamburguesas
  p('burger-sencilla', 'hamburguesas', 'Hamburguesa Sencilla', 65, '🍔', { kind: 'burger', desc: 'Carne de res', consumes: { panHamburguesa: 1, carne: 1 } }),
  p('burger-especial', 'hamburguesas', 'Hamburguesa Especial', 85, '🍔', { kind: 'burger', desc: 'Jamón, queso amarillo y tocino', consumes: { panHamburguesa: 1, carne: 1 } }),
  p('burger-doble', 'hamburguesas', 'Doble Carne', 110, '🍔', { kind: 'burger', desc: 'Dos carnes de res', consumes: { panHamburguesa: 1, carne: 2 } }),
  p('burger-hawaiana', 'hamburguesas', 'Hawaiana', 90, '🍍', { kind: 'burger', desc: 'Con piña asada', consumes: { panHamburguesa: 1, carne: 1 } }),
  p('burger-pollo', 'hamburguesas', 'Pollo Crujiente', 90, '🍗', { kind: 'burger', consumes: { panHamburguesa: 1 } }),
  p('burger-arrachera', 'hamburguesas', 'Arrachera', 130, '🥩', { kind: 'burger', consumes: { panHamburguesa: 1 } }),

  // Complementos / Extras
  p('papas-francesa', 'extras', 'Papas a la Francesa', 45, '🍟'),
  p('papas-gajo', 'extras', 'Papas Gajo', 55, '🥔'),
  p('aros-cebolla', 'extras', 'Aros de Cebolla', 55, '🧅'),
  p('salchipulpos', 'extras', 'Salchipulpos', 50, '🐙', { consumes: { salchicha: 2 } }),
  p('extra-tocino', 'extras', 'Extra Tocino', 15, '🥓'),
  p('extra-queso', 'extras', 'Extra Queso Amarillo', 10, '🧀'),
  p('extra-carne', 'extras', 'Extra Carne', 25, '🥩', { consumes: { carne: 1 } }),
  p('chiles-toreados', 'extras', 'Chiles Toreados', 20, '🌶️'),

  // Bebidas
  ...REFRESCOS.map((r) => p(`refresco-${r.toLowerCase().replace(/[^a-z]/g, '')}`, 'bebidas', r, 25, '🥤', { consumes: { refresco: 1 } })),
  ...['Horchata', 'Jamaica', 'Cebada'].flatMap((a) => [
    p(`agua-${a.toLowerCase()}-medio`, 'bebidas', `${a} ½ L`, 25, a === 'Jamaica' ? '🌺' : '🥛'),
    p(`agua-${a.toLowerCase()}-litro`, 'bebidas', `${a} 1 L`, 40, a === 'Jamaica' ? '🌺' : '🥛'),
  ]),
  p('agua-natural', 'bebidas', 'Agua Natural', 15, '💧'),
  p('te-helado', 'bebidas', 'Té Helado', 30, '🧋'),

  // Combos
  p('combo-dogo', 'combos', 'Combo Dogo', 85, '🎁', {
    kind: 'dogo', desc: 'Dogo + Papas + Refresco',
    consumes: { panDogo: 1, salchicha: 1, refresco: 1 },
    options: [{ id: 'refresco', label: 'Refresco', choices: REFRESCOS }],
  }),
  p('combo-burger', 'combos', 'Combo Burguer', 120, '🎁', {
    kind: 'burger', desc: 'Hamburguesa + Papas + Refresco',
    consumes: { panHamburguesa: 1, carne: 1, refresco: 1 },
    options: [{ id: 'refresco', label: 'Refresco', choices: REFRESCOS }],
  }),
];

// --- Personalización ---------------------------------------------------------

export const VEGGIES = [
  { id: 'cebolla', label: 'Cebolla' },
  { id: 'tomate', label: 'Tomate' },
  { id: 'lechuga', label: 'Lechuga' },
  { id: 'pepinillos', label: 'Pepinillos' },
];

export const SAUCES = [
  { id: 'mayonesa', label: 'Mayonesa', default: true },
  { id: 'mostaza', label: 'Mostaza', default: true },
  { id: 'catsup', label: 'Catsup', default: true },
  { id: 'crema', label: 'Crema', default: false },
  { id: 'quesoLiquido', label: 'Queso líquido', default: false },
  { id: 'picante', label: 'Salsa picante / Chiles en vinagre', short: 'Picante', default: false },
];

export const PAID_EXTRAS = [
  { id: 'tocino', label: 'Tocino', price: 15 },
  { id: 'queso', label: 'Queso', price: 10 },
  { id: 'carne', label: 'Carne', price: 25, consumes: { carne: 1 } },
  { id: 'salchicha', label: 'Salchicha', price: 15, consumes: { salchicha: 1 } },
];

export const ORDER_MODES = [
  { id: 'aqui', label: 'Comer aquí', short: 'Aquí' },
  { id: 'llevar', label: 'Para llevar', short: 'Llevar' },
  { id: 'whatsapp', label: 'WhatsApp / Tel.', short: 'WhatsApp' },
];

export const PAYMENT_LABELS = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia SPEI',
  tarjeta: 'Tarjeta',
  mixto: 'Pago mixto',
};

export const EXPENSE_PRESETS = [
  { concept: 'Compra de hielo', amount: 40 },
  { concept: 'Bolsas y servilletas', amount: 60 },
  { concept: 'Refrescos en tienda', amount: 150 },
  { concept: 'Gas', amount: 0 },
  { concept: 'Pan extra', amount: 0 },
  { concept: 'Verdura', amount: 0 },
];

export const DEFAULT_SETTINGS = {
  businessName: 'Dogos Mike’s',
  ownerWhatsApp: '',
  bankName: 'BBVA',
  clabe: '012 180 0123 4567 8901',
  accountHolder: 'Juan Pérez López',
  yellowMinutes: 8,
  redMinutes: 15,
};
