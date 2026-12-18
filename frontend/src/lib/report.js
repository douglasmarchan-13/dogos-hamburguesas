// El corte de caja lo calcula el backend (GET /reports/shifts/current).
// Aquí solo quedan valores de apoyo para la interfaz.

export const ACTIVE_STATUSES = ['nuevo', 'preparando', 'listo'];

/** Corte vacío mientras carga el del servidor. */
export const EMPTY_REPORT = {
  totalSales: 0,
  soldCount: 0,
  itemsSold: 0,
  avgTicket: 0,
  byMethod: { efectivo: 0, transferencia: 0, tarjeta: 0 },
  openingCash: 0,
  totalExpenses: 0,
  expectedCash: 0,
  topProducts: [],
  consumed: {},
  cancelledCount: 0,
  cancelledTotal: 0,
  pendingCount: 0,
  pendingTotal: 0,
  activeCount: 0,
  byCashier: [],
};
