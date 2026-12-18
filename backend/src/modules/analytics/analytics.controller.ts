import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { AccountingService } from './accounting.service';
import { DashboardService } from './dashboard.service';
import { DayQueryDto, PeriodQueryDto } from './dto/period.dto';

@ApiTags('Dashboard y contabilidad (gerente)')
@ApiBearerAuth()
@Roles(UserRole.Gerente)
@Controller()
export class AnalyticsController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly accounting: AccountingService,
  ) {}

  /** Resumen de un día operativo (por defecto hoy): ventas, comparativos, horas, productos, vendedores, cortes. */
  @Get('dashboard')
  day(@Query() { date }: DayQueryDto) {
    return this.dashboard.getDay(date);
  }

  /** Datos para el contador de un periodo (from/to inclusive). */
  @Get('accounting/report')
  report(@Query() period: PeriodQueryDto) {
    return this.accounting.getReport(period);
  }

  /** El mismo reporte en PDF. */
  @Get('accounting/report.pdf')
  @ApiProduces('application/pdf')
  @Header('Cache-Control', 'no-store')
  async pdf(@Query() period: PeriodQueryDto) {
    const { buffer, filename } = await this.accounting.getPdf(period);
    return new StreamableFile(buffer, { type: 'application/pdf', disposition: `attachment; filename="${filename}"` });
  }
}
