import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain.error';
import { OrderMode, OrderStatus, StockMovementType } from '../../common/enums';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { tenantId } from '../../common/tenancy/tenant-context';
import { Extra } from '../catalog/entities/extra.entity';
import { Product } from '../catalog/entities/product.entity';
import { InventoryService } from '../inventory/inventory.service';
import { Shift } from '../shifts/entities/shift.entity';
import { ShiftsService } from '../shifts/shifts.service';
import { assertCancellable, assertStatusTransition } from './domain/order-status';
import { mergeLines, orderTotal, priceLine, PricingExtra, PricingProduct, totalUsage } from './domain/order-pricing';
import { PaymentInput, resolvePayment } from './domain/payment-policy';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderSupplyUsage } from './entities/order-supply-usage.entity';
import { Order } from './entities/order.entity';
import { Payment } from './entities/payment.entity';

export const ACTIVE_STATUSES = [OrderStatus.Nuevo, OrderStatus.Preparando, OrderStatus.Listo];

export type OrderWithChange = Order & { change: number };

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly dataSource: DataSource,
    private readonly shifts: ShiftsService,
    private readonly inventory: InventoryService,
  ) {}

  // ---------------------------------------------------------------------------
  // Consultas
  // ---------------------------------------------------------------------------

  async findOne(id: string): Promise<Order> {
    const order = await this.orders.findOne({
      where: { id, tenantId: tenantId() },
      relations: { items: true, payments: true },
      order: { items: { productName: 'ASC' }, payments: { createdAt: 'ASC' } },
    });
    if (!order) throw new NotFoundException('Orden no encontrada');
    return order;
  }

  /** Órdenes del turno abierto, opcionalmente filtradas por estado. */
  async findCurrentShift(statuses?: OrderStatus[]): Promise<Order[]> {
    const shift = await this.shifts.findOpen();
    if (!shift) return [];
    return this.orders.find({
      where: { tenantId: shift.tenantId, shiftId: shift.id, ...(statuses?.length ? { status: In(statuses) } : {}) },
      relations: { items: true, payments: true },
      order: { createdAt: 'ASC' },
    });
  }

  /** Tablero de cocina: órdenes activas, la más antigua primero. */
  findKitchen(): Promise<Order[]> {
    return this.findCurrentShift(ACTIVE_STATUSES);
  }

  // ---------------------------------------------------------------------------
  // Comandos
  // ---------------------------------------------------------------------------

  /** Crea la orden (y la cobra si viene el pago). Precios y totales los calcula el servidor. */
  async create(dto: CreateOrderDto, user: AuthenticatedUser): Promise<OrderWithChange> {
    const { orderId, change } = await this.dataSource.transaction(async (manager) => {
      const shift = await this.shifts.lockOpen(manager);
      const lines = await this.priceItems(manager, dto.items);
      const number = shift.orderSeq + 1;
      await manager.update(Shift, { id: shift.id }, { orderSeq: number });

      const order = await manager.save(
        Order,
        manager.create(Order, {
          tenantId: shift.tenantId,
          shiftId: shift.id,
          number,
          customer: dto.customer?.trim() ?? '',
          mode: dto.mode ?? OrderMode.Aqui,
          total: orderTotal(lines),
          createdBy: user.id,
          items: lines.map((l) => ({
            productId: l.productId, productName: l.productName, emoji: l.emoji,
            basePrice: l.basePrice, unitPrice: l.unitPrice, quantity: l.quantity, mods: l.mods, notes: l.notes,
          })),
          supplyUsage: [...totalUsage(lines)].map(([supplyId, quantity]) => ({ supplyId, quantity })),
        }),
      );

      const paymentChange = dto.payment ? await this.registerPayment(manager, order, dto.payment, user) : 0;
      return { orderId: order.id, change: paymentChange };
    });
    return { ...(await this.findOne(orderId)), change };
  }

  /** Cobra una orden pendiente ("Cobrar después"). */
  async pay(id: string, input: PaymentInput, user: AuthenticatedUser): Promise<OrderWithChange> {
    const change = await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrderOfOpenShift(manager, id);
      if (order.status === OrderStatus.Cancelado) throw new DomainError('No se puede cobrar una orden cancelada');
      if (order.paid) throw new DomainError('La orden ya está cobrada');
      return this.registerPayment(manager, order, input, user);
    });
    return { ...(await this.findOne(id)), change };
  }

  /** Avanza o regresa la orden en el tablero de cocina. */
  async changeStatus(id: string, status: OrderStatus): Promise<Order> {
    await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrderOfOpenShift(manager, id);
      assertStatusTransition(order, status);
      const now = new Date();
      await manager.update(Order, { id }, { status, statusAt: now, ...(status === OrderStatus.Entregado ? { deliveredAt: now } : {}) });
    });
    return this.findOne(id);
  }

  /**
   * Cancela la orden. Si estaba cobrada, regresa los insumos al inventario y registra
   * si se devolvió el dinero (si no, el efectivo cobrado sigue contando en caja).
   */
  async cancel(id: string, reason: string | undefined, refunded: boolean | undefined, user: AuthenticatedUser): Promise<Order> {
    await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrderOfOpenShift(manager, id);
      assertCancellable(order);
      if (order.paid && refunded === undefined) throw new DomainError('La orden está cobrada: indica si se devolvió el dinero');
      if (order.paid) {
        const usage = await this.usageOf(manager, id);
        await this.inventory.applyDeltas(manager, usage, {
          type: StockMovementType.Cancelacion, userId: user.id, orderId: id, shiftId: order.shiftId, note: reason,
        });
      }
      await manager.update(Order, { id }, { status: OrderStatus.Cancelado, statusAt: new Date(), cancelReason: reason?.trim() || null, refunded: order.paid ? refunded : null });
    });
    return this.findOne(id);
  }

  // ---------------------------------------------------------------------------
  // Internos
  // ---------------------------------------------------------------------------

  private async priceItems(manager: EntityManager, items: CreateOrderDto['items']) {
    const tenant = tenantId();
    // También los productos elegidos dentro de los combos.
    const ids = [...new Set(items.flatMap((i) => [i.productId, ...(i.mods?.components ?? []).map((c) => c.productId)]))];
    const [products, extras] = await Promise.all([
      manager.find(Product, {
        where: { id: In(ids), tenantId: tenant },
        relations: { options: true, supplies: true, ingredients: { ingredient: true }, slots: true },
      }),
      manager.find(Extra, { where: { tenantId: tenant, active: true } }),
    ]);
    const productById = new Map(products.map((p) => [p.id, toPricingProduct(p)]));
    const extraByCode = new Map<string, PricingExtra>(extras.map((e) => [e.code, e]));

    return mergeLines(
      items.map((item) => {
        const product = productById.get(item.productId);
        if (!product) throw new DomainError(`El producto ${item.productId} no existe`);
        return priceLine(product, extraByCode, item.mods, item.quantity, productById);
      }),
    );
  }

  /** Guarda el pago, marca la orden como cobrada y descuenta insumos. Regresa el cambio. */
  private async registerPayment(manager: EntityManager, order: Order, input: PaymentInput, user: AuthenticatedUser): Promise<number> {
    const payment = resolvePayment(order.total, input);
    await manager.insert(Payment, payment.parts.map((part) => ({ ...part, orderId: order.id, receivedBy: user.id })));
    await manager.update(Order, { id: order.id }, { paid: true, paidAt: new Date(), paymentMethod: payment.method });

    const usage = await this.usageOf(manager, order.id);
    const deductions = new Map([...usage].map(([supplyId, qty]) => [supplyId, -qty]));
    await this.inventory.applyDeltas(manager, deductions, {
      type: StockMovementType.Venta, userId: user.id, orderId: order.id, shiftId: order.shiftId,
    });
    return payment.change;
  }

  private async usageOf(manager: EntityManager, orderId: string): Promise<Map<string, number>> {
    const rows = await manager.find(OrderSupplyUsage, { where: { orderId } });
    return new Map(rows.map((r) => [r.supplyId, r.quantity]));
  }

  /** Bloquea la orden y verifica que pertenezca al turno abierto. */
  private async lockOrderOfOpenShift(manager: EntityManager, id: string): Promise<Order> {
    const order = await manager.findOne(Order, { where: { id, tenantId: tenantId() }, lock: { mode: 'pessimistic_write' } });
    if (!order) throw new NotFoundException('Orden no encontrada');
    const shift = await this.shifts.findOpen();
    if (order.shiftId !== shift?.id) throw new DomainError('La orden pertenece a un turno cerrado');
    return order;
  }
}

function toPricingProduct(p: Product): PricingProduct {
  return {
    id: p.id, name: p.name, emoji: p.emoji, price: p.price, kind: p.kind, active: p.active, categoryId: p.categoryId,
    slots: [...(p.slots ?? [])]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => ({ label: s.label, categoryId: s.categoryId, productIds: s.productIds ?? [] })),
    options: p.options.map((o) => ({ code: o.code, label: o.label, choices: o.choices })),
    supplies: p.supplies.map((s) => ({ supplyId: s.supplyId, quantity: s.quantity })),
    ingredients: [...p.ingredients]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((i) => ({ code: i.ingredient!.code, name: i.ingredient!.name, included: i.included })),
  };
}
