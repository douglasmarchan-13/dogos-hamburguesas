-- =============================================================================
-- Comanda Systems · POS
-- Verificación del esquema: SOLO LECTURA, no modifica nada.
--
--   psql "$DATABASE_URL" -f database/check_schema.sql
--   docker run --rm -i postgres:17-alpine psql "<cadena>" < database/check_schema.sql
--
-- Cada fila dice si algo está bien (OK) o qué script hay que correr (FALTA).
-- Las consultas a tablas que podrían no existir se ejecutan con query_to_xml,
-- para que el script no truene si falta la tabla.
-- =============================================================================

WITH checks(orden, revision, ok, detalle, arreglo) AS (
  -- ---------------------------------------------------------------- 04 · multiempresa
  SELECT 1, 'Tabla tenants (multiempresa)',
         to_regclass('public.tenants') IS NOT NULL,
         NULL::text,
         '04_multitenant.sql'
  UNION ALL
  SELECT 2, 'categories con llave (tenant_id, id)',
         EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'categories' AND column_name = 'tenant_id'),
         NULL, '04_multitenant.sql'

  -- ---------------------------------------------------------------- 05 · sesiones
  UNION ALL
  SELECT 3, 'users.password_changed_at  (sin esto TODO el API da 500)',
         EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'password_changed_at'),
         NULL, '05_password_changed_at.sql'

  -- ---------------------------------------------------------------- 06 · insumos por categoría
  UNION ALL
  SELECT 4, 'Tabla category_supplies  (sin esto /menu da 500)',
         to_regclass('public.category_supplies') IS NOT NULL,
         CASE WHEN to_regclass('public.category_supplies') IS NOT NULL THEN
           (xpath('/row/c/text()', query_to_xml('SELECT count(*) AS c FROM category_supplies', false, true, '')))[1]::text
           || ' insumos obligatorios configurados' END,
         '06_category_supplies.sql'

  -- ---------------------------------------------------------------- 07 · ingredientes
  UNION ALL
  SELECT 5, 'Tabla ingredients  (sin esto /menu da 500)',
         to_regclass('public.ingredients') IS NOT NULL,
         NULL, '07_ingredients.sql'
  UNION ALL
  SELECT 6, 'Tabla product_ingredients  (sin esto /menu y /orders dan 500)',
         to_regclass('public.product_ingredients') IS NOT NULL,
         NULL, '07_ingredients.sql'
  UNION ALL
  SELECT 7, 'Cada empresa tiene ingredientes',
         CASE WHEN to_regclass('public.ingredients') IS NULL OR to_regclass('public.tenants') IS NULL THEN false ELSE
           (xpath('/row/c/text()', query_to_xml(
             'SELECT count(*) AS c FROM tenants t WHERE NOT EXISTS (SELECT 1 FROM ingredients i WHERE i.tenant_id = t.id)',
             false, true, '')))[1]::text::int = 0 END,
         CASE WHEN to_regclass('public.ingredients') IS NOT NULL AND to_regclass('public.tenants') IS NOT NULL THEN
           (xpath('/row/c/text()', query_to_xml(
             'SELECT count(*) AS c FROM tenants t WHERE NOT EXISTS (SELECT 1 FROM ingredients i WHERE i.tenant_id = t.id)',
             false, true, '')))[1]::text || ' empresa(s) sin ingredientes' END,
         '07_ingredients.sql'
  UNION ALL
  SELECT 8, 'Dogos/burgers tienen ingredientes asignados',
         CASE WHEN to_regclass('public.product_ingredients') IS NULL THEN false ELSE
           (xpath('/row/c/text()', query_to_xml(
             'SELECT count(*) AS c FROM products p WHERE p.kind IS NOT NULL
                AND NOT EXISTS (SELECT 1 FROM product_ingredients pi WHERE pi.product_id = p.id)',
             false, true, '')))[1]::text::int = 0 END,
         CASE WHEN to_regclass('public.product_ingredients') IS NOT NULL THEN
           (xpath('/row/c/text()', query_to_xml(
             'SELECT count(*) AS c FROM products p WHERE p.kind IS NOT NULL
                AND NOT EXISTS (SELECT 1 FROM product_ingredients pi WHERE pi.product_id = p.id)',
             false, true, '')))[1]::text || ' producto(s) con modal sin ingredientes (no es error si fue a propósito)' END,
         '07_ingredients.sql'

  -- ---------------------------------------------------------------- 02 · seed_tenant actualizado
  UNION ALL
  SELECT 9, 'seed_tenant() crea insumos por categoría e ingredientes (empresas nuevas)',
         COALESCE((SELECT prosrc LIKE '%category_supplies%' AND prosrc LIKE '%product_ingredients%'
                     FROM pg_proc WHERE proname = 'seed_tenant' LIMIT 1), false),
         CASE WHEN NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'seed_tenant') THEN 'la función no existe' END,
         '02_schema.sql (volver a correrlo)'
)
SELECT orden AS "#",
       CASE WHEN ok THEN 'OK' ELSE 'FALTA' END AS estado,
       revision,
       COALESCE(detalle, '') AS detalle,
       CASE WHEN ok THEN '' ELSE arreglo END AS correr
FROM checks
ORDER BY orden;
