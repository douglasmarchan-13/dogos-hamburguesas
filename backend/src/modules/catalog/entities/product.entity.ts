import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { ProductKind } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { ComboSlot } from './combo-slot.entity';
import { ProductIngredient } from './product-ingredient.entity';
import { ProductOption } from './product-option.entity';
import { ProductSupply } from './product-supply.entity';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ length: 60 })
  code: string;

  @Column({ name: 'category_id', length: 30 })
  categoryId: string;

  @Column({ length: 80 })
  name: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  description: string | null;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  price: number;

  @Column({ length: 16, default: '' })
  emoji: string;

  /** dogo / burger abren el modal de preparación; null = producto simple. */
  @Column({ type: 'enum', enum: ProductKind, enumName: 'product_kind', nullable: true })
  kind: ProductKind | null;

  @Column({ default: true })
  active: boolean;

  @Column({ name: 'sort_order', type: 'smallint', default: 0 })
  sortOrder: number;

  @OneToMany(() => ProductOption, (o) => o.product, { cascade: true })
  options: ProductOption[];

  @OneToMany(() => ProductSupply, (s) => s.product, { cascade: true })
  supplies: ProductSupply[];

  /** Ingredientes sin costo que el cliente puede quitar o pedir. */
  @OneToMany(() => ProductIngredient, (i) => i.product, { cascade: true })
  ingredients: ProductIngredient[];

  /** Si tiene espacios es un combo: al venderlo se elige un producto por espacio. */
  @OneToMany(() => ComboSlot, (s) => s.product, { cascade: true })
  slots: ComboSlot[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
