import { cashDifferences, fillDays, fillHourly, percentChange } from './periods';
import { ShiftRow } from './types';

describe('periods', () => {
  it('rellena horas vacías, incluso cruzando la medianoche', () => {
    const rows = fillHourly([
      { slot: '2026-12-17T23', orders: 2, total: 100 },
      { slot: '2026-12-17T21', orders: 1, total: 50 },
      { slot: '2026-12-18T01', orders: 1, total: 35 },
    ]);
    expect(rows.map((r) => r.label)).toEqual(['21:00', '22:00', '23:00', '00:00', '01:00']);
    expect(rows.map((r) => r.total)).toEqual([50, 0, 100, 0, 35]);
  });

  it('sin ventas no hay horas', () => {
    expect(fillHourly([])).toEqual([]);
  });

  it('rellena días sin ventas con ceros', () => {
    const rows = fillDays([{ date: '2026-12-16', orders: 3, total: 300, efectivo: 300, transferencia: 0, tarjeta: 0, expenses: 20 }], '2026-12-15', '2026-12-17');
    expect(rows.map((r) => [r.date, r.total])).toEqual([['2026-12-15', 0], ['2026-12-16', 300], ['2026-12-17', 0]]);
  });

  it('calcula cambio porcentual', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(90, 120)).toBe(-25);
    expect(percentChange(90, 0)).toBeNull();
  });

  it('separa faltantes y sobrantes de caja', () => {
    const shift = (difference: number | null) => ({ difference }) as ShiftRow;
    expect(cashDifferences([shift(-20), shift(5.5), shift(null), shift(0), shift(-10)])).toEqual({ shortages: -30, overages: 5.5, net: -24.5, count: 3 });
  });
});
