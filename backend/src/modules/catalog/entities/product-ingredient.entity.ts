import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Ingredient } from './ingredient.entity';
import { Product } from './product.entity';

/**
 * Ingrediente de un producto.
 * included = true: va por defecto y el cliente puede quitarlo ("SIN ...").
 * included = false: opcional, el cliente puede pedirlo ("CON ...").
 */
@Entity('product_ingredients')
export class ProductIngredient {
  @PrimaryColumn({ name: 'product_id', type: 'uuid' })
  productId: string;

  @PrimaryColumn({ name: 'ingredient_id', type: 'uuid' })
  ingredientId: string;

  @ManyToOne(() => Product, (p) => p.ingredients, { onDelete: 'CASCADE', orphanedRowAction: 'delete' })
  @JoinColumn({ name: 'product_id' })
  product?: Product;

  @ManyToOne(() => Ingredient, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ingredient_id' })
  ingredient?: Ingredient;

  @Column({ default: true })
  included: boolean;

  @Column({ name: 'sort_order', type: 'smallint', default: 0 })
  sortOrder: number;
}
