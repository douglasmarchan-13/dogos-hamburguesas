/** Enumeraciones compartidas. Deben coincidir con los tipos ENUM de database/02_schema.sql */

export enum UserRole {
  /** Administra la plataforma: da de alta empresas y sus gerentes. No pertenece a ninguna empresa. */
  SuperAdmin = 'superadmin',
  /** Encargado de una empresa: menú, precios, usuarios y ajustes. */
  Gerente = 'gerente',
  Cajero = 'cajero',
  Cocina = 'cocina',
}

export enum ProductKind {
  Dogo = 'dogo',
  Burger = 'burger',
}

export enum ShiftStatus {
  Abierto = 'abierto',
  Cerrado = 'cerrado',
}

export enum OrderStatus {
  Nuevo = 'nuevo',
  Preparando = 'preparando',
  Listo = 'listo',
  Entregado = 'entregado',
  Cancelado = 'cancelado',
}

export enum OrderMode {
  Aqui = 'aqui',
  Llevar = 'llevar',
  WhatsApp = 'whatsapp',
}

export enum PaymentMethod {
  Efectivo = 'efectivo',
  Transferencia = 'transferencia',
  Tarjeta = 'tarjeta',
  Mixto = 'mixto',
}

export enum StockMovementType {
  Venta = 'venta',
  Cancelacion = 'cancelacion',
  Ajuste = 'ajuste',
  Resurtido = 'resurtido',
}

/** Roles que pertenecen a una empresa (todos menos el superadmin). */
export const TENANT_ROLES: readonly UserRole[] = [UserRole.Gerente, UserRole.Cajero, UserRole.Cocina];
