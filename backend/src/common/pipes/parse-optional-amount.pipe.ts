import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** Convierte un query param opcional a monto (>= 0, 2 decimales). */
@Injectable()
export class ParseOptionalAmountPipe implements PipeTransform<string | undefined, number | undefined> {
  transform(value: string | undefined): number | undefined {
    if (value === undefined || value === '') return undefined;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) throw new BadRequestException('El monto debe ser un número mayor o igual a 0');
    return Math.round(amount * 100) / 100;
  }
}
