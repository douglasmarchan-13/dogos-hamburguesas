import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Ingrediente sin costo ni inventario (cebolla, lechuga, mayonesa...). Cada empresa tiene los suyos. */
@Entity('ingredients')
export class Ingredient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  /** Se guarda en la personalización de las órdenes. No cambia al renombrar. */
  @Column({ length: 40 })
  code: string;

  @Column({ length: 60 })
  name: string;

  @Column({ name: 'sort_order', type: 'smallint', default: 0 })
  sortOrder: number;
}
