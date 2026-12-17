import { ForbiddenException } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

interface TenantStore {
  tenantId: string | null;
}

const storage = new AsyncLocalStorage<TenantStore>();

/**
 * Empresa (tenant) de la petición en curso.
 *
 * Un middleware abre un contexto vacío por petición y el JwtAuthGuard lo llena con el
 * tenant_id del token. Los servicios lo leen con `tenantId()` para filtrar cada consulta:
 * así no hay que pasar la empresa por todos los métodos y ningún servicio puede olvidarla
 * sin que falle (lanza 403 si la ruta no tiene empresa, por ejemplo con un superadmin).
 */
export const TenantContext = {
  middleware(_req: Request, _res: Response, next: NextFunction): void {
    storage.run({ tenantId: null }, next);
  },

  set(tenantId: string | null): void {
    const store = storage.getStore();
    if (store) store.tenantId = tenantId;
  },

  /** tenant_id actual o null. */
  current(): string | null {
    return storage.getStore()?.tenantId ?? null;
  },
};

/** tenant_id de la petición. Lanza 403 si la petición no pertenece a una empresa. */
export function tenantId(): string {
  const id = TenantContext.current();
  if (!id) throw new ForbiddenException('Esta acción solo está disponible para usuarios de una empresa');
  return id;
}
