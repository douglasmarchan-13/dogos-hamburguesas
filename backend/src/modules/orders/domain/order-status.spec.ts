import { OrderStatus } from '../../../common/enums';
import { assertCancellable, assertStatusTransition } from './order-status';

describe('assertStatusTransition', () => {
  it('permite avanzar y regresar un paso', () => {
    expect(() => assertStatusTransition({ status: OrderStatus.Nuevo, paid: false }, OrderStatus.Preparando)).not.toThrow();
    expect(() => assertStatusTransition({ status: OrderStatus.Listo, paid: false }, OrderStatus.Preparando)).not.toThrow();
  });

  it('no permite saltar pasos', () => {
    expect(() => assertStatusTransition({ status: OrderStatus.Nuevo, paid: true }, OrderStatus.Listo)).toThrow();
  });

  it('no permite entregar sin cobrar', () => {
    expect(() => assertStatusTransition({ status: OrderStatus.Listo, paid: false }, OrderStatus.Entregado)).toThrow(/Cobra la orden/);
    expect(() => assertStatusTransition({ status: OrderStatus.Listo, paid: true }, OrderStatus.Entregado)).not.toThrow();
  });

  it('no permite cancelar órdenes entregadas o ya canceladas', () => {
    expect(() => assertCancellable({ status: OrderStatus.Entregado })).toThrow();
    expect(() => assertCancellable({ status: OrderStatus.Cancelado })).toThrow();
    expect(() => assertCancellable({ status: OrderStatus.Listo })).not.toThrow();
  });
});
