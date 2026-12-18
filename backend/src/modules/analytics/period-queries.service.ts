import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OrderStatus } from '../../common/enums';
import { round2 } from '../../common/utils/money';
import { expectedCash } from '../reports/domain/shift-report';
import {
  ByMethod, CancelledRow, DailyRow, ExpenseRow, NonCashPaymentRow, Period, PeriodSummary, SellerRow, ShiftRow, TopProductRow,
} from './domain/types';

/** Empresa, zona horaria y periodo de una consulta. */
export interface PeriodScope extends Period {
  tenantId: string;
  timezone: string;
}

/**
 * Consultas de ventas por periodo de días operativos.
 *
 * Un día operativo es la fecha (en la zona horaria de la empresa) en que se ABRIÓ el turno:
 * así las ventas de un turno nocturno que pasa la medianoche quedan juntas, igual que en su corte.
 * Todas las consultas reciben los mismos parámetros: $1 empresa, $2 zona horaria, $3 desde, $4 hasta.
 */
const SHIFTS_IN_PERIOD = `
  SELECT id, (opened_at AT TIME ZONE $2)::date AS day
    FROM shifts
   WHERE tenant_id = $1 AND (opened_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date`;

/** Venta válida: cobrada y no cancelada. */
const SOLD = `o.paid AND o.status <> '${OrderStatus.Cancelado}'`;

/** Fecha local legible por la API: 2026-12-17T21:05:00 (sin zona, ya convertida). */
const localTs = (column: string) => `to_char(${column} AT TIME ZONE $2, 'YYYY-MM-DD"T"HH24:MI:SS')`;

