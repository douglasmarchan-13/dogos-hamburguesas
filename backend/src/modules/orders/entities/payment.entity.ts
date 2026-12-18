import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { PaymentMethod } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Order } from './order.entity';

/** Parte de un pago. Un pago mixto genera dos registros (efectivo + otro). */
@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order, (o) => o.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({ type: 'enum', enum: PaymentMethod, enumName: 'payment_method' })
  method: PaymentMethod;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  amount: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true, transformer: numericTransformer })
  received: number | null;

  @Column({ name: 'change_given', type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  changeGiven: number;

  @Column({ type: 'varchar', length: 40, nullable: true })
  terminal: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  reference: string | null;

  /** Usuario que cobró. NULL en pagos registrados antes de guardar este dato. */
  @Column({ name: 'received_by', type: 'uuid', nullable: true })
  receivedBy: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
