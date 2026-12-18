import { IsOptional, Matches } from 'class-validator';

const DATE_MESSAGE = 'La fecha debe tener formato AAAA-MM-DD';

export class DayQueryDto {
  /** Día operativo a consultar. Por defecto, hoy en la zona horaria de la empresa. */
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: DATE_MESSAGE })
  date?: string;
}

export class PeriodQueryDto {
  /** Primer día operativo (inclusive). */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: DATE_MESSAGE })
  from: string;

  /** Último día operativo (inclusive). */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: DATE_MESSAGE })
  to: string;
}
