/**
 * Personalización de productos.
 * Los ingredientes sin costo (cebolla, mayonesa...) ya no son fijos: cada empresa los da de alta
 * (tabla ingredients) y cada producto elige cuáles lleva (product_ingredients).
 */

/** Si el producto lleva un ingrediente con este código, se puede pedir cruda o asada. */
export const ONION_CODE = 'cebolla';
export const ONION_STYLES = ['cruda', 'asada'] as const;
export type OnionStyle = (typeof ONION_STYLES)[number];

export const MAX_EXTRA_PER_ITEM = 5;
