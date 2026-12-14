import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, Min, ValidateNested } from 'class-validator';
import { SupplyCountDto } from '../../inventory/dto/restock.dto';

export class OpenShiftDto {
  /** Fondo inicial de caja (morralla). */
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  openingCash: number;

  /** Conteo físico de insumos al abrir (opcional). */
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SupplyCountDto)
  supplyCounts?: SupplyCountDto[];
}

export class CloseShiftDto {
  /** Efectivo contado físicamente en caja al cerrar. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  countedCash?: number;
}
