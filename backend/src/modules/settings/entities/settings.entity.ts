import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** Tabla de una sola fila (id = 1) con los datos del negocio. */
@Entity('settings')
export class Settings {
  @PrimaryColumn({ type: 'smallint', default: 1 })
  id: number;

  @Column({ name: 'business_name', length: 120 })
  businessName: string;

  @Column({ name: 'owner_whatsapp', length: 20 })
  ownerWhatsapp: string;

  @Column({ name: 'bank_name', length: 60 })
  bankName: string;

  @Column({ length: 30 })
  clabe: string;

  @Column({ name: 'account_holder', length: 120 })
  accountHolder: string;

  @Column({ name: 'yellow_minutes', type: 'smallint' })
  yellowMinutes: number;

  @Column({ name: 'red_minutes', type: 'smallint' })
  redMinutes: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
