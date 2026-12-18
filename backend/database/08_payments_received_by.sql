-- =============================================================================
-- Comanda Systems · POS
-- 08. Quién cobró cada pago (para bases ya existentes)
--
--   psql "$DATABASE_URL" -f database/08_payments_received_by.sql
-- Idempotente. Aplicar ANTES de desplegar la versión del API que la usa.
--
-- Agrega payments.received_by y la rellena en los pagos anteriores con la mejor
-- aproximación disponible: el usuario del movimiento de inventario de la venta
-- (se registra al cobrar) y, si la orden no descontó insumos, quien la tomó.
-- =============================================================================

BEGIN;

ALTER TABLE payments ADD COLUMN IF NOT EXISTS received_by uuid REFERENCES users (id);

UPDATE payments p
   SET received_by = COALESCE(
         (SELECT m.user_id FROM stock_movements m
           WHERE m.order_id = p.order_id AND m.type = 'venta' AND m.user_id IS NOT NULL
           ORDER BY m.created_at LIMIT 1),
         (SELECT o.created_by FROM orders o WHERE o.id = p.order_id)
       )
 WHERE p.received_by IS NULL;

COMMIT;
