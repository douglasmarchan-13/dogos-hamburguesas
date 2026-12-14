import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import type { ItemMods, PrepNote } from '../domain/order-pricing';
import { Order } from './order.entity';

/** Renglón de la orden. Guarda copia del nombre y precio para conservar el historial. */
@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order, (o) => o.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({ name: 'product_id', type: 'uuid', nullable: true })
  productId: string | null;

  @Column({ name: 'product_name', length: 80 })
  productName: string;

  @Column({ length: 16, default: '' })
  emoji: string;

  @Column({ name: 'base_price', type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  basePrice: number;

  @Column({ name: 'unit_price', type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  unitPrice: number;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({ type: 'jsonb', default: {} })
  mods: ItemMods;

  @Column({ type: 'jsonb', default: [] })
  notes: PrepNote[];
}
