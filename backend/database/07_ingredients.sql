-- =============================================================================
-- Comanda Systems · POS
-- 07. Ingredientes dinámicos por producto (para bases ya existentes)
--
--   psql "$DATABASE_URL" -f database/02_schema.sql      -- crea las tablas y actualiza seed_tenant()
--   psql "$DATABASE_URL" -f database/07_ingredients.sql
-- Idempotente. Aplicar ANTES de desplegar la versión del API que la usa.
--
-- Antes la verdura y los aderezos eran fijos en el código. Este script crea esa misma
-- lista para cada empresa y se la asigna a los productos que tenían modal de preparación,
-- para que el punto de venta siga funcionando igual.
-- =============================================================================

CREATE TABLE IF NOT EXISTS ingredients (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid        NOT NULL REFERENCES tenants (id),
  code       varchar(40) NOT NULL,
  name       varchar(60) NOT NULL,
  sort_order smallint    NOT NULL DEFAULT 0,
  CONSTRAINT ingredients_tenant_id_code_key UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS product_ingredients (
  product_id    uuid    NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  ingredient_id uuid    NOT NULL REFERENCES ingredients (id) ON DELETE CASCADE,
  included      boolean NOT NULL DEFAULT true,
  sort_order    smallint NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, ingredient_id)
);

INSERT INTO ingredients (tenant_id, code, name, sort_order)
SELECT t.id, i.code, i.name, i.ord
FROM tenants t
CROSS JOIN (VALUES
  ('cebolla', 'Cebolla', 1), ('tomate', 'Tomate', 2), ('lechuga', 'Lechuga', 3), ('pepinillos', 'Pepinillos', 4),
  ('mayonesa', 'Mayonesa', 5), ('mostaza', 'Mostaza', 6), ('catsup', 'Catsup', 7), ('crema', 'Crema', 8),
  ('queso-liquido', 'Queso líquido', 9), ('picante', 'Picante', 10)
) AS i(code, name, ord)
ON CONFLICT (tenant_id, code) DO NOTHING;

-- Solo productos con modal de preparación que todavía no tienen ingredientes asignados.
INSERT INTO product_ingredients (product_id, ingredient_id, included, sort_order)
SELECT p.id, i.id, i.code NOT IN ('crema', 'queso-liquido', 'picante'), i.sort_order
FROM products p
JOIN ingredients i ON i.tenant_id = p.tenant_id
  AND i.code IN ('cebolla', 'tomate', 'lechuga', 'pepinillos', 'mayonesa', 'mostaza', 'catsup', 'crema', 'queso-liquido', 'picante')
WHERE p.kind IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM product_ingredients pi WHERE pi.product_id = p.id)
ON CONFLICT (product_id, ingredient_id) DO NOTHING;
