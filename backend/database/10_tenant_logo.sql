-- =============================================================================
-- Comanda Systems · POS
-- 10. Logo por empresa (para bases ya existentes)
--
--   psql "$DATABASE_URL" -f database/10_tenant_logo.sql
-- Idempotente. Aplicar ANTES de desplegar la versión del API que la usa.
--
-- tenants.logo guarda el logo que ve la empresa dentro del punto de venta:
--   ''                    -> sin logo (se muestran las iniciales y el nombre)
--   'preset:dogos-mikes'  -> diseño de marca integrado de Dogos Mike's
--   'data:image/...'      -> imagen subida por el superadmin
-- =============================================================================

ALTER TABLE tenants ADD COLUMN IF NOT EXISTS logo text NOT NULL DEFAULT '';

-- Dogos Mike's conserva exactamente la imagen que tiene hoy.
UPDATE tenants SET logo = 'preset:dogos-mikes' WHERE slug = 'dogos-mikes' AND logo = '';
