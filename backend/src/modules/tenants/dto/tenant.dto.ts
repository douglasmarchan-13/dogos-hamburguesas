import { PartialType, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, ValidateIf, ValidateNested } from 'class-validator';
import { UserCredentialsDto } from '../../users/dto/create-user.dto';

export class CreateTenantDto {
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

export class UpdateTenantDto extends PartialType(PickType(CreateTenantDto, ['name', 'contactName', 'contactPhone', 'contactEmail'] as const)) {
  /** Una empresa inactiva no puede iniciar sesión ni operar. */
  @IsOptional() @IsBoolean()
  active?: boolean;
}

export class CreateManagerDto extends UserCredentialsDto {}

export class UpdateManagerDto extends PartialType(UserCredentialsDto) {
  @IsOptional() @IsBoolean()
  active?: boolean;
}
