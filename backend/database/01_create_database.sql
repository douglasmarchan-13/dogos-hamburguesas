-- =============================================================================
-- Comanda Systems · POS
-- 01. Creación de usuario y base de datos
--
-- Ejecutar conectado como superusuario (postgres) a la base "postgres":
--   psql -U postgres -f database/01_create_database.sql
-- Cambia la contraseña antes de usarlo en producción.
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dogos_app') THEN
    CREATE ROLE dogos_app WITH LOGIN PASSWORD 'dogos_app_2026';
  END IF;
END
$$;

-- CREATE DATABASE no puede ir dentro de un bloque DO / transacción.
SELECT 'CREATE DATABASE dogos_pos OWNER dogos_app ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'dogos_pos')
\gexec

ALTER DATABASE dogos_pos SET timezone TO 'America/Mexico_City';
GRANT ALL PRIVILEGES ON DATABASE dogos_pos TO dogos_app;
