/**
 * Fechas de "día operativo" (YYYY-MM-DD) en la zona horaria de la empresa.
 * Una venta pertenece al día en que se ABRIÓ su turno: un turno de 7 pm a 1 am
 * cuenta completo para el día en que empezó, igual que su corte de caja.
 */

/** Zonas horarias de México que se pueden elegir en Ajustes. */
export const SUPPORTED_TIMEZONES = [
  'America/Mexico_City',
  'America/Cancun',
  'America/Mazatlan',
  'America/Hermosillo',
  'America/Tijuana',
] as const;

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha de hoy (YYYY-MM-DD) en la zona horaria dada. */
export function todayIn(timeZone: string, now = new Date()): string {
  // en-CA formatea como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Suma (o resta) días a una fecha YYYY-MM-DD. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** true si es una fecha real (rechaza 2026-02-30). */
export function isValidDate(date: string): boolean {
  if (!ISO_DATE.test(date)) return false;
  return addDays(date, 0) === date;
}

/** Días entre dos fechas, contando ambas. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}
