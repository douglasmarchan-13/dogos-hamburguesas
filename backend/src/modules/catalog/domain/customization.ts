/** Ingredientes sin costo que se pueden quitar/poner en dogos y hamburguesas. */

export interface FreeIngredient {
  code: string;
  label: string;
  /** Si va incluido por defecto (apagarlo genera "SIN ..."). */
  default: boolean;
  /** Etiqueta corta para la comanda. */
  short?: string;
}

export const VEGGIES: readonly FreeIngredient[] = [
  { code: 'cebolla', label: 'Cebolla', default: true },
  { code: 'tomate', label: 'Tomate', default: true },
  { code: 'lechuga', label: 'Lechuga', default: true },
  { code: 'pepinillos', label: 'Pepinillos', default: true },
];

export const SAUCES: readonly FreeIngredient[] = [
  { code: 'mayonesa', label: 'Mayonesa', default: true },
  { code: 'mostaza', label: 'Mostaza', default: true },
  { code: 'catsup', label: 'Catsup', default: true },
  { code: 'crema', label: 'Crema', default: false },
  { code: 'quesoLiquido', label: 'Queso líquido', default: false },
  { code: 'picante', label: 'Salsa picante / Chiles en vinagre', short: 'Picante', default: false },
];

export const ONION_STYLES = ['cruda', 'asada'] as const;
export type OnionStyle = (typeof ONION_STYLES)[number];

export const MAX_EXTRA_PER_ITEM = 5;
