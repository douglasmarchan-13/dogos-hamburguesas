import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * El esquema se administra con los scripts SQL de /database (synchronize = false),
 * así el código nunca altera la estructura de la base por accidente.
 *
 * Conexión: DATABASE_URL (Neon y otros servicios en la nube) o variables DB_* sueltas (Docker local).
 */
export const databaseConfig = (config: ConfigService): TypeOrmModuleOptions => {
  const url = config.get<string>('DATABASE_URL');
  // Si la URL trae sslmode (como la de Neon) o DB_SSL=true, se exige SSL con certificado válido.
  const ssl = config.get<boolean>('DB_SSL') || /sslmode=(require|verify)/.test(url ?? '');

  const connection = url
    ? { url }
    : {
        host: config.getOrThrow<string>('DB_HOST'),
        port: config.getOrThrow<number>('DB_PORT'),
        username: config.getOrThrow<string>('DB_USER'),
        password: config.getOrThrow<string>('DB_PASSWORD'),
        database: config.getOrThrow<string>('DB_NAME'),
      };

  return {
    type: 'postgres',
    ...connection,
    ssl: ssl ? { rejectUnauthorized: true } : false,
    autoLoadEntities: true,
    synchronize: false,
    // Neon suspende la base cuando no hay uso; estos valores toleran el arranque en frío.
    retryAttempts: 5,
    retryDelay: 3000,
    extra: { max: 10, connectionTimeoutMillis: 15000, idleTimeoutMillis: 30000 },
    logging: config.get('NODE_ENV') === 'development' ? ['error', 'warn'] : ['error'],
  };
};
