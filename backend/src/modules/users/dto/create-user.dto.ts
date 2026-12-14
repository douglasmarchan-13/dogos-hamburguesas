import { IsEmail, IsEnum, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { UserRole } from '../../../common/enums';

export class CreateUserDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  name: string;

  @IsEmail() @MaxLength(160)
  email: string;

  /** Mínimo 8 caracteres. */
  @IsString() @MinLength(8) @MaxLength(72)
  password: string;

  @IsEnum(UserRole)
  role: UserRole;
}
