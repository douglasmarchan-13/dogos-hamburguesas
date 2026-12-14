-- =============================================================================
-- Dogos Mike's · POS
-- 03. Datos iniciales: ajustes, usuarios, insumos, catálogo, recetas y extras
--
--   psql -U dogos_app -d dogos_pos -f database/03_seed.sql
-- Idempotente (ON CONFLICT): puede ejecutarse varias veces.
--
-- Usuarios de arranque (CAMBIA LAS CONTRASEÑAS):
--   admin@dogosmikes.com   / Admin123!    (admin)
--   caja@dogosmikes.com    / Caja123!     (cajero)
--   cocina@dogosmikes.com  / Cocina123!   (cocina)
-- =============================================================================

BEGIN;

-- Ajustes ---------------------------------------------------------------------
INSERT INTO settings (id, business_name, bank_name, clabe, account_holder)
VALUES (1, 'Dogos Mike''s', 'BBVA', '012 180 0123 4567 8901', 'Miguel Pérez López')
ON CONFLICT (id) DO NOTHING;

-- Usuarios (bcrypt vía pgcrypto, compatible con bcryptjs) --------------------
INSERT INTO users (name, email, password_hash, role) VALUES
  ('Administrador', 'admin@dogosmikes.com',  crypt('Admin123!',  gen_salt('bf', 10)), 'admin'),
  ('Caja',          'caja@dogosmikes.com',   crypt('Caja123!',   gen_salt('bf', 10)), 'cajero'),
  ('Cocina',        'cocina@dogosmikes.com', crypt('Cocina123!', gen_salt('bf', 10)), 'cocina')
ON CONFLICT (lower(email)) DO NOTHING;

-- Insumos críticos ------------------------------------------------------------
INSERT INTO supplies (code, name, stock, min_stock) VALUES
  ('pan_dogo',        'Pan de dogo',           60, 15),
  ('pan_hamburguesa', 'Pan de hamburguesa',    40, 10),
  ('salchicha',       'Salchichas',            80, 20),
  ('carne',           'Carnes de hamburguesa', 40, 10),
  ('refresco',        'Refrescos',             48, 12)
ON CONFLICT (code) DO NOTHING;

-- Categorías --------------------------------------------------------------------
INSERT INTO categories (id, name, emoji, sort_order) VALUES
  ('dogos',        'Dogos',        '🌭', 1),
  ('hamburguesas', 'Hamburguesas', '🍔', 2),
  ('extras',       'Extras',       '🍟', 3),
  ('bebidas',      'Bebidas',      '🥤', 4),
  ('combos',       'Combos',       '🎁', 5)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, emoji = EXCLUDED.emoji, sort_order = EXCLUDED.sort_order;

