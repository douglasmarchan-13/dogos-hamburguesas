-- =============================================================================
-- Comanda Systems · POS
-- 03. Datos iniciales: superadministrador y empresa de ejemplo con su menú
--
--   psql -U dogos_app -d dogos_pos -f database/03_seed.sql
-- Idempotente (ON CONFLICT): puede ejecutarse varias veces.
--
-- Usuarios de arranque (CAMBIA LAS CONTRASEÑAS):
--   superadmin@dogosmikes.com / Super123!   (superadmin · administra empresas)
--   gerente@dogosmikes.com    / Gerente123! (gerente de "Dogos Mike's")
--   caja@dogosmikes.com       / Caja123!    (cajero)
--   cocina@dogosmikes.com     / Cocina123!  (cocina)
-- =============================================================================

BEGIN;

-- Superadministrador de la plataforma (sin empresa) --------------------------
INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES
  (NULL, 'Super administrador', 'superadmin@dogosmikes.com', crypt('Super123!', gen_salt('bf', 10)), 'superadmin')
ON CONFLICT (lower(email)) DO NOTHING;

-- Empresa de ejemplo ------------------------------------------------------------
INSERT INTO tenants (name, slug, contact_name, logo) VALUES ('Dogos Mike''s', 'dogos-mikes', 'Miguel Pérez López', 'preset:dogos-mikes')
ON CONFLICT (slug) DO NOTHING;

SELECT seed_tenant(id, name, true) FROM tenants WHERE slug = 'dogos-mikes';

UPDATE settings SET bank_name = 'BBVA', clabe = '012 180 0123 4567 8901', account_holder = 'Miguel Pérez López'
WHERE tenant_id = (SELECT id FROM tenants WHERE slug = 'dogos-mikes') AND bank_name = '';

-- Usuarios de la empresa (bcrypt vía pgcrypto, compatible con bcryptjs) -------
INSERT INTO users (tenant_id, name, email, password_hash, role)
SELECT t.id, u.name, u.email, crypt(u.pass, gen_salt('bf', 10)), u.role::user_role
FROM tenants t,
     (VALUES
       ('Gerente', 'gerente@dogosmikes.com', 'Gerente123!', 'gerente'),
       ('Caja',    'caja@dogosmikes.com',    'Caja123!',    'cajero'),
       ('Cocina',  'cocina@dogosmikes.com',  'Cocina123!',  'cocina')
     ) AS u(name, email, pass, role)
WHERE t.slug = 'dogos-mikes'
ON CONFLICT (lower(email)) DO NOTHING;

COMMIT;
