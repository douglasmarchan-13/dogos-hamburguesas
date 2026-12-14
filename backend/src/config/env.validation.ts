import { plainToInstance, Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, Min, MinLength, ValidateIf, validateSync } from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

/** Variables de entorno requeridas. Si falta alguna, la app no arranca. */
class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  PORT: number = 3100;

  @IsOptional() @IsString()
  CORS_ORIGINS?: string;

  /**
   * Cadena de conexión completa (Neon, Render, Railway...). Si está definida,
   * tiene prioridad y las variables DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME se ignoran.
   */
  @IsOptional() @Matches(/^postgres(ql)?:\/\//, { message: 'DATABASE_URL debe iniciar con postgresql://' })
  DATABASE_URL?: string;

  @ValidateIf((o: EnvironmentVariables) => !o.DATABASE_URL) @IsString() @IsNotEmpty()
  DB_HOST?: string;

  @Type(() => Number) @IsInt()
  DB_PORT: number = 5432;

  @ValidateIf((o: EnvironmentVariables) => !o.DATABASE_URL) @IsString() @IsNotEmpty()
  DB_USER?: string;

  @ValidateIf((o: EnvironmentVariables) => !o.DATABASE_URL) @IsString()
  DB_PASSWORD?: string;

  @ValidateIf((o: EnvironmentVariables) => !o.DATABASE_URL) @IsString() @IsNotEmpty()
  DB_NAME?: string;

  // Se lee el valor original: la conversión implícita haría que el texto "false" valga true.
  @Transform(({ obj }: { obj: Record<string, unknown> }) => obj.DB_SSL === true || obj.DB_SSL === 'true')
  @IsBoolean()
  DB_SSL: boolean = false;

  @IsString() @MinLength(16, { message: 'JWT_SECRET debe tener al menos 16 caracteres' })
  JWT_SECRET: string;

  @IsString()
  JWT_EXPIRES_IN: string = '12h';
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, { enableImplicitConversion: true });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length) {
    const details = errors.map((e) => Object.values(e.constraints ?? {}).join(', ')).join('\n - ');
    throw new Error(`Configuración inválida:\n - ${details}`);
  }
  return validated;
}
