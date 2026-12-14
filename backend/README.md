# Dogos Mike's · API POS

Backend del punto de venta: pedidos, cocina, cobro, caja chica, insumos y corte de turno.
**NestJS 12 · TypeORM · PostgreSQL 17 · JWT**

## Arrancar en local

```bash
cd backend
npm install
cp .env.example .env        # en Windows: copy .env.example .env
npm run db:up               # PostgreSQL en Docker (puerto 5433), crea tablas y datos iniciales
npm run start:dev           # API en http://localhost:3100/api
```

Documentación interactiva (Swagger): **http://localhost:3100/docs**.
Usa `POST /api/auth/login`, copia el `accessToken` y pégalo en el botón **Authorize**.

| Usuario               | Contraseña  | Rol     |
| --------------------- | ----------- | ------- |
| admin@dogosmikes.com  | Admin123!   | admin   |
| caja@dogosmikes.com   | Caja123!    | cajero  |
| cocina@dogosmikes.com | Cocina123!  | cocina  |

> Cambia estas contraseñas antes de usarlo con datos reales.

## Base de datos

Los scripts están en [`database/`](database) y se ejecutan en orden:

| Script                  | Qué hace                                                        |
| ----------------------- | --------------------------------------------------------------- |
| `01_create_database.sql` | Crea el usuario `dogos_app` y la base `dogos_pos` (como `postgres`) |
| `02_schema.sql`         | Tipos, tablas, índices, restricciones y triggers                 |
| `03_seed.sql`           | Ajustes, usuarios, insumos, menú, recetas y agregados            |

Con Docker (`npm run db:up`) el 02 y el 03 se ejecutan solos la primera vez.
En un PostgreSQL propio:

```bash
psql -U postgres -f database/01_create_database.sql
psql -U dogos_app -d dogos_pos -f database/02_schema.sql
psql -U dogos_app -d dogos_pos -f database/03_seed.sql
```

### Neon (PostgreSQL en la nube)

1. En Neon crea un proyecto y copia la cadena de conexión (**Connect**, con *Connection pooling* apagado).
2. Ejecuta **solo** `02_schema.sql` y luego `03_seed.sql` (el 01 no aplica: Neon ya crea la base y el usuario),
   desde el **SQL Editor** de Neon o con Docker:
   ```bash
   docker run --rm -i postgres:17-alpine psql "<cadena de Neon>" -v ON_ERROR_STOP=1 < database/02_schema.sql
   docker run --rm -i postgres:17-alpine psql "<cadena de Neon>" -v ON_ERROR_STOP=1 < database/03_seed.sql
   ```
3. En `.env` define `DATABASE_URL=<cadena de Neon>` (tiene prioridad sobre las variables `DB_*`).

Los scripts son **idempotentes**: se pueden volver a ejecutar sin romper datos.
El código **nunca** modifica el esquema (`synchronize: false`); cualquier cambio de tablas se hace con un nuevo script SQL.

Para empezar de cero en Docker: `docker compose down -v && npm run db:up`.

### Modelo

```
users            settings (1 fila)
categories ─< products ─< product_options
                 products ─< product_supplies >─ supplies ─< stock_movements
extras >─ supplies
shifts ─< orders ─< order_items
          orders ─< payments            (pago mixto = 2 filas)
          orders ─< order_supply_usage  (insumos a descontar / devolver)
shifts ─< expenses
```

Reglas que garantiza la propia base de datos:
- Solo puede haber **un turno abierto** (índice único parcial).
- Número de orden único por turno.
- Montos y cantidades no negativos, consistencia de `paid` / `paid_at` / `payment_method`.

## Arquitectura

Monolito modular: un módulo por área del negocio, cada uno con `controller → service → entities/dto`.
Las reglas de negocio viven en carpetas `domain/` como **funciones puras** (sin Nest ni base de datos), con pruebas unitarias.

