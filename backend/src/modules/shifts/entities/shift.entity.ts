import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ShiftStatus } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';

@Entity('shifts')
export class Shift {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ type: 'enum', enum: ShiftStatus, enumName: 'shift_status', default: ShiftStatus.Abierto })
  status: ShiftStatus;

  @Column({ name: 'opening_cash', type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  openingCash: number;

  @Column({ name: 'counted_cash', type: 'numeric', precision: 10, scale: 2, nullable: true, transformer: numericTransformer })
  countedCash: number | null;

  /** Último número de orden asignado en el turno. */
  @Column({ name: 'order_seq', type: 'integer', default: 0 })
  orderSeq: number;

  /** Foto del corte de caja al cerrar. */
  @Column({ type: 'jsonb', nullable: true })
  summary: Record<string, unknown> | null;

  @Column({ name: 'opened_by', type: 'uuid' })
  openedBy: string;

  @Column({ name: 'closed_by', type: 'uuid', nullable: true })
  closedBy: string | null;

  @Column({ name: 'opened_at', type: 'timestamptz', default: () => 'now()' })
  openedAt: Date;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null;
}
