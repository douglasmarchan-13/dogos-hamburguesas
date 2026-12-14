import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsUUID, Min, ValidateNested } from 'class-validator';

export class SupplyCountDto {
  @IsUUID()
  supplyId: string;

  /** Conteo físico actual. */
  @IsInt() @Min(0)
  stock: number;
}

/** Conteo físico de varios insumos a la vez (al abrir turno o resurtir). */
export class RestockDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => SupplyCountDto)
  counts: SupplyCountDto[];
}
