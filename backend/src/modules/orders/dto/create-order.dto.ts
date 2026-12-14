import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID,
  Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { OrderMode } from '../../../common/enums';
import { ONION_STYLES } from '../../catalog/domain/customization';
import type { OnionStyle } from '../../catalog/domain/customization';
import { PaymentDto } from './payment.dto';

export class ItemModsDto {
  /** Verduras: true = lleva. Ej. { "cebolla": false } */
  @IsOptional() @IsObject()
  veggies?: Record<string, boolean>;

  @IsOptional() @IsIn(ONION_STYLES)
  cebollaStyle?: OnionStyle;

  /** Aderezos: true = lleva. Ej. { "mostaza": false, "crema": true } */
  @IsOptional() @IsObject()
  sauces?: Record<string, boolean>;

  /** Agregados con costo: código -> cantidad. Ej. { "tocino": 1 } */
  @IsOptional() @IsObject()
  extras?: Record<string, number>;

  /** Elecciones obligatorias. Ej. { "refresco": "Sprite" } */
  @IsOptional() @IsObject()
  choices?: Record<string, string>;

  @IsOptional() @IsString() @MaxLength(120)
  note?: string;
}

export class OrderItemDto {
  @IsUUID()
  productId: string;

  @IsInt() @Min(1) @Max(99)
  quantity: number;

  @IsOptional() @ValidateNested() @Type(() => ItemModsDto)
  mods?: ItemModsDto;
}

export class CreateOrderDto {
  /** Nombre o seña del cliente. Ej. "Juan - camisa roja" */
  @IsOptional() @IsString() @MaxLength(80)
  customer?: string;

  @IsOptional() @IsEnum(OrderMode)
  mode?: OrderMode;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => OrderItemDto)
  items: OrderItemDto[];

  /** Si viene, la orden se cobra al crearla ("COBRAR"). Si no, queda por cobrar ("Cobrar después"). */
  @IsOptional() @ValidateNested() @Type(() => PaymentDto)
  payment?: PaymentDto;
}

