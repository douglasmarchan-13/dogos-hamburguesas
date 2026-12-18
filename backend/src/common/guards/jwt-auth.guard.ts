import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource } from '@nestjs/typeorm';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { UserRole } from '../enums';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';
import { TenantContext } from '../tenancy/tenant-context';

/** Cada cuánto se vuelve a revisar en la BD que el usuario y su empresa sigan activos. */
const STATUS_TTL_MS = 30_000;

interface UserStatus {
  active: boolean;
  /** Segundos Unix del último cambio de contraseña (0 = nunca). */
  passwordChangedAt: number;
  expires: number;
}

/**
 * Guard global: exige un Bearer token válido salvo en rutas marcadas con @Public().
 * Deja la empresa del token en el TenantContext para que los servicios filtren por ella.
 * Si el usuario o su empresa se desactivan, o si le cambian la contraseña,
 * sus sesiones abiertas dejan de funcionar en <= 30 s.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly statusCache = new Map<string, UserStatus>();

  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Falta el token de acceso');

    let payload: Omit<AuthenticatedUser, 'id'> & { sub: string; iat: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Token inválido o expirado');
    }
    // Tokens anteriores a multiempresa no traen empresa: se pide volver a iniciar sesión.
    if (!Object.values(UserRole).includes(payload.role) || (payload.role !== UserRole.SuperAdmin && !payload.tenantId)) {
      throw new UnauthorizedException('Tu sesión expiró, vuelve a iniciar sesión');
    }
    const status = await this.status(payload.sub);
    if (!status.active) throw new UnauthorizedException('Tu usuario o tu empresa están desactivados');
    if (payload.iat < status.passwordChangedAt) {
      throw new UnauthorizedException('Tu contraseña cambió, vuelve a iniciar sesión');
    }

    request.user = { id: payload.sub, email: payload.email, name: payload.name, role: payload.role, tenantId: payload.tenantId ?? null };
    TenantContext.set(request.user.tenantId);
    return true;
  }

  private async status(userId: string): Promise<UserStatus> {
    const cached = this.statusCache.get(userId);
    if (cached && cached.expires > Date.now()) return cached;

    const rows: { active: boolean; changed: number | null }[] = await this.db.query(
      `SELECT u.active AND COALESCE(t.active, true) AS active,
              floor(extract(epoch FROM u.password_changed_at))::int AS changed
         FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
        WHERE u.id = $1`,
      [userId],
    );
    const status: UserStatus = {
      active: rows[0]?.active ?? false,
      passwordChangedAt: rows[0]?.changed ?? 0,
      expires: Date.now() + STATUS_TTL_MS,
    };
    this.statusCache.set(userId, status);
    return status;
  }
}
