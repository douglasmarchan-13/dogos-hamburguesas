import { addDays, daysBetween, isValidDate, todayIn } from './business-day';

describe('business-day', () => {
  it('calcula "hoy" en la zona horaria de la empresa', () => {
    // 17 dic 2026 03:30 UTC = 16 dic 21:30 en CDMX y 16 dic 22:30 en Cancún
    const now = new Date('2026-12-17T03:30:00Z');
    expect(todayIn('America/Mexico_City', now)).toBe('2026-12-16');
    expect(todayIn('UTC', now)).toBe('2026-12-17');
  });

  it('suma y resta días cruzando meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('valida fechas reales', () => {
    expect(isValidDate('2026-02-28')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('2026-2-3')).toBe(false);
  });

  it('cuenta días inclusive', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(31);
    expect(daysBetween('2026-12-17', '2026-12-17')).toBe(1);
  });
});
