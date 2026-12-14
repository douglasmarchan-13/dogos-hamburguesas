/** Enumeraciones compartidas. Deben coincidir con los tipos ENUM de database/02_schema.sql */

export enum UserRole {
  Admin = 'admin',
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
