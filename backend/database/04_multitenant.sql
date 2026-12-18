-- =============================================================================
-- Comanda Systems · POS
-- 04. Migración a multiempresa (solo para bases creadas ANTES de multiempresa)
--
--   psql "<conexión>" -v ON_ERROR_STOP=1 -f database/04_multitenant.sql
--   psql "<conexión>" -v ON_ERROR_STOP=1 -f database/02_schema.sql   (crea seed_tenant y los índices nuevos)
--
-- Qué hace:
--   1. Rol 'admin' pasa a llamarse 'gerente' y se agrega 'superadmin'.
--   2. Crea la tabla tenants y la empresa "Dogos Mike's" (slug dogos-mikes).
--   3. Agrega tenant_id a todas las tablas de negocio y asigna los datos existentes a esa empresa.
--   4. Cambia los únicos globales (códigos, turno abierto, ajustes) a únicos por empresa.
--   5. Crea el superadministrador superadmin@dogosmikes.com / Super123!  (CÁMBIALA).
-- Idempotente: en una base ya migrada (o creada con el 02 nuevo) no hace nada.
-- =============================================================================

-- 1. Roles. ADD VALUE no puede usarse en la misma transacción que lo agrega, por eso va fuera del BEGIN.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
              WHERE t.typname = 'user_role' AND e.enumlabel = 'admin') THEN
    ALTER TYPE user_role RENAME VALUE 'admin' TO 'gerente';
  END IF;
END
$$;
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'superadmin' BEFORE 'gerente';

BEGIN;

-- 2. Empresas ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          varchar(120) NOT NULL,
  slug          varchar(60)  NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  contact_name  varchar(120) NOT NULL DEFAULT '',
  contact_phone varchar(20)  NOT NULL DEFAULT '',
  contact_email varchar(160) NOT NULL DEFAULT '',
  active        boolean      NOT NULL DEFAULT true,
  created_at    timestamptz  NOT NULL DEFAULT now(),
  updated_at    timestamptz  NOT NULL DEFAULT now()
);

DO $$
DECLARE
  v_tenant uuid;
  v_name   text;
  t        text;
BEGIN
  -- ¿Ya está migrada? (la columna tenant_id de products es la señal)
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = current_schema() AND table_name = 'products' AND column_name = 'tenant_id') THEN
    RAISE NOTICE 'La base ya es multiempresa: no hay nada que migrar.';
    RETURN;
  END IF;

  SELECT business_name INTO v_name FROM settings LIMIT 1;
  INSERT INTO tenants (name, slug) VALUES (COALESCE(NULLIF(v_name, ''), 'Dogos Mike''s'), 'dogos-mikes')
  ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug
  RETURNING id INTO v_tenant;

  -- 3. tenant_id en tablas de negocio ----------------------------------------
  FOREACH t IN ARRAY ARRAY['supplies', 'categories', 'products', 'extras', 'shifts', 'orders', 'expenses', 'stock_movements'] LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN tenant_id uuid REFERENCES tenants (id)', t);
    EXECUTE format('UPDATE %I SET tenant_id = $1', t) USING v_tenant;
    EXECUTE format('ALTER TABLE %I ALTER COLUMN tenant_id SET NOT NULL', t);
  END LOOP;

  -- Usuarios: todos los existentes pertenecen a la empresa
  ALTER TABLE users ADD COLUMN tenant_id uuid REFERENCES tenants (id) ON DELETE RESTRICT;
  UPDATE users SET tenant_id = v_tenant;
  ALTER TABLE users ADD CONSTRAINT ck_users_tenant CHECK ((role = 'superadmin') = (tenant_id IS NULL));

  -- Ajustes: de "una fila con id = 1" a "una fila por empresa"
  ALTER TABLE settings ADD COLUMN tenant_id uuid REFERENCES tenants (id) ON DELETE CASCADE;
  UPDATE settings SET tenant_id = v_tenant;
  ALTER TABLE settings DROP CONSTRAINT settings_pkey;
  ALTER TABLE settings DROP COLUMN id;
  ALTER TABLE settings ALTER COLUMN tenant_id SET NOT NULL;
  ALTER TABLE settings ADD PRIMARY KEY (tenant_id);
  ALTER TABLE settings ALTER COLUMN business_name SET DEFAULT '';

  -- 4. Únicos por empresa ------------------------------------------------------
  ALTER TABLE supplies DROP CONSTRAINT supplies_code_key;
  ALTER TABLE supplies ADD CONSTRAINT supplies_tenant_id_code_key UNIQUE (tenant_id, code);

  ALTER TABLE extras DROP CONSTRAINT extras_code_key;
  ALTER TABLE extras ADD CONSTRAINT extras_tenant_id_code_key UNIQUE (tenant_id, code);

  ALTER TABLE products DROP CONSTRAINT products_code_key;
  ALTER TABLE products ADD CONSTRAINT products_tenant_id_code_key UNIQUE (tenant_id, code);

  -- Categorías: la llave pasa a ser (empresa, id) y el producto apunta a la de su empresa
  ALTER TABLE products DROP CONSTRAINT products_category_id_fkey;
  ALTER TABLE categories DROP CONSTRAINT categories_pkey;
  ALTER TABLE categories ADD CONSTRAINT categories_pkey PRIMARY KEY (tenant_id, id);
  ALTER TABLE products ADD CONSTRAINT products_category_fkey
    FOREIGN KEY (tenant_id, category_id) REFERENCES categories (tenant_id, id);
  DROP INDEX IF EXISTS ix_products_category;

  -- Un turno abierto por empresa (antes: uno en todo el sistema)
  DROP INDEX IF EXISTS ux_shifts_single_open;
  DROP INDEX IF EXISTS ix_shifts_opened_at;

  RAISE NOTICE 'Datos existentes asignados a la empresa %', v_tenant;
END
$$;

-- 5. Superadministrador --------------------------------------------------------
INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES
  (NULL, 'Super administrador', 'superadmin@dogosmikes.com', crypt('Super123!', gen_salt('bf', 10)), 'superadmin')
ON CONFLICT (lower(email)) DO NOTHING;

COMMIT;
