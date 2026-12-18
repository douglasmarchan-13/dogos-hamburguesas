# Comanda Systems · API POS

Backend del punto de venta: pedidos, cocina, cobro, caja chica, insumos y corte de turno.
**NestJS 12 · TypeORM · PostgreSQL 17 · JWT · Multiempresa**

## Arrancar en local

Requiere **Node 22.12 o más nuevo** (el PDF para el contador usa `pdfmake`, que carga módulos ESM).

```bash
cd backend
npm install
cp .env.example .env        # en Windows: copy .env.example .env
npm run db:up               # PostgreSQL en Docker (puerto 5433), crea tablas y datos iniciales
npm run start:dev           # API en http://localhost:3100/api
```

Documentación interactiva (Swagger): **http://localhost:3100/docs**.
Usa `POST /api/auth/login`, copia el `accessToken` y pégalo en el botón **Authorize**.

| Usuario                   | Contraseña  | Rol        | Empresa      |
| ------------------------- | ----------- | ---------- | ------------ |
| superadmin@dogosmikes.com | Super123!   | superadmin | —            |
| gerente@dogosmikes.com    | Gerente123! | gerente    | Dogos Mike's |
| caja@dogosmikes.com       | Caja123!    | cajero     | Dogos Mike's |
| cocina@dogosmikes.com     | Cocina123!  | cocina     | Dogos Mike's |

> Cambia estas contraseñas antes de usarlo con datos reales.

## Base de datos

Los scripts están en [`database/`](database) y se ejecutan en orden:

