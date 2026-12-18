-- =============================================================================
-- Comanda Systems · POS
-- 12. Registro de reembolso al cancelar una orden cobrada (bases ya existentes)
--
--   psql "$DATABASE_URL" -f database/12_order_refunded.sql
-- Idempotente. Aplicar ANTES de desplegar la versión del API que la usa.
--
-- orders.refunded:
--   NULL  -> la orden no está cancelada, o se canceló sin haberse cobrado
--   true  -> se canceló cobrada y se le devolvió el dinero al cliente
--   false -> se canceló cobrada y el dinero se quedó (el efectivo cuenta en caja)
-- =============================================================================

ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded boolean;

-- Antes el sistema daba por hecho que se devolvía el dinero.
UPDATE orders SET refunded = true
 WHERE status = 'cancelado' AND paid AND refunded IS NULL;
