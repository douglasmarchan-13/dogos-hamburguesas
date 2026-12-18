import { PartialType } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateIngredientDto {
  @IsString() @IsNotEmpty() @MaxLength(60)
  name: string;

  @IsOptional() @IsInt() @Min(0) @Max(32767)
  sortOrder?: number;
}

export class UpdateIngredientDto extends PartialType(CreateIngredientDto) {}
