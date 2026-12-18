import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { SUPPORTED_TIMEZONES } from '../../../common/utils/business-day';

export class UpdateSettingsDto {
  @IsOptional() @IsString() @MaxLength(120)
  businessName?: string;

  /** Con lada de país, solo dígitos. Ej. 5215512345678 */
  @IsOptional() @Matches(/^\d{0,20}$/, { message: 'ownerWhatsapp debe contener solo dígitos' })
  ownerWhatsapp?: string;

  @IsOptional() @IsString() @MaxLength(60)
  bankName?: string;

  @IsOptional() @IsString() @MaxLength(30)
  clabe?: string;

  @IsOptional() @IsString() @MaxLength(120)
  accountHolder?: string;

  @IsOptional() @IsInt() @Min(1) @Max(120)
  yellowMinutes?: number;

  @IsOptional() @IsInt() @Min(2) @Max(240)
  redMinutes?: number;

  @IsOptional() @IsIn(SUPPORTED_TIMEZONES, { message: 'Zona horaria no soportada' })
  timezone?: string;

  /** RFC: 12 caracteres (moral) o 13 (física). Vacío para borrarlo. */
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional() @Matches(/^([A-ZÑ&]{3,4}\d{6}[A-Z\d]{3})?$/, { message: 'El RFC no tiene un formato válido' })
  taxId?: string;

  @IsOptional() @IsString() @MaxLength(120)
  accountantName?: string;

  @IsOptional() @Matches(/^\d{0,20}$/, { message: 'El WhatsApp del contador debe contener solo dígitos' })
  accountantWhatsapp?: string;
}
