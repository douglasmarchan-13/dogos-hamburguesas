import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OrderStatus, PaymentMethod, ShiftStatus } from '../../common/enums';
import { tenantId } from '../../common/tenancy/tenant-context';
import { round2 } from '../../common/utils/money';
import { SettingsService } from '../settings/settings.service';
import { Shift } from '../shifts/entities/shift.entity';
import { expectedCash, ShiftReport } from './domain/shift-report';

interface CashierRow {
  userId: string | null;
  name: string;
  orders: number;
  total: number;
  efectivo: number;
  transferencia: number;
  tarjeta: number;
}
import { buildWhatsAppSummary } from './domain/whatsapp-summary';

/** Filtro de "venta válida": cobrada y no cancelada. */
const SOLD = `o.shift_id = $1 AND o.paid AND o.status <> '${OrderStatus.Cancelado}'`;

@Injectable()
export class ReportsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly settings: SettingsService,
  ) {}

  /** Id del turno abierto o 409 si no hay. */
  async getOpenShiftId(): Promise<string> {
    const shift = await this.db.getRepository(Shift).findOneBy({ tenantId: tenantId(), status: ShiftStatus.Abierto });
    if (!shift) throw new ConflictException('No hay un turno abierto');
    return shift.id;
  }

  /** Corte de caja del turno calculado directamente en PostgreSQL. */
  async getShiftReport(shiftId: string, countedCash?: number | null): Promise<ShiftReport> {
    // El turno debe ser de la empresa actual; el resto de consultas filtra por este turno.
    const shift = await this.db.getRepository(Shift).findOneBy({ id: shiftId, tenantId: tenantId() });
    if (!shift) throw new NotFoundException('Turno no encontrado');

    const [byMethodRows, salesRow, itemsRow, expenses, topProducts, supplies, cancelledRow, pendingRow, activeRow, cashierRows] = await Promise.all([
      this.db.query(
        `SELECT p.method, SUM(p.amount)::float AS total
           FROM payments p JOIN orders o ON o.id = p.order_id
          WHERE ${SOLD} GROUP BY p.method`,
        [shiftId],
      ),
      this.db.query(`SELECT COUNT(*)::int AS orders, COALESCE(SUM(o.total), 0)::float AS total FROM orders o WHERE ${SOLD}`, [shiftId]),
      this.db.query(
        `SELECT COALESCE(SUM(i.quantity), 0)::int AS items FROM order_items i JOIN orders o ON o.id = i.order_id WHERE ${SOLD}`,
        [shiftId],
      ),
      this.db.query(
        `SELECT id, concept, amount::float AS amount, created_at AS "createdAt"
           FROM expenses WHERE shift_id = $1 ORDER BY created_at`,
        [shiftId],
      ),
      this.db.query(
        `SELECT i.product_name AS name, i.emoji, SUM(i.quantity)::int AS quantity, SUM(i.unit_price * i.quantity)::float AS total
           FROM order_items i JOIN orders o ON o.id = i.order_id
          WHERE ${SOLD}
          GROUP BY i.product_name, i.emoji
          ORDER BY quantity DESC, total DESC
          LIMIT 10`,
        [shiftId],
      ),
      this.db.query(
        `SELECT s.id, s.code, s.name, s.stock, s.min_stock AS "minStock",
                COALESCE((SELECT SUM(u.quantity) FROM order_supply_usage u JOIN orders o ON o.id = u.order_id
                           WHERE u.supply_id = s.id AND ${SOLD}), 0)::int AS used
           FROM supplies s WHERE s.tenant_id = $2 ORDER BY s.name`,
        [shiftId, shift.tenantId],
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS count, COALESCE(SUM(o.total), 0)::float AS total,
                COALESCE(SUM(o.total) FILTER (WHERE o.refunded = false), 0)::float AS kept,
                COALESCE((SELECT SUM(p.amount) FROM payments p JOIN orders k ON k.id = p.order_id
                           WHERE k.shift_id = $1 AND k.status = $2 AND k.refunded = false
                             AND p.method = '${PaymentMethod.Efectivo}'), 0)::float AS "keptCash"
           FROM orders o WHERE o.shift_id = $1 AND o.status = $2`,
        [shiftId, OrderStatus.Cancelado],
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS count, COALESCE(SUM(total), 0)::float AS total
           FROM orders WHERE shift_id = $1 AND NOT paid AND status <> $2`,
        [shiftId, OrderStatus.Cancelado],
      ),
      this.db.query(`SELECT COUNT(*)::int AS count FROM orders WHERE shift_id = $1 AND status IN ($2, $3, $4)`, [
        shiftId, OrderStatus.Nuevo, OrderStatus.Preparando, OrderStatus.Listo,
      ]),
      this.db.query(
        `SELECT p.received_by AS "userId", COALESCE(u.name, 'Sin registro') AS name,
                COUNT(DISTINCT o.id)::int AS orders,
                SUM(p.amount)::float AS total,
                COALESCE(SUM(p.amount) FILTER (WHERE p.method = '${PaymentMethod.Efectivo}'), 0)::float      AS efectivo,
                COALESCE(SUM(p.amount) FILTER (WHERE p.method = '${PaymentMethod.Transferencia}'), 0)::float AS transferencia,
                COALESCE(SUM(p.amount) FILTER (WHERE p.method = '${PaymentMethod.Tarjeta}'), 0)::float       AS tarjeta
           FROM payments p JOIN orders o ON o.id = p.order_id
           LEFT JOIN users u ON u.id = p.received_by
          WHERE ${SOLD}
          GROUP BY p.received_by, u.name
          ORDER BY total DESC`,
        [shiftId],
      ),
    ]);

    const byMethod = { efectivo: 0, transferencia: 0, tarjeta: 0 };
    for (const row of byMethodRows as { method: PaymentMethod; total: number }[]) {
      if (row.method in byMethod) byMethod[row.method as keyof typeof byMethod] = round2(row.total);
    }
    const totalExpenses = round2((expenses as { amount: number }[]).reduce((acc, e) => acc + e.amount, 0));
    const counted = countedCash ?? shift.countedCash;
    const { keptCash, ...cancelled } = cancelledRow[0] as ShiftReport['cancelled'] & { keptCash: number };
    const expected = expectedCash(shift.openingCash, byMethod.efectivo, totalExpenses, keptCash);
    const { orders, total } = salesRow[0];

    return {
      shift: { id: shift.id, status: shift.status, openedAt: shift.openedAt, closedAt: shift.closedAt, openingCash: shift.openingCash, countedCash: shift.countedCash },
      sales: { total: round2(total), orders, items: itemsRow[0].items, averageTicket: orders ? round2(total / orders) : 0, byMethod },
      expenses: { total: totalExpenses, list: expenses },
      cash: {
        opening: shift.openingCash,
        cashSales: byMethod.efectivo,
        keptCash: round2(keptCash),
        expenses: totalExpenses,
        expected,
        counted: counted ?? null,
        difference: counted == null ? null : round2(counted - expected),
      },
      topProducts,
      supplies: (supplies as Omit<ShiftReport['supplies'][number], 'low'>[]).map((s) => ({ ...s, low: s.stock <= s.minStock })),
      cancelled: { ...cancelled, kept: round2(cancelled.kept) },
      pendingPayment: pendingRow[0],
      activeOrders: activeRow[0].count,
      byCashier: (cashierRows as CashierRow[]).map((c) => ({
        userId: c.userId,
        name: c.name,
        orders: c.orders,
        total: round2(c.total),
        byMethod: { efectivo: round2(c.efectivo), transferencia: round2(c.transferencia), tarjeta: round2(c.tarjeta) },
      })),
    };
  }

  async getWhatsAppSummary(shiftId: string, countedCash?: number | null): Promise<{ text: string; whatsappUrl: string | null }> {
    const [report, settings] = await Promise.all([this.getShiftReport(shiftId, countedCash), this.settings.get()]);
    const text = buildWhatsAppSummary(settings.businessName, report);
    const phone = settings.ownerWhatsapp.replace(/\D/g, '');
    return { text, whatsappUrl: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null };
  }
}
