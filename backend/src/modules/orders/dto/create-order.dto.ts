import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID,
  Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { OrderMode } from '../../../common/enums';
import { ONION_STYLES } from '../../catalog/domain/customization';
import type { OnionStyle } from '../../catalog/domain/customization';
import { PaymentDto } from './payment.dto';

/** Personalización de una parte del combo (igual que la de un producto, sin partes propias). */
export class ComponentModsDto {
  @IsOptional() @IsObject()
  ingredients?: Record<string, boolean>;

  @IsOptional() @IsIn(ONION_STYLES)
  cebollaStyle?: OnionStyle;

  @IsOptional() @IsObject()
  extras?: Record<string, number>;

  @IsOptional() @IsObject()
  choices?: Record<string, string>;

  @IsOptional() @IsString() @MaxLength(120)
  note?: string;
}

/** Producto elegido para un espacio del combo. */
export class ComboComponentDto {
  @IsUUID()
  productId: string;

  @IsOptional() @ValidateNested() @Type(() => ComponentModsDto)
  mods?: ComponentModsDto;
}

export class ItemModsDto {
  /** Ingredientes sin costo: true = lleva. Ej. { "cebolla": false, "crema": true }. Lo que no venga queda como en la receta. */
  @IsOptional() @IsObject()
  ingredients?: Record<string, boolean>;

  @IsOptional() @IsIn(ONION_STYLES)
  cebollaStyle?: OnionStyle;

  /** Agregados con costo: código -> cantidad. Ej. { "tocino": 1 } */
  @IsOptional() @IsObject()
  extras?: Record<string, number>;

  /** Elecciones obligatorias. Ej. { "refresco": "Sprite" } */
  @IsOptional() @IsObject()
  choices?: Record<string, string>;

  @IsOptional() @IsString() @MaxLength(120)
  note?: string;

  /** Solo combos: un producto por espacio, en el orden de los espacios. */
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => ComboComponentDto)
  components?: ComboComponentDto[];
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

