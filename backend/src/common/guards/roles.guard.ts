import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { UserRole } from '../enums';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';

/**
 * Guard global de roles:
 * - Rutas sin @Roles: cualquier usuario de una empresa (el superadmin NO entra: no tiene empresa).
 * - Rutas con @Roles: los roles listados. El gerente pasa en cualquier ruta de empresa,
 *   pero no en las exclusivas del superadmin.
 * - El superadmin solo entra a rutas que lo listan explícitamente.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const user = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>().user;
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, targets);
    if (user && allowed(user.role, roles)) return true;
    throw new ForbiddenException('No tienes permiso para esta acción');
  }
}

function allowed(role: UserRole, roles: UserRole[] | undefined): boolean {
  if (!roles?.length) return role !== UserRole.SuperAdmin;
  if (roles.includes(role)) return true;
  const tenantRoute = roles.some((r) => r !== UserRole.SuperAdmin);
  return role === UserRole.Gerente && tenantRoute;
}