```
src/
├── main.ts                    Arranque: prefijo /api, CORS, validación, Swagger
├── app.module.ts
├── config/                    Validación de variables de entorno y conexión a BD
├── common/                    Guards (JWT + roles), decoradores, filtro de errores, enums
└── modules/
    ├── auth/                  Login y JWT
    ├── users/                 Usuarios y roles (solo admin)
    ├── settings/              Datos del negocio, banco, semáforo de cocina
    ├── catalog/               Menú, productos, recetas, agregados
    │   └── domain/            Ingredientes sin costo (verduras, aderezos)
    ├── inventory/             Insumos, ajustes, conteo físico, bitácora
    ├── shifts/                Abrir / cerrar turno
    ├── orders/                Toma de pedido, cobro, cocina, cancelación
    │   └── domain/            Precios y notas de cocina · política de pagos · flujo de estados
    ├── expenses/              Gastos de caja chica
    ├── reports/               Corte de caja (SQL) y texto para WhatsApp
    │   └── domain/
    └── health/                GET /api/health
```

Decisiones clave:
- **El servidor calcula precios, totales, notas de cocina e insumos.** El cliente solo manda producto, cantidad y personalización.
- **Transacciones** en todo lo que toca dinero o inventario. El turno se bloquea al crear la orden para que dos cajas no repitan número.
- El stock se actualiza de forma atómica (`stock = stock + n`) y cada movimiento queda en `stock_movements`.
- Los insumos se descuentan **al cobrar** y se regresan al **cancelar** una orden cobrada.
- Errores uniformes: `{ statusCode, error, message, path, timestamp }`. Reglas de negocio → **422**, sin turno abierto → **409**.

## Roles

| Acción                                  | admin | cajero | cocina |
| --------------------------------------- | :---: | :----: | :----: |
| Ver menú, órdenes, cocina, insumos       | ✔     | ✔      | ✔      |
| Crear / cobrar / cancelar órdenes        | ✔     | ✔      |        |
| Cambiar estado en cocina                 | ✔     | ✔      | ✔      |
| Turnos, gastos, ajustes de stock, cortes | ✔     | ✔      |        |
| Menú, precios, usuarios, ajustes         | ✔     |        |        |

## Endpoints principales

| Método | Ruta                                   | Descripción                                        |
| ------ | -------------------------------------- | -------------------------------------------------- |
| POST   | `/api/auth/login`                      | Iniciar sesión                                     |
| GET    | `/api/menu`                            | Menú completo para la pantalla de venta            |
| GET    | `/api/shifts/current`                  | Turno abierto                                      |
| POST   | `/api/shifts/open`                     | Abrir turno (fondo inicial + conteo de insumos)    |
| POST   | `/api/orders`                          | Crear orden (con `payment` se cobra en el mismo paso) |
| POST   | `/api/orders/:id/pay`                  | Cobrar orden pendiente                             |
| GET    | `/api/orders/kitchen`                  | Tablero de cocina                                  |
| PATCH  | `/api/orders/:id/status`               | nuevo → preparando → listo → entregado             |
| POST   | `/api/orders/:id/cancel`               | Cancelar                                           |
| POST   | `/api/expenses`                        | Registrar gasto                                    |
| GET    | `/api/supplies`                        | Insumos con alerta de stock bajo                   |
| POST   | `/api/supplies/restock`                | Conteo físico / resurtir                           |
| GET    | `/api/reports/shifts/current`          | Corte en tiempo real (`?countedCash=`)             |
| GET    | `/api/reports/shifts/current/whatsapp` | Texto del corte + liga wa.me                       |
| POST   | `/api/shifts/current/close`            | Cerrar turno                                       |

Ejemplo de orden:

```json
POST /api/orders
{
  "customer": "Juan - camisa roja",
  "mode": "aqui",
  "items": [
    {
      "productId": "<uuid del Combo Dogo>",
      "quantity": 1,
      "mods": {
        "veggies": { "cebolla": false },
        "sauces": { "crema": true },
        "extras": { "tocino": 1 },
        "choices": { "refresco": "Sprite" },
        "note": "bien dorado"
      }
    }
  ],
  "payment": { "method": "efectivo", "received": 200 }
}
```

Pagos: `efectivo` (`received`), `transferencia` (`reference`), `tarjeta` (`terminal`, `reference`),
`mixto` (`cashAmount` + `restMethod`: `transferencia` | `tarjeta`).

## Scripts

| Comando              | Descripción                    |
| -------------------- | ------------------------------ |
| `npm run start:dev`  | Desarrollo con recarga          |
| `npm run build`      | Compilar a `dist/`              |
| `npm run start:prod` | Ejecutar lo compilado           |
| `npm test`           | Pruebas unitarias del dominio   |
| `npm run db:up`      | Levantar PostgreSQL en Docker   |
| `npm run db:down`    | Detener PostgreSQL              |
