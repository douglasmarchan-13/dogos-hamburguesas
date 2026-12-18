-- =============================================================================
-- Comanda Systems · POS
-- 06. Insumos obligatorios por categoría (para bases ya existentes)
--
--   psql "$DATABASE_URL" -f database/02_schema.sql      -- crea la tabla y actualiza seed_tenant()
--   psql "$DATABASE_URL" -f database/06_category_supplies.sql
-- Idempotente. Aplicar ANTES de desplegar la versión del API que la usa.
-- =============================================================================

CREATE TABLE IF NOT EXISTS category_supplies (
  tenant_id   uuid        NOT NULL,
  category_id varchar(30) NOT NULL,
  supply_id   uuid        NOT NULL REFERENCES supplies (id) ON DELETE CASCADE,
  quantity    integer     NOT NULL CHECK (quantity > 0),
  CONSTRAINT category_supplies_pkey PRIMARY KEY (tenant_id, category_id, supply_id),
  CONSTRAINT category_supplies_category_fkey FOREIGN KEY (tenant_id, category_id)
    REFERENCES categories (tenant_id, id) ON DELETE CASCADE
);

-- Valores por defecto para las empresas que ya existen (solo si tienen la categoría y el insumo).
INSERT INTO category_supplies (tenant_id, category_id, supply_id, quantity)
SELECT c.tenant_id, c.id, s.id, d.qty
FROM (VALUES
  ('dogos',        'pan_dogo',        1),
  ('dogos',        'salchicha',       1),
  ('hamburguesas', 'pan_hamburguesa', 1),
  ('hamburguesas', 'carne',           1)
) AS d(category_id, supply_code, qty)
JOIN categories c ON c.id = d.category_id
JOIN supplies s ON s.tenant_id = c.tenant_id AND s.code = d.supply_code
ON CONFLICT DO NOTHING;
