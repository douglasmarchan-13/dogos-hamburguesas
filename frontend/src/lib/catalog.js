// Constantes de la interfaz. El menú, insumos, agregados con costo y ajustes vienen de la API.

export const CATEGORIES = [
  { id: 'todos', label: 'Todos', emoji: '⭐' },
  { id: 'dogos', label: 'Dogos', emoji: '🌭' },
  { id: 'hamburguesas', label: 'Hamburguesas', emoji: '🍔' },
  { id: 'extras', label: 'Extras', emoji: '🍟' },
  { id: 'bebidas', label: 'Bebidas', emoji: '🥤' },
  { id: 'combos', label: 'Combos', emoji: '🎁' },
];

// Ingredientes sin costo (deben coincidir con backend/src/modules/catalog/domain/customization.ts)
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

/** Valores mientras cargan los ajustes del servidor. */
export const DEFAULT_SETTINGS = {
  businessName: 'Dogos Mike’s',
  ownerWhatsApp: '',
  bankName: '',
  clabe: '',
  accountHolder: '',
  yellowMinutes: 8,
  redMinutes: 15,
  timezone: 'America/Mexico_City',
  taxId: '',
  accountantName: '',
  accountantWhatsApp: '',
};

/** Zonas horarias de México (deben coincidir con backend/src/common/utils/business-day.ts). */
export const TIMEZONES = [
  { id: 'America/Mexico_City', label: 'Centro (CDMX, GDL, MTY)' },
  { id: 'America/Cancun', label: 'Sureste (Quintana Roo)' },
  { id: 'America/Mazatlan', label: 'Pacífico (Sinaloa, Nayarit, BCS)' },
  { id: 'America/Hermosillo', label: 'Sonora' },
  { id: 'America/Tijuana', label: 'Noroeste (Baja California)' },
];

/** Permisos de navegación por rol (el backend valida de nuevo cada acción). */
export const ROLE_VIEWS = {
  gerente: ['inicio', 'pos', 'kds', 'caja', 'insumos', 'corte', 'menu', 'equipo', 'contabilidad', 'ajustes'],
  cajero: ['pos', 'kds', 'caja', 'insumos', 'corte', 'ajustes'],
  cocina: ['kds', 'ajustes'],
};

export const ROLE_LABELS = { superadmin: 'Super administrador', gerente: 'Gerente', cajero: 'Caja', cocina: 'Cocina' };
