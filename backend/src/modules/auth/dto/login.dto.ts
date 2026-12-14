import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  /** @example admin@dogosmikes.com */
  @IsEmail()
  email: string;

  /** @example Admin123! */
  @IsString() @IsNotEmpty()
  password: string;
}
