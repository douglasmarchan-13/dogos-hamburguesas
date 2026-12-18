import { BadRequestException, Injectable } from '@nestjs/common';
import { tenantId } from '../../common/tenancy/tenant-context';
import { addDays, isValidDate, todayIn } from '../../common/utils/business-day';
import { SettingsService } from '../settings/settings.service';
import { fillDays, fillHourly, percentChange } from './domain/periods';
import { PeriodQueriesService, PeriodScope } from './period-queries.service';

/** Días que muestra la tendencia del dashboard (incluye el día consultado). */
const TREND_DAYS = 7;

@Injectable()
export class DashboardService {
  constructor(
    private readonly queries: PeriodQueriesService,
    private readonly settings: SettingsService,
  ) {}

  /** Lo más importante de un día operativo para el gerente. */
  async getDay(date?: string) {
    const tenant = tenantId();
    const { timezone } = await this.settings.get();
    const today = todayIn(timezone);
    const day = date ?? today;
    if (!isValidDate(day)) throw new BadRequestException('Fecha inválida');
    if (day > today) throw new BadRequestException('No se puede consultar un día futuro');

    const scope = (from: string, to = from): PeriodScope => ({ tenantId: tenant, timezone, from, to });
    const lastWeek = addDays(day, -7);
    const [summary, hourly, topProducts, sellers, shifts, history, lowSupplies] = await Promise.all([
      this.queries.summary(scope(day)),
      this.queries.hourly(scope(day)),
      this.queries.topProducts(scope(day), 5),
      this.queries.sellers(scope(day)),
      this.queries.shifts(scope(day)),
      // Un día más que la tendencia para comparar contra el mismo día de la semana pasada.
      this.queries.daily(scope(lastWeek, day)),
      this.queries.lowSupplies(tenant),
    ]);

    const days = fillDays(history, lastWeek, day);
    const previous = days[days.length - 2];
    const sameDayLastWeek = days[0];
    return {
      date: day,
      today,
      isToday: day === today,
      timezone,
      summary,
      comparison: {
        previousDay: { date: previous.date, total: previous.total, orders: previous.orders, change: percentChange(summary.total, previous.total) },
        sameDayLastWeek: {
          date: sameDayLastWeek.date, total: sameDayLastWeek.total, orders: sameDayLastWeek.orders,
          change: percentChange(summary.total, sameDayLastWeek.total),
        },
      },
      trend: days.slice(-TREND_DAYS).map(({ date: d, total, orders }) => ({ date: d, total, orders })),
      hourly: fillHourly(hourly),
      topProducts,
      sellers,
      shifts,
      lowSupplies,
    };
  }
}