@Injectable()
export class PeriodQueriesService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private run<T>(scope: PeriodScope, sql: string): Promise<T[]> {
    return this.db.query(sql, [scope.tenantId, scope.timezone, scope.from, scope.to]);
  }

  async summary(scope: PeriodScope): Promise<PeriodSummary> {
    const [[row], byMethod] = await Promise.all([
      this.run<{
        orders: number; total: number; items: number; expenses: number;
        cancelled_count: number; cancelled_total: number; pending_count: number; pending_total: number;
      }>(scope, `
        WITH sh AS (${SHIFTS_IN_PERIOD}),
             o AS (SELECT * FROM orders WHERE tenant_id = $1 AND shift_id IN (SELECT id FROM sh))
        SELECT COUNT(*) FILTER (WHERE ${SOLD})::int                                     AS orders,
               COALESCE(SUM(o.total) FILTER (WHERE ${SOLD}), 0)::float                  AS total,
               COUNT(*) FILTER (WHERE o.status = '${OrderStatus.Cancelado}')::int        AS cancelled_count,
               COALESCE(SUM(o.total) FILTER (WHERE o.status = '${OrderStatus.Cancelado}'), 0)::float AS cancelled_total,
               COUNT(*) FILTER (WHERE NOT o.paid AND o.status <> '${OrderStatus.Cancelado}')::int     AS pending_count,
               COALESCE(SUM(o.total) FILTER (WHERE NOT o.paid AND o.status <> '${OrderStatus.Cancelado}'), 0)::float AS pending_total,
               (SELECT COALESCE(SUM(i.quantity), 0) FROM order_items i JOIN o ON o.id = i.order_id WHERE ${SOLD})::int AS items,
               (SELECT COALESCE(SUM(e.amount), 0) FROM expenses e WHERE e.shift_id IN (SELECT id FROM sh))::float     AS expenses
          FROM o`),
      this.byMethod(scope),
    ]);
    const total = round2(row.total);
    return {
      orders: row.orders,
      total,
      items: row.items,
      averageTicket: row.orders ? round2(total / row.orders) : 0,
      byMethod,
      expenses: round2(row.expenses),
      net: round2(total - row.expenses),
      cancelled: { count: row.cancelled_count, total: round2(row.cancelled_total) },
      pending: { count: row.pending_count, total: round2(row.pending_total) },
    };
  }

  async byMethod(scope: PeriodScope): Promise<ByMethod> {
    const rows = await this.run<{ method: keyof ByMethod; total: number }>(scope, `
      WITH sh AS (${SHIFTS_IN_PERIOD})
      SELECT p.method, SUM(p.amount)::float AS total
        FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE o.tenant_id = $1 AND o.shift_id IN (SELECT id FROM sh) AND ${SOLD}
       GROUP BY p.method`);
    const result: ByMethod = { efectivo: 0, transferencia: 0, tarjeta: 0 };
    for (const r of rows) if (r.method in result) result[r.method] = round2(r.total);
    return result;
  }

  /** Una fila por día operativo con actividad. */
  async daily(scope: PeriodScope): Promise<DailyRow[]> {
    const rows = await this.run<DailyRow>(scope, `
      WITH sh AS (${SHIFTS_IN_PERIOD}),
           d AS (SELECT day, array_agg(id) AS ids FROM sh GROUP BY day)
      SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
             (SELECT COUNT(*) FROM orders o WHERE o.shift_id = ANY (d.ids) AND ${SOLD})::int AS orders,
             (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.shift_id = ANY (d.ids) AND ${SOLD})::float AS total,
             (SELECT COALESCE(SUM(p.amount), 0) FROM payments p JOIN orders o ON o.id = p.order_id
               WHERE o.shift_id = ANY (d.ids) AND ${SOLD} AND p.method = 'efectivo')::float AS efectivo,
             (SELECT COALESCE(SUM(p.amount), 0) FROM payments p JOIN orders o ON o.id = p.order_id
               WHERE o.shift_id = ANY (d.ids) AND ${SOLD} AND p.method = 'transferencia')::float AS transferencia,
             (SELECT COALESCE(SUM(p.amount), 0) FROM payments p JOIN orders o ON o.id = p.order_id
               WHERE o.shift_id = ANY (d.ids) AND ${SOLD} AND p.method = 'tarjeta')::float AS tarjeta,
             (SELECT COALESCE(SUM(e.amount), 0) FROM expenses e WHERE e.shift_id = ANY (d.ids))::float AS expenses
        FROM d
       ORDER BY d.day`);
    return rows.map((r) => ({
      ...r, total: round2(r.total), efectivo: round2(r.efectivo), transferencia: round2(r.transferencia),
      tarjeta: round2(r.tarjeta), expenses: round2(r.expenses),
    }));
  }

  /** Ventas por hora (hora local de la venta), solo horas con ventas. */
  hourly(scope: PeriodScope): Promise<{ slot: string; orders: number; total: number }[]> {
    return this.run(scope, `
      WITH sh AS (${SHIFTS_IN_PERIOD})
      SELECT to_char(date_trunc('hour', o.created_at AT TIME ZONE $2), 'YYYY-MM-DD"T"HH24') AS slot,
             COUNT(*)::int AS orders, SUM(o.total)::float AS total
        FROM orders o
       WHERE o.tenant_id = $1 AND o.shift_id IN (SELECT id FROM sh) AND ${SOLD}
       GROUP BY 1 ORDER BY 1`);
  }

  topProducts(scope: PeriodScope, limit = 5): Promise<TopProductRow[]> {
    return this.db.query(`
      WITH sh AS (${SHIFTS_IN_PERIOD})
      SELECT i.product_name AS name, i.emoji, SUM(i.quantity)::int AS quantity, SUM(i.unit_price * i.quantity)::float AS total
        FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE o.tenant_id = $1 AND o.shift_id IN (SELECT id FROM sh) AND ${SOLD}
       GROUP BY i.product_name, i.emoji
       ORDER BY quantity DESC, total DESC
       LIMIT $5`, [scope.tenantId, scope.timezone, scope.from, scope.to, limit]);
  }

  /** Ventas por quien tomó la orden. */
  sellers(scope: PeriodScope): Promise<SellerRow[]> {
    return this.run(scope, `
      WITH sh AS (${SHIFTS_IN_PERIOD})
      SELECT u.name, COUNT(*)::int AS orders, SUM(o.total)::float AS total
        FROM orders o JOIN users u ON u.id = o.created_by
       WHERE o.tenant_id = $1 AND o.shift_id IN (SELECT id FROM sh) AND ${SOLD}
       GROUP BY u.id, u.name
       ORDER BY total DESC`);
  }

  /** Cortes de caja de los turnos del periodo. */
  async shifts(scope: PeriodScope): Promise<ShiftRow[]> {
    const rows = await this.run<Omit<ShiftRow, 'expectedCash' | 'difference'>>(scope, `
      SELECT s.id, s.status,
             to_char((s.opened_at AT TIME ZONE $2)::date, 'YYYY-MM-DD') AS date,
             ${localTs('s.opened_at')} AS "openedAt",
             CASE WHEN s.closed_at IS NULL THEN NULL ELSE ${localTs('s.closed_at')} END AS "closedAt",
             uo.name AS "openedBy", uc.name AS "closedBy",
             s.opening_cash::float AS "openingCash", s.counted_cash::float AS "countedCash",
             (SELECT COUNT(*) FROM orders o WHERE o.shift_id = s.id AND ${SOLD})::int AS orders,
             (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.shift_id = s.id AND ${SOLD})::float AS sales,
             (SELECT COALESCE(SUM(p.amount), 0) FROM payments p JOIN orders o ON o.id = p.order_id
               WHERE o.shift_id = s.id AND ${SOLD} AND p.method = 'efectivo')::float AS "cashSales",
             (SELECT COALESCE(SUM(e.amount), 0) FROM expenses e WHERE e.shift_id = s.id)::float AS expenses
        FROM shifts s
        JOIN users uo ON uo.id = s.opened_by
        LEFT JOIN users uc ON uc.id = s.closed_by
       WHERE s.tenant_id = $1 AND (s.opened_at AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date
       ORDER BY s.opened_at`);
    return rows.map((s) => {
      const expected = expectedCash(s.openingCash, s.cashSales, s.expenses);
      const counted = s.status === 'cerrado' ? s.countedCash : null;
      return { ...s, sales: round2(s.sales), expectedCash: expected, countedCash: counted, difference: counted == null ? null : round2(counted - expected) };
    });
  }

  expenses(scope: PeriodScope): Promise<ExpenseRow[]> {
    return this.run(scope, `
      WITH sh AS (${SHIFTS_IN_PERIOD})
      SELECT to_char(sh.day, 'YYYY-MM-DD') AS date, ${localTs('e.created_at')} AS "createdAt",
             e.concept, e.amount::float AS amount, u.name AS "createdBy"
        FROM expenses e JOIN sh ON sh.id = e.shift_id JOIN users u ON u.id = e.created_by
       ORDER BY e.created_at`);
  }

  /** Pagos con transferencia y tarjeta, con su referencia, para conciliar contra el banco. */
  nonCashPayments(scope: PeriodScope): Promise<NonCashPaymentRow[]> {
    return this.run(scope, `
      WITH sh AS (${SHIFTS_IN_PERIOD})
      SELECT to_char(sh.day, 'YYYY-MM-DD') AS date, ${localTs('p.created_at')} AS "paidAt",
             o.number AS "orderNumber", p.method, p.reference, p.terminal, p.amount::float AS amount
        FROM payments p JOIN orders o ON o.id = p.order_id JOIN sh ON sh.id = o.shift_id
       WHERE ${SOLD} AND p.method IN ('transferencia', 'tarjeta')
       ORDER BY p.created_at`);
  }

  cancelledOrders(scope: PeriodScope): Promise<CancelledRow[]> {
    return this.run(scope, `
      WITH sh AS (${SHIFTS_IN_PERIOD})
      SELECT to_char(sh.day, 'YYYY-MM-DD') AS date, ${localTs('o.created_at')} AS "createdAt",
             o.number AS "orderNumber", o.total::float AS total, (o.paid_at IS NOT NULL) AS "wasPaid", o.cancel_reason AS reason
        FROM orders o JOIN sh ON sh.id = o.shift_id
       WHERE o.status = '${OrderStatus.Cancelado}'
       ORDER BY o.created_at`);
  }

  /** Insumos en o por debajo de su mínimo (estado actual, no depende del periodo). */
  lowSupplies(tenantId: string): Promise<{ id: string; name: string; stock: number; minStock: number; unit: string }[]> {
    return this.db.query(
      `SELECT id, name, stock, min_stock AS "minStock", unit FROM supplies
        WHERE tenant_id = $1 AND stock <= min_stock ORDER BY stock - min_stock, name`,
      [tenantId],
    );
  }
}
