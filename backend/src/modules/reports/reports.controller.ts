import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { ParseOptionalAmountPipe } from '../../common/pipes/parse-optional-amount.pipe';
import { ReportsService } from './reports.service';

@ApiTags('Reportes')
@ApiBearerAuth()
@Roles(UserRole.Cajero)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** Corte de caja en tiempo real del turno abierto. */
  @Get('shifts/current')
  @ApiQuery({ name: 'countedCash', required: false, type: Number })
  async current(@Query('countedCash', ParseOptionalAmountPipe) countedCash?: number) {
    return this.reports.getShiftReport(await this.reports.getOpenShiftId(), countedCash);
  }

  /** Texto del corte listo para WhatsApp (y liga wa.me si hay número del dueño). */
  @Get('shifts/current/whatsapp')
  @ApiQuery({ name: 'countedCash', required: false, type: Number })
  async currentWhatsApp(@Query('countedCash', ParseOptionalAmountPipe) countedCash?: number) {
    return this.reports.getWhatsAppSummary(await this.reports.getOpenShiftId(), countedCash);
  }

  /** Corte de un turno específico (abierto o cerrado). */
  @Get('shifts/:id')
  byShift(@Param('id', ParseUUIDPipe) id: string) {
    return this.reports.getShiftReport(id);
  }
}
