import { round2 } from '../../../common/utils/money';

export interface ShiftReport {
  shift: { id: string; status: string; openedAt: Date; closedAt: Date | null; openingCash: number; countedCash: number | null };
  sales: {
    total: number;
    orders: number;
    items: number;
    averageTicket: number;
    byMethod: { efectivo: number; transferencia: number; tarjeta: number };
  };
  expenses: { total: number; list: { id: string; concept: string; amount: number; createdAt: Date }[] };
  cash: { opening: number; cashSales: number; keptCash: number; expenses: number; expected: number; counted: number | null; difference: number | null };
  topProducts: { name: string; emoji: string; quantity: number; total: number }[];
  supplies: { id: string; code: string; name: string; used: number; stock: number; minStock: number; low: boolean }[];
  /** kept = monto de órdenes canceladas cobradas cuyo dinero NO se devolvió. */
  cancelled: { count: number; total: number; kept: number };
  pendingPayment: { count: number; total: number };
  activeOrders: number;
  /** Lo cobrado por cada usuario. userId null = pagos registrados antes de guardar quién cobró. */
  byCashier: CashierTotals[];
}

export interface CashierTotals {
  userId: string | null;
  name: string;
  orders: number;
  total: number;
  byMethod: { efectivo: number; transferencia: number; tarjeta: number };
}

/**
 * Efectivo esperado en caja = fondo inicial + ventas en efectivo - gastos
 * + efectivo de órdenes canceladas cuyo dinero no se devolvió.
 */
export function expectedCash(opening: number, cashSales: number, expenses: number, keptCash = 0): number {
  return round2(opening + cashSales - expenses + keptCash);
}
