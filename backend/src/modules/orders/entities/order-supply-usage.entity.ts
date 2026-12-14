import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Order } from './order.entity';

/** Insumos que consume la orden; se descuentan al cobrar y se regresan al cancelar. */
@Entity('order_supply_usage')
export class OrderSupplyUsage {
  @PrimaryColumn({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @PrimaryColumn({ name: 'supply_id', type: 'uuid' })
  supplyId: string;

  @ManyToOne(() => Order, (o) => o.supplyUsage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({ type: 'integer' })
  quantity: number;
}
