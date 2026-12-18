import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UserRole } from '../../common/enums';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { CreateManagerDto, CreateTenantDto, UpdateManagerDto, UpdateTenantDto } from './dto/tenant.dto';
import { Tenant } from './entities/tenant.entity';

export interface TenantSummary extends Tenant {
  usersCount: number;
  activeUsersCount: number;
  managersCount: number;
  productsCount: number;
  lastActivityAt: Date | null;
}

/** "Dogos Mike's Centro" -> "dogos-mikes-centro" */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

/** Administración de empresas y sus gerentes (solo superadmin). */
@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant) private readonly tenants: Repository<Tenant>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly users: UsersService,
  ) {}

  /** Empresas con conteos para el tablero del superadmin. */
  async findAll(): Promise<TenantSummary[]> {
    const rows: (Tenant & Omit<TenantSummary, keyof Tenant>)[] = await this.db.query(`
      SELECT t.id, t.name, t.slug, t.contact_name AS "contactName", t.contact_phone AS "contactPhone",
             t.contact_email AS "contactEmail", t.logo, t.active, t.created_at AS "createdAt", t.updated_at AS "updatedAt",
             (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id)::int AS "usersCount",
             (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id AND u.active)::int AS "activeUsersCount",
             (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id AND u.role = 'gerente' AND u.active)::int AS "managersCount",
             (SELECT COUNT(*) FROM products p WHERE p.tenant_id = t.id)::int AS "productsCount",
             (SELECT MAX(o.created_at) FROM orders o WHERE o.tenant_id = t.id) AS "lastActivityAt"
        FROM tenants t
       ORDER BY t.name`);
    return rows;
  }

  async findOne(id: string): Promise<Tenant> {
    const tenant = await this.tenants.findOneBy({ id });
    if (!tenant) throw new NotFoundException('Empresa no encontrada');
    return tenant;
  }

  /**
   * Alta de empresa en una sola transacción: empresa, datos base (ajustes, categorías,
   * insumos, agregados y opcionalmente el menú de ejemplo) y su primer gerente.
   */
  async create(dto: CreateTenantDto): Promise<{ tenant: Tenant; manager: User }> {
    const name = dto.name.trim();
    const slug = dto.slug ?? slugify(name);
    if (!slug) throw new ConflictException('No se pudo generar un identificador: escríbelo manualmente');
    await this.assertSlugAvailable(slug);

    return this.db.transaction(async (manager) => {
      const tenant = await manager.save(
        Tenant,
        manager.create(Tenant, {
          name,
          slug,
          contactName: dto.contactName?.trim() ?? dto.manager.name.trim(),
          contactPhone: dto.contactPhone?.trim() ?? '',
          contactEmail: dto.contactEmail?.trim().toLowerCase() ?? dto.manager.email.trim().toLowerCase(),
          logo: dto.logo ?? '',
        }),
      );
      await manager.query('SELECT seed_tenant($1, $2, $3)', [tenant.id, name, dto.withSampleMenu ?? true]);
      const gerente = await this.users.createInTenant(tenant.id, { ...dto.manager, role: UserRole.Gerente }, manager);
      return { tenant, manager: gerente };
    });
  }

  async update(id: string, dto: UpdateTenantDto): Promise<Tenant> {
    const tenant = await this.findOne(id);
    Object.assign(tenant, {
      ...dto,
      ...(dto.name ? { name: dto.name.trim() } : {}),
      ...(dto.contactEmail ? { contactEmail: dto.contactEmail.trim().toLowerCase() } : {}),
    });
    return this.tenants.save(tenant);
  }

  // ---------------------------------------------------------------------------
  // Gerentes de una empresa
  // ---------------------------------------------------------------------------

  async findManagers(tenantId: string): Promise<User[]> {
    await this.findOne(tenantId);
    return this.users.findByTenant(tenantId, UserRole.Gerente);
  }

  async addManager(tenantId: string, dto: CreateManagerDto): Promise<User> {
    await this.findOne(tenantId);
    return this.users.createInTenant(tenantId, { ...dto, role: UserRole.Gerente });
  }

  /** Edita un gerente (datos, contraseña o activo). Solo actúa sobre gerentes de esa empresa. */
  async updateManager(tenantId: string, userId: string, dto: UpdateManagerDto): Promise<User> {
    const user = await this.users.findInTenant(tenantId, userId);
    if (user.role !== UserRole.Gerente) throw new NotFoundException('Gerente no encontrado');
    return this.users.updateInTenant(tenantId, userId, dto);
  }

  private async assertSlugAvailable(slug: string): Promise<void> {
    if (await this.tenants.existsBy({ slug })) throw new ConflictException(`Ya existe una empresa con el identificador "${slug}"`);
  }
}