-- Productos -------------------------------------------------------------------
INSERT INTO products (code, category_id, name, description, price, emoji, kind, sort_order) VALUES
  -- Dogos
  ('dogo-sencillo',    'dogos', 'Dogo Sencillo', NULL,                         35, '🌭', 'dogo', 1),
  ('dogo-especial',    'dogos', 'Dogo Especial', 'Con tocino y salchicha asada', 50, '🌭', 'dogo', 2),
  ('dogo-doble',       'dogos', 'Dogo Doble',    'Doble salchicha',            55, '🌭', 'dogo', 3),
  ('chili-dogo',       'dogos', 'Chili Dogo',    'Con chili con carne',        55, '🌶️', 'dogo', 4),
  ('dogo-momia',       'dogos', 'Dogo Momia',    'Envuelto en tocino y queso', 60, '🧟', 'dogo', 5),
  -- Hamburguesas
  ('burger-sencilla',  'hamburguesas', 'Hamburguesa Sencilla', 'Carne de res',                   65, '🍔', 'burger', 1),
  ('burger-especial',  'hamburguesas', 'Hamburguesa Especial', 'Jamón, queso amarillo y tocino', 85, '🍔', 'burger', 2),
  ('burger-doble',     'hamburguesas', 'Doble Carne',          'Dos carnes de res',              110, '🍔', 'burger', 3),
  ('burger-hawaiana',  'hamburguesas', 'Hawaiana',             'Con piña asada',                 90, '🍍', 'burger', 4),
  ('burger-pollo',     'hamburguesas', 'Pollo Crujiente',      NULL,                             90, '🍗', 'burger', 5),
  ('burger-arrachera', 'hamburguesas', 'Arrachera',            NULL,                            130, '🥩', 'burger', 6),
  -- Complementos / extras
  ('papas-francesa',  'extras', 'Papas a la Francesa',  NULL, 45, '🍟', NULL, 1),
  ('papas-gajo',      'extras', 'Papas Gajo',           NULL, 55, '🥔', NULL, 2),
  ('aros-cebolla',    'extras', 'Aros de Cebolla',      NULL, 55, '🧅', NULL, 3),
  ('salchipulpos',    'extras', 'Salchipulpos',         NULL, 50, '🐙', NULL, 4),
  ('extra-tocino',    'extras', 'Extra Tocino',         NULL, 15, '🥓', NULL, 5),
  ('extra-queso',     'extras', 'Extra Queso Amarillo', NULL, 10, '🧀', NULL, 6),
  ('extra-carne',     'extras', 'Extra Carne',          NULL, 25, '🥩', NULL, 7),
  ('chiles-toreados', 'extras', 'Chiles Toreados',      NULL, 20, '🌶️', NULL, 8),
  -- Bebidas
  ('refresco-cocacola', 'bebidas', 'Coca-Cola',      NULL, 25, '🥤', NULL, 1),
  ('refresco-mundet',   'bebidas', 'Mundet',         NULL, 25, '🥤', NULL, 2),
  ('refresco-fresca',   'bebidas', 'Fresca',         NULL, 25, '🥤', NULL, 3),
  ('refresco-sprite',   'bebidas', 'Sprite',         NULL, 25, '🥤', NULL, 4),
  ('agua-horchata-medio','bebidas', 'Horchata ½ L',  NULL, 25, '🥛', NULL, 5),
  ('agua-horchata-litro','bebidas', 'Horchata 1 L',  NULL, 40, '🥛', NULL, 6),
  ('agua-jamaica-medio', 'bebidas', 'Jamaica ½ L',   NULL, 25, '🌺', NULL, 7),
  ('agua-jamaica-litro', 'bebidas', 'Jamaica 1 L',   NULL, 40, '🌺', NULL, 8),
  ('agua-cebada-medio',  'bebidas', 'Cebada ½ L',    NULL, 25, '🥛', NULL, 9),
  ('agua-cebada-litro',  'bebidas', 'Cebada 1 L',    NULL, 40, '🥛', NULL, 10),
  ('agua-natural',       'bebidas', 'Agua Natural',  NULL, 15, '💧', NULL, 11),
  ('te-helado',          'bebidas', 'Té Helado',     NULL, 30, '🧋', NULL, 12),
  -- Combos
  ('combo-dogo',   'combos', 'Combo Dogo',    'Dogo + Papas + Refresco',        85, '🎁', 'dogo',   1),
  ('combo-burger', 'combos', 'Combo Burguer', 'Hamburguesa + Papas + Refresco', 120, '🎁', 'burger', 2)
ON CONFLICT (code) DO NOTHING;

-- Elección de refresco en combos -------------------------------------------------
INSERT INTO product_options (product_id, code, label, choices)
SELECT p.id, 'refresco', 'Refresco', ARRAY['Coca-Cola', 'Mundet', 'Fresca', 'Sprite']
FROM products p WHERE p.code IN ('combo-dogo', 'combo-burger')
ON CONFLICT (product_id, code) DO NOTHING;

-- Recetas (insumo que descuenta cada producto) ----------------------------------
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
  ('salchipulpos', 'salchicha', 2),
  ('extra-carne',  'carne', 1),
  ('refresco-cocacola', 'refresco', 1), ('refresco-mundet', 'refresco', 1),
  ('refresco-fresca',   'refresco', 1), ('refresco-sprite', 'refresco', 1),
  ('combo-dogo',   'pan_dogo', 1),        ('combo-dogo',   'salchicha', 1), ('combo-dogo',   'refresco', 1),
  ('combo-burger', 'pan_hamburguesa', 1), ('combo-burger', 'carne', 1),     ('combo-burger', 'refresco', 1)
) AS r(product_code, supply_code, qty)
JOIN products p ON p.code = r.product_code
JOIN supplies s ON s.code = r.supply_code
ON CONFLICT (product_id, supply_id) DO NOTHING;

-- Agregados con costo -------------------------------------------------------------
INSERT INTO extras (code, name, price, supply_id, supply_qty, sort_order)
SELECT e.code, e.name, e.price, s.id, e.qty, e.ord
FROM (VALUES
  ('tocino',    'Tocino',    15::numeric, NULL,        0, 1),
  ('queso',     'Queso',     10::numeric, NULL,        0, 2),
  ('carne',     'Carne',     25::numeric, 'carne',     1, 3),
  ('salchicha', 'Salchicha', 15::numeric, 'salchicha', 1, 4)
) AS e(code, name, price, supply_code, qty, ord)
LEFT JOIN supplies s ON s.code = e.supply_code
ON CONFLICT (code) DO NOTHING;

COMMIT;
