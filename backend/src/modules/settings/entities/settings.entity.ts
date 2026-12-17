import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** Datos del negocio: una fila por empresa. */
@Entity('settings')
export class Settings {
  @PrimaryColumn({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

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
