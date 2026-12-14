/**
 * Error de regla de negocio. No depende de Nest para que la lógica de dominio
 * sea pura y testeable; el filtro global lo traduce a HTTP 422.
 */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly code = 'BUSINESS_RULE_VIOLATION',
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
