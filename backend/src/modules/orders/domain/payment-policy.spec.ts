import { PaymentMethod } from '../../../common/enums';
import { resolvePayment } from './payment-policy';

describe('resolvePayment', () => {
  it('efectivo calcula el cambio', () => {
    const p = resolvePayment(85, { method: PaymentMethod.Efectivo, received: 200 });
    expect(p.change).toBe(115);
    expect(p.parts).toEqual([expect.objectContaining({ method: PaymentMethod.Efectivo, amount: 85, received: 200, changeGiven: 115 })]);
  });

  it('efectivo sin monto recibido se toma como exacto', () => {
    expect(resolvePayment(85, { method: PaymentMethod.Efectivo }).change).toBe(0);
  });

  it('rechaza efectivo insuficiente', () => {
    expect(() => resolvePayment(85, { method: PaymentMethod.Efectivo, received: 50 })).toThrow('faltan $35.00');
  });

  it('transferencia y tarjeta cobran el total completo', () => {
    const p = resolvePayment(120, { method: PaymentMethod.Tarjeta, terminal: 'Clip' });
    expect(p.parts).toEqual([expect.objectContaining({ method: PaymentMethod.Tarjeta, amount: 120, terminal: 'Clip' })]);
  });

  it('mixto divide en efectivo + resto', () => {
    const p = resolvePayment(230, { method: PaymentMethod.Mixto, cashAmount: 100, restMethod: PaymentMethod.Transferencia });
    expect(p.parts.map((x) => [x.method, x.amount])).toEqual([
      [PaymentMethod.Efectivo, 100],
      [PaymentMethod.Transferencia, 130],
    ]);
  });

  it('mixto valida montos y método del resto', () => {
    expect(() => resolvePayment(230, { method: PaymentMethod.Mixto, cashAmount: 230, restMethod: PaymentMethod.Tarjeta })).toThrow();
    expect(() => resolvePayment(230, { method: PaymentMethod.Mixto, cashAmount: 100, restMethod: PaymentMethod.Efectivo })).toThrow();
  });
});
