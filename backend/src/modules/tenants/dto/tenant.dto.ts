import { PartialType, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, ValidateIf, ValidateNested } from 'class-validator';
import { UserCredentialsDto } from '../../users/dto/create-user.dto';

/** Diseños de marca integrados en el frontend. */
export const LOGO_PRESETS = ['dogos-mikes'] as const;
/** '' (sin logo), un diseño integrado o una imagen PNG/JPG/WebP/SVG en base64. */
export const LOGO_PATTERN = new RegExp(`^(|preset:(${LOGO_PRESETS.join('|')})|data:image/(png|jpeg|webp|svg[+]xml);base64,[A-Za-z0-9+/=]+)$`);
/** ~300 KB de imagen en base64. */
export const LOGO_MAX_LENGTH = 400_000;

export class CreateTenantDto {
  /** Logo que verá la empresa en el punto de venta. Cadena vacía = sin logo. */
  @IsOptional() @IsString() @MaxLength(LOGO_MAX_LENGTH, { message: 'El logo es demasiado pesado (máx. 300 KB)' })
  @Matches(LOGO_PATTERN, { message: 'Logo inválido: sube una imagen PNG, JPG, WebP o SVG' })
  logo?: string;

  @IsString() @IsNotEmpty({ message: 'Escribe el nombre de la empresa' }) @MaxLength(120)
  name: string;

  /** Identificador único en minúsculas y guiones. Si no se manda se genera a partir del nombre. */
  @IsOptional() @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'El identificador solo admite minúsculas, números y guiones' }) @MaxLength(60)
  slug?: string;

  @IsOptional() @IsString() @MaxLength(120)
  contactName?: string;

  @IsOptional() @Matches(/^[\d +()-]{0,20}$/, { message: 'Teléfono inválido' })
  contactPhone?: string;

  @IsOptional() @ValidateIf((o: CreateTenantDto) => !!o.contactEmail) @IsEmail({}, { message: 'Correo de contacto inválido' }) @MaxLength(160)
  contactEmail?: string;

  /** Carga el menú de ejemplo (dogos, hamburguesas, bebidas, combos y recetas). Por defecto: sí. */
  @IsOptional() @IsBoolean()
  withSampleMenu?: boolean;

  /** Primer gerente de la empresa. */
  @ValidateNested() @Type(() => UserCredentialsDto)
  manager: UserCredentialsDto;
}

export class UpdateTenantDto extends PartialType(PickType(CreateTenantDto, ['name', 'contactName', 'contactPhone', 'contactEmail', 'logo'] as const)) {
  /** Una empresa inactiva no puede iniciar sesión ni operar. */
  @IsOptional() @IsBoolean()
  active?: boolean;
}

export class CreateManagerDto extends UserCredentialsDto {}

export class UpdateManagerDto extends PartialType(UserCredentialsDto) {
  @IsOptional() @IsBoolean()
  active?: boolean;
}
