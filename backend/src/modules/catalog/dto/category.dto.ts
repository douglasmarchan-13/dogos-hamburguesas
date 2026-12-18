import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { ProductSupplyDto } from './product.dto';

export class CreateCategoryDto {
  @IsString() @IsNotEmpty() @MaxLength(60)
  name: string;

  @IsOptional() @IsString() @MaxLength(16)
  emoji?: string;

  @IsOptional() @IsInt() @Min(0) @Max(32767)
  sortOrder?: number;

  /** Insumos obligatorios: todo producto nuevo de la categoría parte de ellos. Si viene, reemplaza la lista. */
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ProductSupplyDto)
  supplies?: ProductSupplyDto[];
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
