import { Body, Controller, DefaultValuePipe, Get, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CloseShiftDto, OpenShiftDto } from './dto/shift.dto';
import { ShiftsService } from './shifts.service';

@ApiTags('Turnos')
@ApiBearerAuth()
@Controller('shifts')
export class ShiftsController {
  constructor(private readonly shifts: ShiftsService) {}

  /** Turno abierto (null si no hay). */
  @Get('current')
  async current() {
    return { shift: await this.shifts.findOpen() };
  }

  /** Abre turno con fondo inicial y, opcionalmente, conteo de insumos. */
  @Roles(UserRole.Cajero)
  @Post('open')
  open(@Body() dto: OpenShiftDto, @CurrentUser() user: AuthenticatedUser) {
    return this.shifts.open(dto, user);
  }

  /** Cierra turno: regresa el corte y el texto para WhatsApp. */
  @Roles(UserRole.Cajero)
  @Post('current/close')
  close(@Body() dto: CloseShiftDto, @CurrentUser() user: AuthenticatedUser) {
    return this.shifts.close(dto, user);
  }

  @Roles(UserRole.Cajero)
  @Get('history')
  history(@Query('limit', new DefaultValuePipe(30), ParseIntPipe) limit: number) {
    return this.shifts.history(limit);
  }
}
