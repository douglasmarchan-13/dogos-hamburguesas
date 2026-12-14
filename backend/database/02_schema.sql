-- =============================================================================
-- Dogos Mike's · POS
-- 02. Esquema (tablas, tipos, índices y restricciones)
--
--   psql -U dogos_app -d dogos_pos -f database/02_schema.sql
-- Es idempotente: se puede volver a ejecutar sin romper datos existentes.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid() y crypt() para el seed

-- ---------------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'cajero', 'cocina');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_kind') THEN
    CREATE TYPE product_kind AS ENUM ('dogo', 'burger');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'shift_status') THEN
    CREATE TYPE shift_status AS ENUM ('abierto', 'cerrado');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE order_status AS ENUM ('nuevo', 'preparando', 'listo', 'entregado', 'cancelado');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_mode') THEN
    CREATE TYPE order_mode AS ENUM ('aqui', 'llevar', 'whatsapp');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
    CREATE TYPE payment_method AS ENUM ('efectivo', 'transferencia', 'tarjeta', 'mixto');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'stock_movement_type') THEN
    CREATE TYPE stock_movement_type AS ENUM ('venta', 'cancelacion', 'ajuste', 'resurtido');
  END IF;
END
$$;

-- Actualiza updated_at automáticamente
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- Usuarios
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          varchar(120) NOT NULL,
  email         varchar(160) NOT NULL,
  password_hash varchar(100) NOT NULL,
  role          user_role    NOT NULL DEFAULT 'cajero',
  active        boolean      NOT NULL DEFAULT true,
  created_at    timestamptz  NOT NULL DEFAULT now(),
  updated_at    timestamptz  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_email ON users (lower(email));

-- ---------------------------------------------------------------------------
-- Ajustes del negocio (una sola fila)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  id              smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name   varchar(120) NOT NULL DEFAULT 'Dogos Mike''s',
  owner_whatsapp  varchar(20)  NOT NULL DEFAULT '',
  bank_name       varchar(60)  NOT NULL DEFAULT '',
  clabe           varchar(30)  NOT NULL DEFAULT '',
  account_holder  varchar(120) NOT NULL DEFAULT '',
  yellow_minutes  smallint     NOT NULL DEFAULT 8  CHECK (yellow_minutes > 0),
  red_minutes     smallint     NOT NULL DEFAULT 15 CHECK (red_minutes > 0),
  updated_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_settings_thresholds CHECK (red_minutes > yellow_minutes)
);

