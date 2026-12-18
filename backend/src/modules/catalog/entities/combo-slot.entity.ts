import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Product } from './product.entity';

/**
 * Espacio de un combo ("Dogo", "Papas", "Bebida"). Al vender el combo se elige un producto por espacio.
 * productIds vacío = cualquier producto activo de la categoría; si no, solo esos (en ese orden).
 */
@Entity('combo_slots')
export class ComboSlot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, (p) => p.slots, { onDelete: 'CASCADE', orphanedRowAction: 'delete' })
  @JoinColumn({ name: 'product_id' })
  product?: Product;

  @Column({ length: 60 })
  label: string;

  @Column({ name: 'category_id', length: 30 })
  categoryId: string;

  @Column({ name: 'product_ids', type: 'uuid', array: true, default: () => "'{}'" })
  productIds: string[];

  @Column({ name: 'sort_order', type: 'smallint', default: 0 })
  sortOrder: number;
}
