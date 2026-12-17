import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { StockMovementType } from '../../common/enums';
import { tenantId } from '../../common/tenancy/tenant-context';
import { RestockDto } from './dto/restock.dto';
import { UpdateSupplyDto } from './dto/update-supply.dto';
import { StockMovement } from './entities/stock-movement.entity';
import { Supply } from './entities/supply.entity';

export type SupplyView = Omit<Supply, 'isLow'> & {
  low: boolean;
};

export interface MovementContext {
  type: StockMovementType;
  userId: string;
  orderId?: string;
  shiftId?: string;
  note?: string;
}

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Supply) private readonly supplies: Repository<Supply>,
    @InjectRepository(StockMovement) private readonly movements: Repository<StockMovement>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(): Promise<SupplyView[]> {
    const list = await this.supplies.find({ where: { tenantId: tenantId() }, order: { name: 'ASC' } });
    return list.map((s) => ({ ...s, low: s.isLow }));
  }

  async findOne(id: string): Promise<Supply> {
    const supply = await this.supplies.findOneBy({ id, tenantId: tenantId() });
    if (!supply) throw new NotFoundException('Insumo no encontrado');
    return supply;
  }

  async update(id: string, dto: UpdateSupplyDto): Promise<Supply> {
    const supply = await this.findOne(id);
    return this.supplies.save({ ...supply, ...dto });
  }

  /** Suma o resta piezas a un insumo. */
  async adjust(id: string, delta: number, userId: string, note?: string): Promise<Supply> {
    await this.findOne(id);
    await this.dataSource.transaction((manager) =>
      this.applyDeltas(manager, new Map([[id, delta]]), { type: StockMovementType.Ajuste, userId, note }),
    );
    return this.findOne(id);
  }

  /** Captura el conteo físico: el sistema registra la diferencia como resurtido/ajuste. */
  async restock(dto: RestockDto, userId: string): Promise<SupplyView[]> {
    const tenant = tenantId();
    await this.dataSource.transaction(async (manager) => {
      const ids = dto.counts.map((c) => c.supplyId);
      const current = await manager.find(Supply, { where: { id: In(ids), tenantId: tenant }, lock: { mode: 'pessimistic_write' } });
      if (current.length !== new Set(ids).size) throw new NotFoundException('Uno o más insumos no existen');

      const stockById = new Map(current.map((s) => [s.id, s.stock]));
      for (const { supplyId, stock } of dto.counts) {
        const delta = stock - stockById.get(supplyId)!;
        if (delta === 0) continue;
        const type = delta > 0 ? StockMovementType.Resurtido : StockMovementType.Ajuste;
        await this.applyDeltas(manager, new Map([[supplyId, delta]]), { type, userId, note: 'Conteo físico' });
      }
    });
    return this.findAll();
  }

  findMovements(supplyId: string, limit = 50): Promise<StockMovement[]> {
    return this.movements.find({
      where: { supplyId, tenantId: tenantId() },
      order: { createdAt: 'DESC' },
      take: Math.min(limit, 200),
    });
  }

  /**
   * Aplica cambios de stock dentro de una transacción existente y deja bitácora.
   * deltas: supplyId -> piezas con signo (negativo = salida).
   * Usado por ventas (descuento) y cancelaciones (devolución).
   * Solo toca insumos de la empresa actual.
   */
  async applyDeltas(manager: EntityManager, deltas: Map<string, number>, ctx: MovementContext): Promise<void> {
    const tenant = tenantId();
    for (const [supplyId, delta] of deltas) {
      if (delta === 0) continue;
      // Actualización atómica en la BD (stock = stock + delta): no se pierden ventas simultáneas.
      const result = await manager
        .createQueryBuilder()
        .update(Supply)
        .set({ stock: () => 'stock + :delta' })
        .setParameter('delta', delta)
        .where('id = :supplyId AND tenant_id = :tenant', { supplyId, tenant })
        .returning('stock')
        .execute();
      const updated = (result.raw as { stock: number }[])[0];
      if (!updated) throw new NotFoundException(`Insumo ${supplyId} no encontrado`);
      await manager.insert(StockMovement, {
        tenantId: tenant,
        supplyId,
        type: ctx.type,
        quantity: delta,
        stockAfter: updated.stock,
        orderId: ctx.orderId ?? null,
        shiftId: ctx.shiftId ?? null,
        userId: ctx.userId,
        note: ctx.note ?? null,
      });
    }
  }
}
