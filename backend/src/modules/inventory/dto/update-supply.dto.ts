import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdateSupplyDto {
  @IsOptional() @IsString() @MaxLength(80)
  name?: string;

  /** Alerta de stock bajo cuando queden estas piezas o menos. */
  @IsOptional() @IsInt() @Min(0)
  minStock?: number;
}
