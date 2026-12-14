import { IsEnum, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateIf } from 'class-validator';
import { PaymentMethod } from '../../../common/enums';

export class PaymentDto {
  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  /** Efectivo: monto que entregó el cliente. Si se omite, se toma como pago exacto. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
  received?: number;

  /** Mixto: parte pagada en efectivo. */
  @ValidateIf((o: PaymentDto) => o.method === PaymentMethod.Mixto)
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01)
  cashAmount?: number;

  /** Mixto: método del resto. */
  @ValidateIf((o: PaymentDto) => o.method === PaymentMethod.Mixto)
  @IsIn([PaymentMethod.Transferencia, PaymentMethod.Tarjeta])
  restMethod?: PaymentMethod;

  /** Terminal externa (Clip, Mercado Pago...). */
  @IsOptional() @IsString() @MaxLength(40)
  terminal?: string;

  /** Referencia SPEI o número de autorización. */
  @IsOptional() @IsString() @MaxLength(60)
  reference?: string;
}
