-- =============================================================================
-- Comanda Systems · POS
-- 02. Esquema multiempresa (tablas, tipos, índices, restricciones y funciones)
--
--   psql -U dogos_app -d dogos_pos -f database/02_schema.sql
-- Es idempotente: se puede volver a ejecutar sin romper datos existentes.
--
-- Multiempresa (multitenant) con esquema compartido: cada tabla de negocio lleva
-- tenant_id y los códigos únicos (productos, insumos, agregados) son únicos POR empresa.
-- Las tablas hijas (renglones, pagos, recetas, opciones) heredan la empresa de su padre.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid() y crypt() para el seed

-- ---------------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('superadmin', 'gerente', 'cajero', 'cocina');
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
-- Empresas (tenants)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          varchar(120) NOT NULL,
  slug          varchar(60)  NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  contact_name  varchar(120) NOT NULL DEFAULT '',
  contact_phone varchar(20)  NOT NULL DEFAULT '',
  contact_email varchar(160) NOT NULL DEFAULT '',
  -- '' sin logo · 'preset:<marca>' diseño integrado · 'data:image/...' imagen subida
  logo          text         NOT NULL DEFAULT '',
  active        boolean      NOT NULL DEFAULT true,
  created_at    timestamptz  NOT NULL DEFAULT now(),
  updated_at    timestamptz  NOT NULL DEFAULT now()
);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS logo text NOT NULL DEFAULT '';

-- ---------------------------------------------------------------------------
-- Usuarios
--   superadmin: administra la plataforma, no pertenece a ninguna empresa.
--   gerente / cajero / cocina: siempre pertenecen a una empresa.
-- El correo es único en toda la plataforma (el login no pide empresa).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid REFERENCES tenants (id) ON DELETE RESTRICT,
  name          varchar(120) NOT NULL,
  email         varchar(160) NOT NULL,
  password_hash varchar(100) NOT NULL,
  role          user_role    NOT NULL DEFAULT 'cajero',
  active        boolean      NOT NULL DEFAULT true,
  password_changed_at timestamptz,                     -- las sesiones iniciadas antes dejan de valer
  created_at    timestamptz  NOT NULL DEFAULT now(),
  updated_at    timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_users_tenant CHECK ((role = 'superadmin') = (tenant_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_email ON users (lower(email));
CREATE INDEX IF NOT EXISTS ix_users_tenant ON users (tenant_id);

-- ---------------------------------------------------------------------------
-- Ajustes del negocio (una fila por empresa)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  tenant_id       uuid PRIMARY KEY REFERENCES tenants (id) ON DELETE CASCADE,
  business_name   varchar(120) NOT NULL DEFAULT '',
  owner_whatsapp  varchar(20)  NOT NULL DEFAULT '',
  bank_name       varchar(60)  NOT NULL DEFAULT '',
  clabe           varchar(30)  NOT NULL DEFAULT '',
  account_holder  varchar(120) NOT NULL DEFAULT '',
  yellow_minutes  smallint     NOT NULL DEFAULT 8  CHECK (yellow_minutes > 0),
  red_minutes     smallint     NOT NULL DEFAULT 15 CHECK (red_minutes > 0),
  timezone            varchar(40)  NOT NULL DEFAULT 'America/Mexico_City',  -- define qué es "un día" en reportes
  tax_id              varchar(13)  NOT NULL DEFAULT '',   -- RFC del negocio (para el reporte contable)
  accountant_name     varchar(120) NOT NULL DEFAULT '',
  accountant_whatsapp varchar(20)  NOT NULL DEFAULT '',
  updated_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_settings_thresholds CHECK (red_minutes > yellow_minutes)
);

-- ---------------------------------------------------------------------------
-- Inventario de insumos críticos (por pieza)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS supplies (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid         NOT NULL REFERENCES tenants (id),
  code       varchar(40)  NOT NULL,
  name       varchar(80)  NOT NULL,
  stock      integer      NOT NULL DEFAULT 0,          -- puede quedar negativo si se vende sin stock
  min_stock  integer      NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  unit       varchar(12)  NOT NULL DEFAULT 'pz',
  created_at timestamptz  NOT NULL DEFAULT now(),
  updated_at timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT supplies_tenant_id_code_key UNIQUE (tenant_id, code)
);

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  tenant_id  uuid        NOT NULL REFERENCES tenants (id),
  id         varchar(30) NOT NULL,                     -- 'dogos', 'hamburguesas', ...
  name       varchar(60) NOT NULL,
  emoji      varchar(16) NOT NULL DEFAULT '',
  sort_order smallint    NOT NULL DEFAULT 0,
  CONSTRAINT categories_pkey PRIMARY KEY (tenant_id, id)
);

