import { Body, Controller, Get, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { OrderStatus, UserRole } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateOrderDto } from './dto/create-order.dto';
import { CancelOrderDto, ChangeStatusDto } from './dto/order-actions.dto';
import { PaymentDto } from './dto/payment.dto';
import { OrdersService } from './orders.service';

@ApiTags('Órdenes')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** Órdenes del turno abierto. Filtra con ?status=nuevo (opcional). */
  @Get()
  @ApiQuery({ name: 'status', enum: OrderStatus, required: false })
  findCurrent(@Query('status', new ParseEnumPipe(OrderStatus, { optional: true })) status?: OrderStatus) {
    return this.orders.findCurrentShift(status ? [status] : undefined);
  }

  /** Tablero de cocina (KDS): órdenes activas, la más antigua primero. */
  @Get('kitchen')
  kitchen() {
    return this.orders.findKitchen();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.orders.findOne(id);
  }

  /** Toma de pedido. Con `payment` se cobra en el mismo paso. */
  @Roles(UserRole.Cajero)
  @Post()
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.orders.create(dto, user);
  }

  /** Cobra una orden pendiente. */
  @Roles(UserRole.Cajero)
  @Post(':id/pay')
  pay(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PaymentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.orders.pay(id, dto, user);
  }

  /** Cambia el estado en cocina: nuevo -> preparando -> listo -> entregado. */
  @Roles(UserRole.Cajero, UserRole.Cocina)
  @Patch(':id/status')
  changeStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeStatusDto) {
    return this.orders.changeStatus(id, dto.status);
  }

  /** Cancela la orden (si estaba cobrada regresa los insumos). */
  @Roles(UserRole.Cajero)
  @Post(':id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelOrderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.orders.cancel(id, dto.reason, dto.refunded, user);
  }
}