| Script                  | Qué hace                                                        |
| ----------------------- | --------------------------------------------------------------- |
| `01_create_database.sql` | Crea el usuario `dogos_app` y la base `dogos_pos` (como `postgres`) |
| `02_schema.sql`         | Tipos, tablas, índices, restricciones, triggers y `seed_tenant()` |
| `03_seed.sql`           | Superadmin y empresa de ejemplo con su menú y usuarios           |
| `04_multitenant.sql`    | Migra una base anterior a multiempresa (ver abajo)               |
| `05_password_changed_at.sql` | Bases existentes: cierra sesiones al cambiar la contraseña     |
| `06_category_supplies.sql` | Bases existentes: insumos obligatorios por categoría (correr antes `02_schema.sql`) |
| `07_ingredients.sql`      | Bases existentes: ingredientes dinámicos por producto (correr antes `02_schema.sql`) |
| `08_payments_received_by.sql` | Bases existentes: guarda quién cobró cada pago y rellena los anteriores |
| `09_combos_papas.sql`     | Bases existentes: combos armados por espacios y categoría "Papas" (correr antes `02_schema.sql`) |
| `10_tenant_logo.sql`      | Bases existentes: logo por empresa (Dogos Mike's conserva su diseño actual) |
| `11_papas_supplies.sql`   | Bases existentes: insumo "Papas (porción)" obligatorio en la categoría Papas |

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

### Migrar una base existente a multiempresa

Si tu base se creó antes de multiempresa (por ejemplo la de Neon), **no** ejecutes el 03. Respalda y corre, en este orden:

```bash
docker run --rm -i postgres:17-alpine psql "<cadena>" -v ON_ERROR_STOP=1 < database/04_multitenant.sql
docker run --rm -i postgres:17-alpine psql "<cadena>" -v ON_ERROR_STOP=1 < database/02_schema.sql
```

El 04 crea la empresa **Dogos Mike's** (`dogos-mikes`) y le asigna todos los datos existentes, renombra el rol
`admin` a `gerente` (`admin@dogosmikes.com` sigue entrando, ahora como gerente) y crea
`superadmin@dogosmikes.com` / `Super123!`. El 02 después agrega la función `seed_tenant` y los índices por empresa.
Las sesiones abiertas antes de migrar se cierran solas: hay que volver a iniciar sesión.

### Agregar los datos de Inicio y Contabilidad a una base existente

La zona horaria del negocio y los datos del contador son columnas nuevas de `settings`
(`timezone`, `tax_id`, `accountant_name`, `accountant_whatsapp`). En una base ya creada basta con
volver a correr el 02 (solo agrega lo que falta):

```bash
docker run --rm -i postgres:17-alpine psql "<cadena>" -v ON_ERROR_STOP=1 < database/02_schema.sql
```

Los scripts son **idempotentes**: se pueden volver a ejecutar sin romper datos.
El código **nunca** modifica el esquema (`synchronize: false`); cualquier cambio de tablas se hace con un nuevo script SQL.

Para empezar de cero en Docker: `docker compose down -v && npm run db:up`.

### Modelo

Multiempresa con **esquema compartido**: cada tabla de negocio lleva `tenant_id`; las tablas hijas
(renglones, pagos, recetas, opciones) heredan la empresa de su padre.

```
tenants ─< users          (superadmin: tenant_id NULL)
tenants ─< settings       (1 fila por empresa)
tenants ─< categories, products, extras, supplies, shifts, orders, expenses, stock_movements
categories ─< products ─< product_options
                 products ─< product_supplies >─ supplies ─< stock_movements
extras >─ supplies
shifts ─< orders ─< order_items
          orders ─< payments            (pago mixto = 2 filas)
          orders ─< order_supply_usage  (insumos a descontar / devolver)
shifts ─< expenses
```

Reglas que garantiza la propia base de datos:
- Solo puede haber **un turno abierto por empresa** (índice único parcial).
- Códigos de producto, insumo y agregado únicos **por empresa**; el producto solo puede usar categorías de su empresa.
- Solo el superadmin existe sin empresa (`ck_users_tenant`). El correo es único en toda la plataforma.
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
├── common/                    Guards (JWT + roles), contexto de empresa, decoradores, filtro de errores, enums
└── modules/
    ├── auth/                  Login y JWT
    ├── tenants/               Empresas y sus gerentes (solo superadmin)
    ├── users/                 Colaboradores de la empresa (solo gerente)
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
    ├── analytics/             Dashboard del gerente y reporte para el contador (JSON y PDF)
    │   └── domain/            Relleno de horas y días, comparaciones, documento PDF
    └── health/                GET /api/health
```

Decisiones clave:
- **Aislamiento por empresa.** El JWT lleva `tenantId`; el `JwtAuthGuard` lo guarda en un contexto por petición
  (`common/tenancy/tenant-context.ts`, AsyncLocalStorage) y cada servicio filtra con `tenantId()`, que responde 403
  si la petición no tiene empresa. Si se desactiva un usuario o su empresa, sus sesiones dejan de funcionar en ≤ 30 s.
- **El servidor calcula precios, totales, notas de cocina e insumos.** El cliente solo manda producto, cantidad y personalización.
- **Transacciones** en todo lo que toca dinero o inventario. El turno se bloquea al crear la orden para que dos cajas no repitan número.
- El stock se actualiza de forma atómica (`stock = stock + n`) y cada movimiento queda en `stock_movements`.
- Los insumos se descuentan **al cobrar** y se regresan al **cancelar** una orden cobrada.
- **Día operativo.** Inicio y Contabilidad agrupan por la fecha en que se **abrió el turno**, en la zona horaria del
  negocio (`settings.timezone`): un turno que cierra después de medianoche cuenta para el día en que abrió.
- Errores uniformes: `{ statusCode, error, message, path, timestamp }`. Reglas de negocio → **422**, sin turno abierto → **409**.

## Roles

| Acción                                   | superadmin | gerente | cajero | cocina |
| ---------------------------------------- | :--------: | :-----: | :----: | :----: |
| Alta de empresas y de sus gerentes        | ✔          |         |        |        |
| Ver menú, órdenes, cocina, insumos        |            | ✔       | ✔      | ✔      |
| Crear / cobrar / cancelar órdenes         |            | ✔       | ✔      |        |
| Cambiar estado en cocina                  |            | ✔       | ✔      | ✔      |
| Turnos, gastos, ajustes de stock, cortes  |            | ✔       | ✔      |        |
| Menú, precios, colaboradores, ajustes     |            | ✔       |        |        |
| Inicio (dashboard) y Contabilidad         |            | ✔       |        |        |

El superadmin no opera ninguna empresa: solo administra la plataforma. El gerente solo ve y administra su empresa.

## Endpoints principales

| Método | Ruta                                   | Descripción                                        |
| ------ | -------------------------------------- | -------------------------------------------------- |
| POST   | `/api/auth/login`                      | Iniciar sesión                                     |
| GET    | `/api/tenants`                         | Empresas con conteos (superadmin)                  |
| POST   | `/api/tenants`                         | Alta de empresa + datos base + primer gerente      |
| PATCH  | `/api/tenants/:id`                     | Editar / activar / desactivar empresa              |
| GET    | `/api/tenants/:id/managers`            | Gerentes de la empresa                             |
| POST   | `/api/tenants/:id/managers`            | Agregar gerente                                    |
| PATCH  | `/api/tenants/:id/managers/:userId`    | Editar gerente, contraseña o activo                |
| GET    | `/api/users`                           | Colaboradores de mi empresa (gerente)              |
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
| GET    | `/api/dashboard?date=AAAA-MM-DD`       | Resumen del día (sin `date` = hoy) (gerente)       |
| GET    | `/api/accounting/report?from=&to=`     | Datos para el contador, máx. 366 días (gerente)    |
| GET    | `/api/accounting/report.pdf?from=&to=` | Mismo reporte en PDF (gerente)                     |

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
