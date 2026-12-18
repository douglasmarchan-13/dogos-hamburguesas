import { BadRequestException, Injectable } from '@nestjs/common';
import pdfmake = require('pdfmake');
import { tenantId } from '../../common/tenancy/tenant-context';
import { daysBetween, isValidDate, todayIn } from '../../common/utils/business-day';
import { SettingsService } from '../settings/settings.service';
import { AccountingReport, buildAccountingPdf } from './domain/accounting-pdf';
import { cashDifferences } from './domain/periods';
import { PeriodQueryDto } from './dto/period.dto';
import { PeriodQueriesService } from './period-queries.service';

/** Periodo máximo de un reporte: un año. */
const MAX_DAYS = 366;

// Solo las fuentes estándar del PDF (no son archivos: pdfkit las trae integradas).
// Se niega cualquier otra lectura del disco y toda descarga de URLs.
const HELVETICA = { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' };
const STANDARD_FONTS = new Set(Object.values(HELVETICA));
pdfmake.setFonts({ Helvetica: HELVETICA });
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((path) => STANDARD_FONTS.has(path));

@Injectable()
export class AccountingService {
  constructor(
    private readonly queries: PeriodQueriesService,
    private readonly settings: SettingsService,
  ) {}

  /** Todo lo que necesita el contador para un periodo de días operativos. */
  async getReport({ from, to }: PeriodQueryDto): Promise<AccountingReport> {
    if (!isValidDate(from) || !isValidDate(to)) throw new BadRequestException('Fecha inválida');
    if (from > to) throw new BadRequestException('La fecha inicial debe ser anterior a la final');
    if (daysBetween(from, to) > MAX_DAYS) throw new BadRequestException('El periodo no puede ser mayor a un año');

    const settings = await this.settings.get();
    const scope = { tenantId: tenantId(), timezone: settings.timezone, from, to };
    const [summary, daily, shifts, expenses, nonCashPayments, cancelledOrders] = await Promise.all([
      this.queries.summary(scope),
      this.queries.daily(scope),
      this.queries.shifts(scope),
      this.queries.expenses(scope),
      this.queries.nonCashPayments(scope),
      this.queries.cancelledOrders(scope),
    ]);

    return {
      business: { name: settings.businessName, taxId: settings.taxId },
      accountant: { name: settings.accountantName, whatsapp: settings.accountantWhatsapp },
      period: { from, to, days: daysBetween(from, to) },
      timezone: settings.timezone,
      generatedAt: new Date().toISOString(),
      today: todayIn(settings.timezone),
      summary,
      cashDifferences: cashDifferences(shifts),
      daily,
      shifts,
      expenses,
      nonCashPayments,
      cancelledOrders,
    };
  }

  async getPdf(period: PeriodQueryDto): Promise<{ buffer: Buffer; filename: string }> {
    const report = await this.getReport(period);
    const buffer = await pdfmake.createPdf(buildAccountingPdf(report)).getBuffer();
    const slug = report.business.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { buffer, filename: `contabilidad-${slug || 'negocio'}-${period.from}_${period.to}.pdf` };
  }
}
