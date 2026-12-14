import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  findAll(): Promise<User[]> {
    return this.users.find({ order: { name: 'ASC' } });
  }

  async findById(id: string): Promise<User> {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  /** Incluye el hash de contraseña (solo para autenticación). */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('lower(u.email) = lower(:email)', { email })
      .getOne();
  }

  async create(dto: CreateUserDto): Promise<User> {
    await this.assertEmailAvailable(dto.email);
    const user = this.users.create({
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      role: dto.role,
      passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
    });
    const { id } = await this.users.save(user);
    return this.findById(id);
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);
    if (dto.email && dto.email.toLowerCase() !== user.email) await this.assertEmailAvailable(dto.email);

    const { password, ...rest } = dto;
    Object.assign(user, rest, rest.email ? { email: rest.email.trim().toLowerCase() } : {});
    if (password) user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await this.users.save(user);
    return this.findById(id);
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    if (await this.users.createQueryBuilder('u').where('lower(u.email) = lower(:email)', { email }).getExists()) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }
  }
}
