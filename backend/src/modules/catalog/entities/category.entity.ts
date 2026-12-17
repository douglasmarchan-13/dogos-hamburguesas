import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Categoría del menú. La llave es (empresa, id): cada empresa tiene sus propias categorías. */
@Entity('categories')
export class Category {
  @PrimaryColumn({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @PrimaryColumn({ length: 30 })
  id: string;

  @Column({ length: 60 })
  name: string;

  @Column({ length: 16 })
  emoji: string;

  @Column({ name: 'sort_order', type: 'smallint' })
  sortOrder: number;
}
