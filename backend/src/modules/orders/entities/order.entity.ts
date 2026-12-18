import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { OrderMode, OrderStatus, PaymentMethod } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { OrderItem } from './order-item.entity';
import { OrderSupplyUsage } from './order-supply-usage.entity';
import { Payment } from './payment.entity';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'shift_id', type: 'uuid' })
  shiftId: string;

  /** Número de turno visible para el cliente (#1, #2, ...). */
  @Column({ type: 'integer' })
  number: number;

  @Column({ length: 80, default: '' })
  customer: string;

  @Column({ type: 'enum', enum: OrderMode, enumName: 'order_mode', default: OrderMode.Aqui })
  mode: OrderMode;

  @Column({ type: 'enum', enum: OrderStatus, enumName: 'order_status', default: OrderStatus.Nuevo })
  status: OrderStatus;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  total: number;

  @Column({ default: false })
  paid: boolean;

  @Column({ name: 'payment_method', type: 'enum', enum: PaymentMethod, enumName: 'payment_method', nullable: true })
  paymentMethod: PaymentMethod | null;

  @Column({ name: 'cancel_reason', type: 'varchar', length: 200, nullable: true })
  cancelReason: string | null;

  /** Cancelada estando cobrada: true = se devolvió el dinero, false = se quedó. null = no aplica. */
  @Column({ type: 'boolean', nullable: true })
  refunded: boolean | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy: string;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;

  @Column({ name: 'status_at', type: 'timestamptz', default: () => 'now()' })
  statusAt: Date;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @OneToMany(() => OrderItem, (i) => i.order, { cascade: true })
  items: OrderItem[];

  @OneToMany(() => Payment, (p) => p.order, { cascade: true })
  payments: Payment[];

  @OneToMany(() => OrderSupplyUsage, (u) => u.order, { cascade: true })
  supplyUsage: OrderSupplyUsage[];
}
