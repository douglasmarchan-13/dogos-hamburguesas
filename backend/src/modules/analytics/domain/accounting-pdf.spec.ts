import { AccountingReport, buildAccountingPdf, longDate, money } from './accounting-pdf';


const report: AccountingReport = {
  business: { name: 'Dogos Ñoño', taxId: 'PELM800101AB1' },
  accountant: { name: 'C.P. Laura', whatsapp: '5215511112222' },
  period: { from: '2026-12-01', to: '2026-12-31', days: 31 },
  timezone: 'America/Mexico_City',
  generatedAt: '2026-12-17T20:00:00Z',
  today: '2026-12-17',
  summary: {
    orders: 2, total: 150, items: 3, averageTicket: 75, byMethod: { efectivo: 100, transferencia: 50, tarjeta: 0 },
    expenses: 20, net: 130, cancelled: { count: 1, total: 35 }, pending: { count: 0, total: 0 },
  },
  cashDifferences: { shortages: -10, overages: 0, net: -10, count: 1 },
  daily: [{ date: '2026-12-16', orders: 2, total: 150, efectivo: 100, transferencia: 50, tarjeta: 0, expenses: 20 }],
  shifts: [{
    id: 's1', date: '2026-12-16', status: 'cerrado', openedAt: '2026-12-16T19:00:00', closedAt: '2026-12-17T01:10:00', openedBy: 'Caja', closedBy: 'Caja',
    orders: 2, sales: 150, openingCash: 500, cashSales: 100, expenses: 20, expectedCash: 580, countedCash: 570, difference: -10,
  }],
  expenses: [{ date: '2026-12-16', createdAt: '2026-12-16T20:00:00', concept: 'Hielo', amount: 20, createdBy: 'Caja' }],
  nonCashPayments: [{ date: '2026-12-16', paidAt: '2026-12-16T21:00:00', orderNumber: 2, method: 'transferencia', reference: 'SPEI 123', terminal: null, amount: 50 }],
  cancelledOrders: [{ date: '2026-12-16', createdAt: '2026-12-16T22:00:00', orderNumber: 3, total: 35, wasPaid: false, reason: 'Se fue' }],
};

describe('accounting-pdf', () => {
  it('formatea dinero y fechas en español', () => {
    expect(money(1234.5)).toBe('$1,234.50');
    expect(longDate('2026-12-01')).toBe('1 dic 2026');
  });

  // El render real (pdfkit/fontkit son ESM) se prueba contra la API: Jest no puede cargarlos.
  it('incluye todos los apartados', () => {
    const doc = buildAccountingPdf(report);
    const text = JSON.stringify(doc.content);
    for (const title of ['Resumen', 'Ventas por día', 'Cortes de caja', 'Gastos pagados de caja', 'Pagos con transferencia y tarjeta', 'Cancelaciones']) {
      expect(text).toContain(title);
    }
    expect(text).toContain('RFC: PELM800101AB1');
    expect(text).toContain('SPEI 123');
    expect(text).toContain('incluye el día de hoy');
  });

  it('muestra mensajes cuando no hay datos', () => {
    const empty = { ...report, daily: [], shifts: [], expenses: [], nonCashPayments: [], cancelledOrders: [], period: { from: '2026-11-01', to: '2026-11-30', days: 30 } };
    const text = JSON.stringify(buildAccountingPdf(empty).content);
    expect(text).toContain('Sin ventas en el periodo.');
    expect(text).toContain('Sin cancelaciones.');
    expect(text).not.toContain('incluye el día de hoy');
  });
});