-- ---------------------------------------------------------------------------
-- Inventario de insumos críticos (por pieza)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS supplies (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code       varchar(40)  NOT NULL UNIQUE,
  name       varchar(80)  NOT NULL,
  stock      integer      NOT NULL DEFAULT 0,          -- puede quedar negativo si se vende sin stock
  min_stock  integer      NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  unit       varchar(12)  NOT NULL DEFAULT 'pz',
  created_at timestamptz  NOT NULL DEFAULT now(),
  updated_at timestamptz  NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id         varchar(30) PRIMARY KEY,                  -- 'dogos', 'hamburguesas', ...
  name       varchar(60) NOT NULL,
  emoji      varchar(16) NOT NULL DEFAULT '',
  sort_order smallint    NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        varchar(60)   NOT NULL UNIQUE,
  category_id varchar(30)   NOT NULL REFERENCES categories (id),
  name        varchar(80)   NOT NULL,
  description varchar(200),
  price       numeric(10,2) NOT NULL CHECK (price >= 0),
  emoji       varchar(16)   NOT NULL DEFAULT '',
  kind        product_kind,                            -- NULL = sin modal de preparación
  active      boolean       NOT NULL DEFAULT true,
  sort_order  smallint      NOT NULL DEFAULT 0,
  created_at  timestamptz   NOT NULL DEFAULT now(),
  updated_at  timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_products_category ON products (category_id, sort_order);

-- Elección obligatoria (ej. refresco del combo)
CREATE TABLE IF NOT EXISTS product_options (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid        NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  code       varchar(40) NOT NULL,
  label      varchar(60) NOT NULL,
  choices    text[]      NOT NULL CHECK (cardinality(choices) > 0),
  UNIQUE (product_id, code)
);

-- Receta: piezas de insumo que descuenta cada producto
CREATE TABLE IF NOT EXISTS product_supplies (
  product_id uuid    NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  supply_id  uuid    NOT NULL REFERENCES supplies (id) ON DELETE RESTRICT,
  quantity   integer NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (product_id, supply_id)
);

-- Agregados con costo (+Tocino, +Queso, ...)
CREATE TABLE IF NOT EXISTS extras (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code       varchar(40)   NOT NULL UNIQUE,
  name       varchar(60)   NOT NULL,
  price      numeric(10,2) NOT NULL CHECK (price >= 0),
  supply_id  uuid REFERENCES supplies (id) ON DELETE SET NULL,
  supply_qty integer       NOT NULL DEFAULT 0 CHECK (supply_qty >= 0),
  active     boolean       NOT NULL DEFAULT true,
  sort_order smallint      NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- Turnos
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shifts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status        shift_status  NOT NULL DEFAULT 'abierto',
  opening_cash  numeric(10,2) NOT NULL DEFAULT 0 CHECK (opening_cash >= 0),
  counted_cash  numeric(10,2) CHECK (counted_cash >= 0),
  order_seq     integer       NOT NULL DEFAULT 0,      -- último número de orden del turno
  summary       jsonb,                                 -- foto del corte al cerrar
  opened_by     uuid NOT NULL REFERENCES users (id),
  closed_by     uuid REFERENCES users (id),
  opened_at     timestamptz   NOT NULL DEFAULT now(),
  closed_at     timestamptz,
  CONSTRAINT ck_shift_closed CHECK ((status = 'cerrado') = (closed_at IS NOT NULL))
);
-- Solo puede existir un turno abierto a la vez
CREATE UNIQUE INDEX IF NOT EXISTS ux_shifts_single_open ON shifts ((true)) WHERE status = 'abierto';
CREATE INDEX IF NOT EXISTS ix_shifts_opened_at ON shifts (opened_at DESC);

-- ---------------------------------------------------------------------------
-- Órdenes
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id       uuid NOT NULL REFERENCES shifts (id),
  number         integer       NOT NULL,
  customer       varchar(80)   NOT NULL DEFAULT '',
  mode           order_mode    NOT NULL DEFAULT 'aqui',
  status         order_status  NOT NULL DEFAULT 'nuevo',
  total          numeric(10,2) NOT NULL CHECK (total >= 0),
  paid           boolean       NOT NULL DEFAULT false,
  payment_method payment_method,
  cancel_reason  varchar(200),
  created_by     uuid NOT NULL REFERENCES users (id),
  created_at     timestamptz   NOT NULL DEFAULT now(),
  status_at      timestamptz   NOT NULL DEFAULT now(),
  paid_at        timestamptz,
  delivered_at   timestamptz,
  UNIQUE (shift_id, number),
  CONSTRAINT ck_orders_paid CHECK (paid = (paid_at IS NOT NULL) AND paid = (payment_method IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS ix_orders_shift_status ON orders (shift_id, status);

CREATE TABLE IF NOT EXISTS order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id   uuid REFERENCES products (id) ON DELETE SET NULL,
  product_name varchar(80)   NOT NULL,                 -- copia histórica
  emoji        varchar(16)   NOT NULL DEFAULT '',
  base_price   numeric(10,2) NOT NULL,
  unit_price   numeric(10,2) NOT NULL,                 -- base + extras
  quantity     integer       NOT NULL CHECK (quantity > 0),
  mods         jsonb         NOT NULL DEFAULT '{}',     -- personalización elegida
  notes        jsonb         NOT NULL DEFAULT '[]'      -- notas legibles para cocina
);
CREATE INDEX IF NOT EXISTS ix_order_items_order ON order_items (order_id);

-- Insumos que consumió cada orden (para descontar y regresar exactamente lo mismo)
CREATE TABLE IF NOT EXISTS order_supply_usage (
  order_id  uuid    NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  supply_id uuid    NOT NULL REFERENCES supplies (id),
  quantity  integer NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, supply_id)
);

-- Partes del pago (un pago mixto genera dos filas)
CREATE TABLE IF NOT EXISTS payments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  method       payment_method NOT NULL CHECK (method <> 'mixto'),
  amount       numeric(10,2)  NOT NULL CHECK (amount > 0),
  received     numeric(10,2),                          -- efectivo entregado por el cliente
  change_given numeric(10,2)  NOT NULL DEFAULT 0 CHECK (change_given >= 0),
  terminal     varchar(40),
  reference    varchar(60),
  created_at   timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_payments_order ON payments (order_id);

-- ---------------------------------------------------------------------------
-- Gastos / salidas de efectivo
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id   uuid NOT NULL REFERENCES shifts (id),
  concept    varchar(120)  NOT NULL,
  amount     numeric(10,2) NOT NULL CHECK (amount > 0),
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_expenses_shift ON expenses (shift_id);

-- ---------------------------------------------------------------------------
-- Bitácora de movimientos de inventario
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock_movements (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supply_id  uuid NOT NULL REFERENCES supplies (id),
  type       stock_movement_type NOT NULL,
  quantity   integer NOT NULL CHECK (quantity <> 0),   -- con signo: negativo = salida
  stock_after integer NOT NULL,
  order_id   uuid REFERENCES orders (id) ON DELETE SET NULL,
  shift_id   uuid REFERENCES shifts (id) ON DELETE SET NULL,
  user_id    uuid REFERENCES users (id),
  note       varchar(200),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_stock_movements_supply ON stock_movements (supply_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Triggers updated_at
-- ---------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['users', 'settings', 'supplies', 'products'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$s', t);
    EXECUTE format('CREATE TRIGGER trg_%1$s_updated_at BEFORE UPDATE ON %1$s
                    FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END
$$;

COMMIT;
