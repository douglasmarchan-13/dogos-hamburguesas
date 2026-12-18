import { round2 } from '../../../common/utils/money';
import { addDays } from '../../../common/utils/business-day';
import { DailyRow, HourlyRow, ShiftRow } from './types';

/** Rellena las horas sin ventas entre la primera y la última para que la gráfica no salte huecos. */
export function fillHourly(rows: { slot: string; orders: number; total: number }[]): HourlyRow[] {
  if (!rows.length) return [];
  const sorted = [...rows].sort((a, b) => a.slot.localeCompare(b.slot));
  const bySlot = new Map(sorted.map((r) => [r.slot, r]));
  const result: HourlyRow[] = [];
  let cursor = slotToDate(sorted[0].slot);
  const last = slotToDate(sorted[sorted.length - 1].slot);
  while (cursor <= last) {
    const slot = cursor.toISOString().slice(0, 13);
    const row = bySlot.get(slot);
    result.push({ slot, label: `${slot.slice(11, 13)}:00`, orders: row?.orders ?? 0, total: round2(row?.total ?? 0) });
    cursor = new Date(cursor.getTime() + 3_600_000);
  }
  return result;
}

/** "2026-12-17T19" -> Date en UTC con esos valores (solo para iterar horas). */
function slotToDate(slot: string): Date {
  return new Date(`${slot}:00:00Z`);
}

/** Serie diaria continua de `from` a `to`, con ceros en días sin ventas. */
export function fillDays(rows: DailyRow[], from: string, to: string): DailyRow[] {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const result: DailyRow[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    result.push(byDate.get(d) ?? { date: d, orders: 0, total: 0, efectivo: 0, transferencia: 0, tarjeta: 0, expenses: 0 });
  }
  return result;
}

/** Cambio porcentual redondeado a 1 decimal; null si no hay base para comparar. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Sobrantes y faltantes de los cortes cerrados. */
export function cashDifferences(shifts: ShiftRow[]): { shortages: number; overages: number; net: number; count: number } {
  const diffs = shifts.map((s) => s.difference).filter((d): d is number => d !== null && d !== 0);
  const shortages = round2(diffs.filter((d) => d < 0).reduce((a, d) => a + d, 0));
  const overages = round2(diffs.filter((d) => d > 0).reduce((a, d) => a + d, 0));
  return { shortages, overages, net: round2(shortages + overages), count: diffs.length };
}
