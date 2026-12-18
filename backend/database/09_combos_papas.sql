-- =============================================================================
-- Comanda Systems · POS
-- 09. Combos armados por espacios y Papas como categoría principal (bases existentes)
--
--   psql "$DATABASE_URL" -f database/02_schema.sql      -- crea combo_slots y actualiza seed_tenant()
--   psql "$DATABASE_URL" -f database/09_combos_papas.sql
-- Idempotente. Aplicar ANTES de desplegar la versión del API que la usa.
--
-- Qué hace:
--   1. Crea la tabla combo_slots (si no la creó 02_schema.sql).
--   2. Agrega la categoría "Papas" a cada empresa que no la tenga, justo después de Hamburguesas.
--   3. Mueve a "Papas" los productos de la categoría "extras" cuyo nombre empieza con "Papas"
--      o que son salchipapas. Los demás productos no se tocan.
-- Los combos que ya existen siguen funcionando igual; los nuevos se arman en Menú > Combo.
-- =============================================================================

BEGIN;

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

-- Empresas sin categoría "papas": se recorre el orden para que quede después de Hamburguesas.
CREATE TEMP TABLE tmp_new_papas ON COMMIT DROP AS
SELECT t.id AS tenant_id,
       COALESCE((SELECT c.sort_order FROM categories c WHERE c.tenant_id = t.id AND c.id = 'hamburguesas'),
                (SELECT max(c.sort_order) FROM categories c WHERE c.tenant_id = t.id), 0) + 1 AS sort_order
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM categories c WHERE c.tenant_id = t.id AND c.id = 'papas');

UPDATE categories c SET sort_order = c.sort_order + 1
FROM tmp_new_papas n
WHERE c.tenant_id = n.tenant_id AND c.sort_order >= n.sort_order;

INSERT INTO categories (tenant_id, id, name, emoji, sort_order)
SELECT tenant_id, 'papas', 'Papas', '🍟', sort_order FROM tmp_new_papas
ON CONFLICT (tenant_id, id) DO NOTHING;

UPDATE products
SET category_id = 'papas'
WHERE category_id = 'extras'
  AND (lower(name) LIKE 'papas%' OR lower(name) LIKE '%salchipapa%')
  AND EXISTS (SELECT 1 FROM categories c WHERE c.tenant_id = products.tenant_id AND c.id = 'papas');

COMMIT;
