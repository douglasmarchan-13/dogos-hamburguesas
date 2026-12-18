import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** Empresa cliente de la plataforma. Todo lo operativo (menú, turnos, ventas...) cuelga de una empresa. */
@Entity('tenants')
export class Tenant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  /** Identificador legible y único. Ej. dogos-mikes */
  @Column({ length: 60 })
  slug: string;

  @Column({ name: 'contact_name', length: 120, default: '' })
  contactName: string;

  @Column({ name: 'contact_phone', length: 20, default: '' })
  contactPhone: string;

  @Column({ name: 'contact_email', length: 160, default: '' })
  contactEmail: string;

  /**
   * Logo que ve la empresa dentro del punto de venta (lo asigna el superadmin):
   * '' sin logo · 'preset:dogos-mikes' diseño integrado · 'data:image/...' imagen subida.
   */
  @Column({ type: 'text', default: '' })
  logo: string;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
