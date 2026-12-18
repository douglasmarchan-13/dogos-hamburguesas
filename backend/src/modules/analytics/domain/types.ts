/** Ventas por método de pago (un pago mixto suma a efectivo y a su otro método). */
export interface ByMethod {
  efectivo: number;
  transferencia: number;
  tarjeta: number;
}

/** Periodo de días operativos, ambos inclusive (YYYY-MM-DD). */
export interface Period {
  from: string;
  to: string;
}

export interface PeriodSummary {
  orders: number;
  total: number;
  items: number;
  averageTicket: number;
  byMethod: ByMethod;
  expenses: number;
  /** Ventas cobradas menos gastos de caja. No es utilidad contable: no incluye costos de insumos. */
  net: number;
  cancelled: { count: number; total: number };
  pending: { count: number; total: number };
}

export interface DailyRow extends ByMethod {
  date: string;
  orders: number;
  total: number;
  expenses: number;
}

export interface HourlyRow {
  /** Inicio de la hora, YYYY-MM-DDTHH (hora local). */
  slot: string;
  /** "19:00" */
  label: string;
  orders: number;
  total: number;
}

export interface ShiftRow {
  id: string;
  date: string;
  status: 'abierto' | 'cerrado';
  openedAt: string;
  closedAt: string | null;
  openedBy: string;
  closedBy: string | null;
  orders: number;
  sales: number;
  openingCash: number;
  cashSales: number;
  expenses: number;
  expectedCash: number;
  countedCash: number | null;
  /** Contado - esperado. Negativo = faltante. null si el turno sigue abierto o no se contó. */
  difference: number | null;
}

export interface ExpenseRow {
  date: string;
  createdAt: string;
  concept: string;
  amount: number;
  createdBy: string;
}

export interface NonCashPaymentRow {
  date: string;
  paidAt: string;
  orderNumber: number;
  method: 'transferencia' | 'tarjeta';
  reference: string | null;
  terminal: string | null;
  amount: number;
}

export interface CancelledRow {
  date: string;
  createdAt: string;
  orderNumber: number;
  total: number;
  wasPaid: boolean;
  reason: string | null;
}

export interface SellerRow {
  name: string;
  orders: number;
  total: number;
}

export interface TopProductRow {
  name: string;
  emoji: string;
  quantity: number;
  total: number;
}
