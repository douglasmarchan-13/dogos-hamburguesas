import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Supply } from '../../inventory/entities/supply.entity';

/** Agregado con costo para dogos y hamburguesas (+Tocino, +Carne...). */
@Entity('extras')
export class Extra {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ length: 40 })
  code: string;

  @Column({ length: 60 })
  name: string;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  price: number;

  @Column({ name: 'supply_id', type: 'uuid', nullable: true })
  supplyId: string | null;

  @ManyToOne(() => Supply, { nullable: true })
  @JoinColumn({ name: 'supply_id' })
  supply?: Supply | null;

  @Column({ name: 'supply_qty', type: 'integer', default: 0 })
  supplyQty: number;

  @Column({ default: true })
  active: boolean;

  @Column({ name: 'sort_order', type: 'smallint', default: 0 })
  sortOrder: number;
}
