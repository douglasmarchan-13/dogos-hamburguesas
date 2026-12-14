import { IsNotEmpty, IsNumber, IsString, MaxLength, Min } from 'class-validator';

export class CreateExpenseDto {
  /** @example Compra de hielo */
  @IsString() @IsNotEmpty() @MaxLength(120)
  concept: string;

  /** @example 40 */
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01)
  amount: number;
}
