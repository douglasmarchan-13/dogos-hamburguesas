import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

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
}
