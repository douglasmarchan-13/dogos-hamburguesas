import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Insumo obligatorio de una categoría: todo producto de la categoría lo descuenta. */
@Entity('category_supplies')
export class CategorySupply {
  @PrimaryColumn({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @PrimaryColumn({ name: 'category_id', length: 30 })
  categoryId: string;

  @PrimaryColumn({ name: 'supply_id', type: 'uuid' })
  supplyId: string;

  @Column({ type: 'integer' })
  quantity: number;
}
