import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { TENANT_ROLES, UserRole } from '../../../common/enums';

/** Datos de acceso de una persona (gerente, cajero o cocina). */
export class UserCredentialsDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  name: string;

  @IsEmail({}, { message: 'El correo no es válido' }) @MaxLength(160)
  email: string;

  /** Mínimo 8 caracteres. */
  @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' }) @MaxLength(72)
  password: string;
}

export class CreateUserDto extends UserCredentialsDto {
  /** Rol dentro de la empresa. El superadmin no se puede crear desde aquí. */
  @ApiProperty({ enum: TENANT_ROLES })
  @IsIn(TENANT_ROLES, { message: 'Rol inválido' })
  role: UserRole;
}
