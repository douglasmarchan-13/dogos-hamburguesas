import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { OrderStatus } from '../../../common/enums';

const KITCHEN_STATUSES = [OrderStatus.Nuevo, OrderStatus.Preparando, OrderStatus.Listo, OrderStatus.Entregado] as const;

export class ChangeStatusDto {
  @IsIn(KITCHEN_STATUSES)
  status: OrderStatus;
}

export class CancelOrderDto {
  @IsOptional() @IsString() @MaxLength(200)
  reason?: string;
}
