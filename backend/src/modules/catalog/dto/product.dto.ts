import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID,
  Matches, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { ProductKind } from '../../../common/enums';

export class ProductOptionDto {
  @Matches(/^[a-z0-9_-]{1,40}$/, { message: 'code: minúsculas, números, - o _' })
  code: string;

  @IsString() @IsNotEmpty() @MaxLength(60)
  label: string;

  @IsArray() @ArrayMinSize(1) @IsString({ each: true }) @IsNotEmpty({ each: true })
  choices: string[];
}

export class ProductSupplyDto {
  @IsUUID()
  supplyId: string;

  @IsInt() @Min(1)
  quantity: number;
}

export class ProductIngredientDto {
  @IsUUID()
  ingredientId: string;

  /** true: va por defecto (el cliente puede quitarlo). false: opcional (el cliente puede pedirlo). */
  @IsBoolean()
  included: boolean;
}

export class ComboSlotDto {
  /** Lo que se elige en este espacio. Ej. "Dogo", "Papas", "Bebida" */
  @IsString() @IsNotEmpty() @MaxLength(60)
  label: string;

  @IsString() @IsNotEmpty()
  categoryId: string;

  /** Productos permitidos (de esa categoría). Vacío = cualquiera de la categoría. */
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsUUID('all', { each: true })
  productIds?: string[];
}

export class CreateProductDto {
  /** Identificador legible y único. Ej. dogo-sencillo */
  @Matches(/^[a-z0-9-]{2,60}$/, { message: 'code: minúsculas, números y guiones' })
  code: string;

  @IsString() @IsNotEmpty()
  categoryId: string;

  @IsString() @IsNotEmpty() @MaxLength(80)
  name: string;

  @IsOptional() @IsString() @MaxLength(200)
  description?: string | null;

  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  price: number;

  @IsOptional() @IsString() @MaxLength(16)
  emoji?: string;

  /** dogo / burger habilitan la personalización; null = producto simple. */
  @IsOptional() @IsEnum(ProductKind)
  kind?: ProductKind | null;

  @IsOptional() @IsBoolean()
  active?: boolean;

  @IsOptional() @IsInt() @Min(0)
  sortOrder?: number;

  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ProductOptionDto)
  options?: ProductOptionDto[];

  /** Receta: insumos que descuenta por pieza. */
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ProductSupplyDto)
  supplies?: ProductSupplyDto[];

  /** Ingredientes sin costo, en el orden en que se muestran. Si viene, reemplaza la lista. */
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ProductIngredientDto)
  ingredients?: ProductIngredientDto[];

  /** Espacios del combo, en orden. Con al menos uno, el producto es un combo. Si viene, reemplaza la lista. */
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => ComboSlotDto)
  slots?: ComboSlotDto[];
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class UpdateExtraDto {
  @IsOptional() @IsString() @MaxLength(60)
  name?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  price?: number;

  @IsOptional() @IsBoolean()
  active?: boolean;
}
