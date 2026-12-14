import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('categories')
export class Category {
  @PrimaryColumn({ length: 30 })
  id: string;

  @Column({ length: 60 })
  name: string;

  @Column({ length: 16 })
  emoji: string;

  @Column({ name: 'sort_order', type: 'smallint' })
  sortOrder: number;
}
