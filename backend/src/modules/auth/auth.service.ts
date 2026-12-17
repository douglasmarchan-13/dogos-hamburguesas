import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';

export interface SessionProfile extends AuthenticatedUser {
  /** Nombre de la empresa (null para el superadmin). */
  tenantName: string | null;
}

export interface LoginResult {
  accessToken: string;
  user: SessionProfile;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async login({ email, password }: LoginDto): Promise<LoginResult> {
    const user = await this.users.findByEmailWithPassword(email);
    // Mismo mensaje para correo o contraseña incorrectos: no revela qué correos existen.
    const valid = user?.active && (await bcrypt.compare(password, user.passwordHash));
    if (!user || !valid) throw new UnauthorizedException('Correo o contraseña incorrectos');
    if (user.tenant && !user.tenant.active) throw new UnauthorizedException('Tu empresa está desactivada. Contacta al administrador.');

    const claims: Omit<AuthenticatedUser, 'id'> = { email: user.email, name: user.name, role: user.role, tenantId: user.tenantId };
    const accessToken = await this.jwt.signAsync({ sub: user.id, ...claims });
    return { accessToken, user: { id: user.id, ...claims, tenantName: user.tenant?.name ?? null } };
  }
}