CREATE TABLE IF NOT EXISTS products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid          NOT NULL REFERENCES tenants (id),
  code        varchar(60)   NOT NULL,
  category_id varchar(30)   NOT NULL,
  name        varchar(80)   NOT NULL,
  description varchar(200),
  price       numeric(10,2) NOT NULL CHECK (price >= 0),
  emoji       varchar(16)   NOT NULL DEFAULT '',
  kind        product_kind,                            -- NULL = sin modal de preparación
  active      boolean       NOT NULL DEFAULT true,
  sort_order  smallint      NOT NULL DEFAULT 0,
  created_at  timestamptz   NOT NULL DEFAULT now(),
  updated_at  timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT products_tenant_id_code_key UNIQUE (tenant_id, code),
  -- La categoría debe ser de la misma empresa
  CONSTRAINT products_category_fkey FOREIGN KEY (tenant_id, category_id) REFERENCES categories (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS ix_products_category ON products (tenant_id, category_id, sort_order);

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

-- Combos armados: cada espacio ("Dogo", "Papas", "Bebida") se llena con un producto de una categoría.
-- Un producto con espacios es un combo: cobra su propio precio (más los agregados de cada parte)
-- y descuenta los insumos de los productos elegidos.
-- product_ids vacío = cualquier producto activo de la categoría; si no, solo esos.
CREATE TABLE IF NOT EXISTS combo_slots (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid        NOT NULL,
  product_id  uuid        NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  label       varchar(60) NOT NULL,
  category_id varchar(30) NOT NULL,
  product_ids uuid[]      NOT NULL DEFAULT '{}',
  sort_order  smallint    NOT NULL DEFAULT 0,
  CONSTRAINT combo_slots_category_fkey FOREIGN KEY (tenant_id, category_id) REFERENCES categories (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS ix_combo_slots_product ON combo_slots (product_id, sort_order);

-- Ingredientes sin costo ni inventario (cebolla, lechuga, mayonesa, ...). Cada empresa crea los suyos.
CREATE TABLE IF NOT EXISTS ingredients (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid        NOT NULL REFERENCES tenants (id),
  code       varchar(40) NOT NULL,                     -- se guarda en la personalización de las órdenes
  name       varchar(60) NOT NULL,
  sort_order smallint    NOT NULL DEFAULT 0,
  CONSTRAINT ingredients_tenant_id_code_key UNIQUE (tenant_id, code)
);

-- Ingredientes de cada producto. included = true: va por defecto y el cliente puede quitarlo ("SIN ...");
-- false: opcional, el cliente puede pedirlo ("CON ...").
CREATE TABLE IF NOT EXISTS product_ingredients (
  product_id    uuid    NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  ingredient_id uuid    NOT NULL REFERENCES ingredients (id) ON DELETE CASCADE,
  included      boolean NOT NULL DEFAULT true,
  sort_order    smallint NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, ingredient_id)
);

-- Insumos obligatorios de cada categoría (ej. todo dogo lleva pan de dogo y salchicha).
-- Al crear un producto de la categoría, su receta parte de estos insumos.
CREATE TABLE IF NOT EXISTS category_supplies (
  tenant_id   uuid        NOT NULL,
  category_id varchar(30) NOT NULL,
  supply_id   uuid        NOT NULL REFERENCES supplies (id) ON DELETE CASCADE,
  quantity    integer     NOT NULL CHECK (quantity > 0),
  CONSTRAINT category_supplies_pkey PRIMARY KEY (tenant_id, category_id, supply_id),
  CONSTRAINT category_supplies_category_fkey FOREIGN KEY (tenant_id, category_id)
    REFERENCES categories (tenant_id, id) ON DELETE CASCADE
);

-- Agregados con costo (+Tocino, +Queso, ...)
CREATE TABLE IF NOT EXISTS extras (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid          NOT NULL REFERENCES tenants (id),
  code       varchar(40)   NOT NULL,
  name       varchar(60)   NOT NULL,
  price      numeric(10,2) NOT NULL CHECK (price >= 0),
  supply_id  uuid REFERENCES supplies (id) ON DELETE SET NULL,
  supply_qty integer       NOT NULL DEFAULT 0 CHECK (supply_qty >= 0),
  active     boolean       NOT NULL DEFAULT true,
  sort_order smallint      NOT NULL DEFAULT 0,
  CONSTRAINT extras_tenant_id_code_key UNIQUE (tenant_id, code)
);

-- ---------------------------------------------------------------------------
-- Turnos
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shifts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid          NOT NULL REFERENCES tenants (id),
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
-- Solo puede existir un turno abierto a la vez POR EMPRESA
CREATE UNIQUE INDEX IF NOT EXISTS ux_shifts_single_open ON shifts (tenant_id) WHERE status = 'abierto';
CREATE INDEX IF NOT EXISTS ix_shifts_opened_at ON shifts (tenant_id, opened_at DESC);

-- ---------------------------------------------------------------------------
-- Órdenes
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES tenants (id),
  shift_id       uuid NOT NULL REFERENCES shifts (id),
  number         integer       NOT NULL,
  customer       varchar(80)   NOT NULL DEFAULT '',
  mode           order_mode    NOT NULL DEFAULT 'aqui',
  status         order_status  NOT NULL DEFAULT 'nuevo',
  total          numeric(10,2) NOT NULL CHECK (total >= 0),
  paid           boolean       NOT NULL DEFAULT false,
  payment_method payment_method,
  cancel_reason  varchar(200),
  refunded       boolean,                                -- cancelada cobrada: ¿se devolvió el dinero?
  created_by     uuid NOT NULL REFERENCES users (id),
  created_at     timestamptz   NOT NULL DEFAULT now(),
  status_at      timestamptz   NOT NULL DEFAULT now(),
  paid_at        timestamptz,
  delivered_at   timestamptz,
  UNIQUE (shift_id, number),
  CONSTRAINT ck_orders_paid CHECK (paid = (paid_at IS NOT NULL) AND paid = (payment_method IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS ix_orders_shift_status ON orders (shift_id, status);
CREATE INDEX IF NOT EXISTS ix_orders_tenant ON orders (tenant_id, created_at DESC);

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
  received_by  uuid REFERENCES users (id),              -- quién cobró (NULL en pagos anteriores a esta columna)
  created_at   timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_payments_order ON payments (order_id);

-- ---------------------------------------------------------------------------
-- Gastos / salidas de efectivo
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants (id),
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
  tenant_id  uuid NOT NULL REFERENCES tenants (id),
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
-- Columnas agregadas después de crear la tabla (bases existentes).
-- En una base nueva ya vienen en el CREATE TABLE y esto no hace nada.
-- ---------------------------------------------------------------------------
ALTER TABLE settings ADD COLUMN IF NOT EXISTS timezone            varchar(40)  NOT NULL DEFAULT 'America/Mexico_City';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS tax_id              varchar(13)  NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS accountant_name     varchar(120) NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS accountant_whatsapp varchar(20)  NOT NULL DEFAULT '';
ALTER TABLE users    ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS received_by uuid REFERENCES users (id);


-- ---------------------------------------------------------------------------
-- Triggers updated_at
-- ---------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tenants', 'users', 'settings', 'supplies', 'products'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$s', t);
    EXECUTE format('CREATE TRIGGER trg_%1$s_updated_at BEFORE UPDATE ON %1$s
                    FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- seed_tenant: datos base de una empresa nueva.
--   Siempre: ajustes, categorías, insumos críticos y agregados con costo.
--   p_with_menu = true: además el menú de ejemplo (productos, combos y recetas)
--   y existencias de ejemplo en los insumos.
-- Idempotente (ON CONFLICT DO NOTHING). La API la llama al dar de alta una empresa.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION seed_tenant(p_tenant uuid, p_business_name text, p_with_menu boolean)
RETURNS void AS $$
BEGIN
  INSERT INTO settings (tenant_id, business_name) VALUES (p_tenant, p_business_name)
  ON CONFLICT (tenant_id) DO NOTHING;

  INSERT INTO categories (tenant_id, id, name, emoji, sort_order) VALUES
    (p_tenant, 'dogos',        'Dogos',        '🌭', 1),
    (p_tenant, 'hamburguesas', 'Hamburguesas', '🍔', 2),
    (p_tenant, 'papas',        'Papas',        '🍟', 3),
    (p_tenant, 'extras',       'Extras',       '🧀', 4),
    (p_tenant, 'bebidas',      'Bebidas',      '🥤', 5),
    (p_tenant, 'combos',       'Combos',       '🎁', 6)
  ON CONFLICT (tenant_id, id) DO NOTHING;

  INSERT INTO supplies (tenant_id, code, name, stock, min_stock)
  SELECT p_tenant, s.code, s.name, CASE WHEN p_with_menu THEN s.stock ELSE 0 END, s.min_stock
  FROM (VALUES
    ('pan_dogo',        'Pan de dogo',           60, 15),
    ('pan_hamburguesa', 'Pan de hamburguesa',    40, 10),
    ('salchicha',       'Salchichas',            80, 20),
    ('carne',           'Carnes de hamburguesa', 40, 10),
    ('refresco',        'Refrescos',             48, 12),
    ('papas',           'Papas (porción)',       40, 10)
  ) AS s(code, name, stock, min_stock)
  ON CONFLICT (tenant_id, code) DO NOTHING;
  UPDATE supplies SET unit = 'porción' WHERE tenant_id = p_tenant AND code = 'papas' AND unit = 'pz';

  INSERT INTO ingredients (tenant_id, code, name, sort_order)
  SELECT p_tenant, i.code, i.name, i.ord
  FROM (VALUES
    ('cebolla', 'Cebolla', 1), ('tomate', 'Tomate', 2), ('lechuga', 'Lechuga', 3), ('pepinillos', 'Pepinillos', 4),
    ('mayonesa', 'Mayonesa', 5), ('mostaza', 'Mostaza', 6), ('catsup', 'Catsup', 7), ('crema', 'Crema', 8),
    ('queso-liquido', 'Queso líquido', 9), ('picante', 'Picante', 10)
  ) AS i(code, name, ord)
  ON CONFLICT (tenant_id, code) DO NOTHING;

  INSERT INTO category_supplies (tenant_id, category_id, supply_id, quantity)
  SELECT p_tenant, d.category_id, s.id, d.qty
  FROM (VALUES
    ('dogos',        'pan_dogo',        1),
    ('dogos',        'salchicha',       1),
    ('hamburguesas', 'pan_hamburguesa', 1),
    ('hamburguesas', 'carne',           1),
    ('papas',        'papas',           1)
  ) AS d(category_id, supply_code, qty)
  JOIN supplies s ON s.tenant_id = p_tenant AND s.code = d.supply_code
  ON CONFLICT DO NOTHING;

  INSERT INTO extras (tenant_id, code, name, price, supply_id, supply_qty, sort_order)
  SELECT p_tenant, e.code, e.name, e.price, s.id, e.qty, e.ord
  FROM (VALUES
    ('tocino',    'Tocino',    15::numeric, NULL,        0, 1),
    ('queso',     'Queso',     10::numeric, NULL,        0, 2),
    ('carne',     'Carne',     25::numeric, 'carne',     1, 3),
    ('salchicha', 'Salchicha', 15::numeric, 'salchicha', 1, 4)
  ) AS e(code, name, price, supply_code, qty, ord)
  LEFT JOIN supplies s ON s.tenant_id = p_tenant AND s.code = e.supply_code
  ON CONFLICT (tenant_id, code) DO NOTHING;

  IF NOT p_with_menu THEN
    RETURN;
  END IF;

  INSERT INTO products (tenant_id, code, category_id, name, description, price, emoji, kind, sort_order)
  SELECT p_tenant, p.* FROM (VALUES
    -- Dogos
    ('dogo-sencillo',    'dogos', 'Dogo Sencillo', NULL,                           35, '🌭', 'dogo'::product_kind, 1),
    ('dogo-especial',    'dogos', 'Dogo Especial', 'Con tocino y salchicha asada', 50, '🌭', 'dogo', 2),
    ('dogo-doble',       'dogos', 'Dogo Doble',    'Doble salchicha',              55, '🌭', 'dogo', 3),
    ('chili-dogo',       'dogos', 'Chili Dogo',    'Con chili con carne',          55, '🌶️', 'dogo', 4),
    ('dogo-momia',       'dogos', 'Dogo Momia',    'Envuelto en tocino y queso',   60, '🧟', 'dogo', 5),
    -- Hamburguesas
    ('burger-sencilla',  'hamburguesas', 'Hamburguesa Sencilla', 'Carne de res',                    65, '🍔', 'burger', 1),
    ('burger-especial',  'hamburguesas', 'Hamburguesa Especial', 'Jamón, queso amarillo y tocino',  85, '🍔', 'burger', 2),
    ('burger-doble',     'hamburguesas', 'Doble Carne',          'Dos carnes de res',              110, '🍔', 'burger', 3),
    ('burger-hawaiana',  'hamburguesas', 'Hawaiana',             'Con piña asada',                  90, '🍍', 'burger', 4),
    ('burger-pollo',     'hamburguesas', 'Pollo Crujiente',      NULL,                              90, '🍗', 'burger', 5),
    ('burger-arrachera', 'hamburguesas', 'Arrachera',            NULL,                             130, '🥩', 'burger', 6),
    -- Papas
    ('papas-francesa',  'papas',  'Papas a la Francesa',  NULL, 45, '🍟', NULL, 1),
    ('papas-gajo',      'papas',  'Papas Gajo',           NULL, 55, '🥔', NULL, 2),
    -- Complementos / extras
    ('aros-cebolla',    'extras', 'Aros de Cebolla',      NULL, 55, '🧅', NULL, 3),
    ('salchipulpos',    'extras', 'Salchipulpos',         NULL, 50, '🐙', NULL, 4),
    ('extra-tocino',    'extras', 'Extra Tocino',         NULL, 15, '🥓', NULL, 5),
    ('extra-queso',     'extras', 'Extra Queso Amarillo', NULL, 10, '🧀', NULL, 6),
    ('extra-carne',     'extras', 'Extra Carne',          NULL, 25, '🥩', NULL, 7),
    ('chiles-toreados', 'extras', 'Chiles Toreados',      NULL, 20, '🌶️', NULL, 8),
    -- Bebidas
    ('refresco-cocacola',   'bebidas', 'Coca-Cola',     NULL, 25, '🥤', NULL, 1),
    ('refresco-mundet',     'bebidas', 'Mundet',        NULL, 25, '🥤', NULL, 2),
    ('refresco-fresca',     'bebidas', 'Fresca',        NULL, 25, '🥤', NULL, 3),
    ('refresco-sprite',     'bebidas', 'Sprite',        NULL, 25, '🥤', NULL, 4),
    ('agua-horchata-medio', 'bebidas', 'Horchata ½ L',  NULL, 25, '🥛', NULL, 5),
    ('agua-horchata-litro', 'bebidas', 'Horchata 1 L',  NULL, 40, '🥛', NULL, 6),
    ('agua-jamaica-medio',  'bebidas', 'Jamaica ½ L',   NULL, 25, '🌺', NULL, 7),
    ('agua-jamaica-litro',  'bebidas', 'Jamaica 1 L',   NULL, 40, '🌺', NULL, 8),
    ('agua-cebada-medio',   'bebidas', 'Cebada ½ L',    NULL, 25, '🥛', NULL, 9),
    ('agua-cebada-litro',   'bebidas', 'Cebada 1 L',    NULL, 40, '🥛', NULL, 10),
    ('agua-natural',        'bebidas', 'Agua Natural',  NULL, 15, '💧', NULL, 11),
    ('te-helado',           'bebidas', 'Té Helado',     NULL, 30, '🧋', NULL, 12),
    -- Combos (sin receta propia: descuentan los insumos de lo que se elige en cada espacio)
    ('combo-dogo',   'combos', 'Combo Dogo',    'Dogo + Papas + Refresco',         85, '🎁', NULL, 1),
    ('combo-burger', 'combos', 'Combo Burguer', 'Hamburguesa + Papas + Refresco', 120, '🎁', NULL, 2)
  ) AS p(code, category_id, name, description, price, emoji, kind, sort_order)
  ON CONFLICT (tenant_id, code) DO NOTHING;

  -- Espacios de los combos: qué se elige en cada uno (solo los productos indicados de la categoría).
  INSERT INTO combo_slots (tenant_id, product_id, label, category_id, product_ids, sort_order)
  SELECT p_tenant, c.id, s.label, s.category_id,
         COALESCE((SELECT array_agg(x.id ORDER BY x.sort_order) FROM products x
                   WHERE x.tenant_id = p_tenant AND x.code = ANY (s.codes)), '{}'),
         s.ord
  FROM (VALUES
    ('combo-dogo',   'Dogo',        'dogos',        ARRAY['dogo-sencillo'],   1),
    ('combo-dogo',   'Papas',       'papas',        ARRAY['papas-francesa'],  2),
    ('combo-dogo',   'Refresco',    'bebidas',      ARRAY['refresco-cocacola', 'refresco-mundet', 'refresco-fresca', 'refresco-sprite'], 3),
    ('combo-burger', 'Hamburguesa', 'hamburguesas', ARRAY['burger-sencilla'], 1),
    ('combo-burger', 'Papas',       'papas',        ARRAY['papas-francesa'],  2),
    ('combo-burger', 'Refresco',    'bebidas',      ARRAY['refresco-cocacola', 'refresco-mundet', 'refresco-fresca', 'refresco-sprite'], 3)
  ) AS s(combo_code, label, category_id, codes, ord)
  JOIN products c ON c.tenant_id = p_tenant AND c.code = s.combo_code
  WHERE NOT EXISTS (SELECT 1 FROM combo_slots cs WHERE cs.product_id = c.id AND cs.label = s.label)
    -- Combos de bases anteriores (con receta u opciones propias) no se tocan: descontarían doble.
    AND NOT EXISTS (SELECT 1 FROM product_supplies ps WHERE ps.product_id = c.id)
    AND NOT EXISTS (SELECT 1 FROM product_options po WHERE po.product_id = c.id);

  -- Recetas (insumo que descuenta cada producto)
  INSERT INTO product_supplies (product_id, supply_id, quantity)
  SELECT p.id, s.id, r.qty
  FROM (VALUES
    ('dogo-sencillo', 'pan_dogo', 1), ('dogo-sencillo', 'salchicha', 1),
    ('dogo-especial', 'pan_dogo', 1), ('dogo-especial', 'salchicha', 1),
    ('dogo-doble',    'pan_dogo', 1), ('dogo-doble',    'salchicha', 2),
    ('chili-dogo',    'pan_dogo', 1), ('chili-dogo',    'salchicha', 1),
    ('dogo-momia',    'pan_dogo', 1), ('dogo-momia',    'salchicha', 1),
    ('burger-sencilla',  'pan_hamburguesa', 1), ('burger-sencilla', 'carne', 1),
    ('burger-especial',  'pan_hamburguesa', 1), ('burger-especial', 'carne', 1),
    ('burger-doble',     'pan_hamburguesa', 1), ('burger-doble',    'carne', 2),
    ('burger-hawaiana',  'pan_hamburguesa', 1), ('burger-hawaiana', 'carne', 1),
    ('burger-pollo',     'pan_hamburguesa', 1),
    ('burger-arrachera', 'pan_hamburguesa', 1),
    ('papas-francesa', 'papas', 1), ('papas-gajo', 'papas', 1),
    ('salchipulpos', 'salchicha', 2),
    ('extra-carne',  'carne', 1),
    ('refresco-cocacola', 'refresco', 1), ('refresco-mundet', 'refresco', 1),
    ('refresco-fresca',   'refresco', 1), ('refresco-sprite', 'refresco', 1)
  ) AS r(product_code, supply_code, qty)
  JOIN products p ON p.tenant_id = p_tenant AND p.code = r.product_code
  JOIN supplies s ON s.tenant_id = p_tenant AND s.code = r.supply_code
  ON CONFLICT (product_id, supply_id) DO NOTHING;

  -- Dogos y hamburguesas: verdura y aderezos clásicos incluidos; crema, queso líquido y picante opcionales.
  INSERT INTO product_ingredients (product_id, ingredient_id, included, sort_order)
  SELECT p.id, i.id, i.code NOT IN ('crema', 'queso-liquido', 'picante'), i.sort_order
  FROM products p
  JOIN ingredients i ON i.tenant_id = p_tenant
  WHERE p.tenant_id = p_tenant AND p.kind IS NOT NULL
  ON CONFLICT (product_id, ingredient_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql;

COMMIT;
