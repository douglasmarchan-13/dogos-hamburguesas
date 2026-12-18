import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TenantContext } from './common/tenancy/tenant-context';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  // El logo de una empresa viaja como imagen en base64 (hasta ~400 KB): el límite por defecto es 100 KB.
  app.useBodyParser('json', { limit: '1mb' });

  app.setGlobalPrefix('api');
  // Contexto de empresa por petición (lo llena el JwtAuthGuard con el tenant del token).
  app.use(TenantContext.middleware);
  app.enableShutdownHooks();
  // CORS_ORIGINS="*" permite cualquier origen (útil para probar desde el celular en la red local).
  const origins = (config.get<string>('CORS_ORIGINS') ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors({
    origin: origins.includes('*') ? true : origins,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // elimina propiedades que no están en el DTO
      forbidNonWhitelisted: true, // ...y rechaza la petición si las trae
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const swagger = new DocumentBuilder()
    .setTitle('Comanda Systems · API POS')
    .setDescription('Punto de venta y control operativo: pedidos, cocina, caja, insumos y corte de turno.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger), {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = config.get<number>('PORT') ?? 3100;
  await app.listen(port);
  Logger.log(`API lista en http://localhost:${port}/api  ·  Docs en http://localhost:${port}/docs`, 'Bootstrap');
}

void bootstrap();
