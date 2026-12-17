import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { StockMovementType } from '../../../common/enums';
import { Supply } from './supply.entity';

/** Bitácora de cada entrada/salida de inventario. */
@Entity('stock_movements')
export class StockMovement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'supply_id', type: 'uuid' })
  supplyId: string;

  @ManyToOne(() => Supply)
  @JoinColumn({ name: 'supply_id' })
  supply?: Supply;

  @Column({ type: 'enum', enum: StockMovementType, enumName: 'stock_movement_type' })
  type: StockMovementType;

  /** Con signo: negativo = salida. */
  @Column({ type: 'integer' })
  quantity: number;

  @Column({ name: 'stock_after', type: 'integer' })
  stockAfter: number;

  @Column({ name: 'order_id', type: 'uuid', nullable: true })
  orderId: string | null;

  @Column({ name: 'shift_id', type: 'uuid', nullable: true })
  shiftId: string | null;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
