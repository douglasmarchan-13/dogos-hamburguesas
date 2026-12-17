import { UserRole } from '../enums';

/** Datos del usuario autenticado que viajan en el JWT. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  /** Empresa del usuario. null solo para el superadmin. */
  tenantId: string | null;
}
