import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../enums';

export const ROLES_KEY = 'roles';

/** Restringe una ruta a ciertos roles. Sin @Roles cualquier usuario autenticado entra. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
