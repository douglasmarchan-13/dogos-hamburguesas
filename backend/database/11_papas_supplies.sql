-- =============================================================================
-- Comanda Systems · POS
-- 11. Insumo obligatorio para la categoría "Papas" (bases ya existentes)
--
--   psql "$DATABASE_URL" -f database/11_papas_supplies.sql
--
--   1. Crea el insumo "papas" (porción) en cada empresa que tenga la categoría "papas".
--   2. Lo marca como obligatorio de la categoría (1 porción por producto).
--   3. Lo agrega a la receta de los productos de "papas" que aún no lo tengan,
--      para que descuenten stock y se puedan seguir editando.
-- Idempotente: se puede correr varias veces.
-- =============================================================================

BEGIN;

-- 1. Insumo (arranca en 0; cargar existencias desde Inventario)
INSERT INTO supplies (tenant_id, code, name, stock, min_stock, unit)
SELECT c.tenant_id, 'papas', 'Papas (porción)', 0, 10, 'porción'
FROM categories c
WHERE c.id = 'papas'
ON CONFLICT (tenant_id, code) DO NOTHING;

-- 2. Obligatorio de la categoría. Para cambiar la cantidad, edita el 1 y vuelve a correrlo.
INSERT INTO category_supplies (tenant_id, category_id, supply_id, quantity)
SELECT c.tenant_id, c.id, s.id, 1
FROM categories c
JOIN supplies s ON s.tenant_id = c.tenant_id AND s.code = 'papas'
WHERE c.id = 'papas'
ON CONFLICT (tenant_id, category_id, supply_id) DO UPDATE SET quantity = EXCLUDED.quantity;

-- 3. Recetas de los productos existentes de la categoría
INSERT INTO product_supplies (product_id, supply_id, quantity)
SELECT p.id, cs.supply_id, cs.quantity
FROM products p
JOIN category_supplies cs ON cs.tenant_id = p.tenant_id AND cs.category_id = p.category_id
JOIN supplies s ON s.id = cs.supply_id AND s.code = 'papas'
WHERE p.category_id = 'papas'
ON CONFLICT (product_id, supply_id) DO UPDATE
  SET quantity = GREATEST(product_supplies.quantity, EXCLUDED.quantity);

COMMIT;
