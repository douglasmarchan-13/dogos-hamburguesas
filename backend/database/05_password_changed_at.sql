-- =============================================================================
-- Comanda Systems · POS
-- 05. Cerrar sesiones al cambiar la contraseña (para bases ya existentes)
--
--   psql "$DATABASE_URL" -f database/05_password_changed_at.sql
-- Idempotente. Aplicar ANTES de desplegar la versión del API que la usa.
-- =============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;
