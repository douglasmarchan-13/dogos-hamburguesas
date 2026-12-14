import { IsInt, IsOptional, IsString, MaxLength, NotEquals } from 'class-validator';

/** Ajuste rápido (+1 / -1 / merma). */
export class AdjustStockDto {
  /** Piezas a sumar (positivo) o restar (negativo). */
  @IsInt() @NotEquals(0)
  delta: number;

  @IsOptional() @IsString() @MaxLength(200)
  note?: string;
}
