import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { EntityManager, Repository } from 'typeorm';
import { UserRole } from '../../common/enums';
import { DomainError } from '../../common/errors/domain.error';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { tenantId } from '../../common/tenancy/tenant-context';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';

const BCRYPT_ROUNDS = 10;

/**
 * Usuarios de una empresa. Los métodos sin `tenant` explícito trabajan sobre la empresa
 * de la petición (tenantId()); los que lo reciben los usa el superadmin.
 */
@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  /** Usuarios de la empresa actual. */
  findAll(): Promise<User[]> {
    return this.findByTenant(tenantId());
  }

  findByTenant(tenant: string, role?: UserRole): Promise<User[]> {
    return this.users.find({ where: { tenantId: tenant, ...(role ? { role } : {}) }, order: { name: 'ASC' } });
  }

  async findInTenant(tenant: string, id: string): Promise<User> {
    const user = await this.users.findOneBy({ id, tenantId: tenant });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  /** Incluye el hash de contraseña y la empresa (solo para autenticación). */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.tenant', 't')
      .where('lower(u.email) = lower(:email)', { email })
      .getOne();
  }

  /** Alta en la empresa actual. */
  create(dto: CreateUserDto): Promise<User> {
    return this.createInTenant(tenantId(), dto);
  }

  /** Alta en una empresa concreta. Acepta el manager de una transacción en curso. */
  async createInTenant(tenant: string, dto: CreateUserDto, manager: EntityManager = this.users.manager): Promise<User> {
    await this.assertEmailAvailable(dto.email, manager);
    const { id } = await manager.save(
      User,
      manager.create(User, {
        tenantId: tenant,
        name: dto.name.trim(),
        email: dto.email.trim().toLowerCase(),
        role: dto.role,
        passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
      }),
    );
    return manager.findOneByOrFail(User, { id });
  }

  /** Edición dentro de la empresa actual. Nadie puede desactivarse ni quitarse el rol de gerente a sí mismo. */
  update(id: string, dto: UpdateUserDto, actor: AuthenticatedUser): Promise<User> {
    if (id === actor.id && (dto.active === false || (dto.role && dto.role !== actor.role))) {
      throw new DomainError('No puedes desactivarte ni cambiar tu propio rol');
    }
    return this.updateInTenant(tenantId(), id, dto);
  }

  async updateInTenant(tenant: string, id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findInTenant(tenant, id);
    if (dto.email && dto.email.trim().toLowerCase() !== user.email) await this.assertEmailAvailable(dto.email);

    const { password, ...rest } = dto;
    Object.assign(user, rest, rest.email ? { email: rest.email.trim().toLowerCase() } : {}, rest.name ? { name: rest.name.trim() } : {});
    if (password) {
      user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      // Cierra las sesiones abiertas con la contraseña anterior (ver JwtAuthGuard).
      user.passwordChangedAt = new Date();
    }
    await this.users.save(user);
    return this.findInTenant(tenant, id);
  }

  private async assertEmailAvailable(email: string, manager: EntityManager = this.users.manager): Promise<void> {
    const taken = await manager
      .createQueryBuilder(User, 'u')
      .where('lower(u.email) = lower(:email)', { email: email.trim() })
      .getExists();
    if (taken) throw new ConflictException('Ya existe un usuario con ese correo');
  }
}
