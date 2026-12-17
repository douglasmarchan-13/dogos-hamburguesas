import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { RestockDto } from './dto/restock.dto';
import { UpdateSupplyDto } from './dto/update-supply.dto';
import { InventoryService } from './inventory.service';

@ApiTags('Insumos')
@ApiBearerAuth()
@Controller('supplies')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  /** Insumos con su stock y alerta de stock bajo. */
  @Get()
  findAll() {
    return this.inventory.findAll();
  }

  /** Conteo físico (resurtir / ajustar varios a la vez). */
  @Roles(UserRole.Cajero)
  @Post('restock')
  restock(@Body() dto: RestockDto, @CurrentUser() user: AuthenticatedUser) {
    return this.inventory.restock(dto, user.id);
  }

  @Roles(UserRole.Cajero)
  @Post(':id/adjust')
  adjust(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AdjustStockDto, @CurrentUser() user: AuthenticatedUser) {
    return this.inventory.adjust(id, dto.delta, user.id, dto.note);
  }

  @Roles(UserRole.Gerente)
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSupplyDto) {
    return this.inventory.update(id, dto);
  }

  /** Bitácora de movimientos de un insumo. */
  @Get(':id/movements')
  movements(@Param('id', ParseUUIDPipe) id: string, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    return this.inventory.findMovements(id, limit);
  }
}
