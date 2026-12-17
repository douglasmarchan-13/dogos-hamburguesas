import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** Insumo crítico contado por pieza (pan, salchicha, carne, refresco...). */
@Entity('supplies')
export class Supply {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ length: 40 })
  code: string;

  @Column({ length: 80 })
  name: string;

  @Column({ type: 'integer' })
  stock: number;

  @Column({ name: 'min_stock', type: 'integer' })
  minStock: number;

  @Column({ length: 12, default: 'pz' })
  unit: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  get isLow(): boolean {
    return this.stock <= this.minStock;
  }
}
