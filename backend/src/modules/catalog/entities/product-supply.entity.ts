import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Supply } from '../../inventory/entities/supply.entity';
import { Product } from './product.entity';

/** Receta: cuántas piezas de cada insumo descuenta un producto. */
@Entity('product_supplies')
export class ProductSupply {
  @PrimaryColumn({ name: 'product_id', type: 'uuid' })
  productId: string;

  @PrimaryColumn({ name: 'supply_id', type: 'uuid' })
  supplyId: string;

  @ManyToOne(() => Product, (p) => p.supplies, { onDelete: 'CASCADE', orphanedRowAction: 'delete' })
  @JoinColumn({ name: 'product_id' })
  product?: Product;

  @ManyToOne(() => Supply)
  @JoinColumn({ name: 'supply_id' })
  supply?: Supply;

  @Column({ type: 'integer' })
  quantity: number;
}
