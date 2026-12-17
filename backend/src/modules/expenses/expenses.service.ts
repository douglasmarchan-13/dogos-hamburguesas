import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain.error';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { tenantId } from '../../common/tenancy/tenant-context';
import { ShiftsService } from '../shifts/shifts.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { Expense } from './entities/expense.entity';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    private readonly shifts: ShiftsService,
  ) {}

  async findCurrent(): Promise<Expense[]> {
    const shift = await this.shifts.getOpenOrFail();
    return this.expenses.find({ where: { tenantId: shift.tenantId, shiftId: shift.id }, order: { createdAt: 'ASC' } });
  }

  async create(dto: CreateExpenseDto, user: AuthenticatedUser): Promise<Expense> {
    const shift = await this.shifts.getOpenOrFail();
    return this.expenses.save(
      this.expenses.create({ tenantId: shift.tenantId, concept: dto.concept.trim(), amount: dto.amount, shiftId: shift.id, createdBy: user.id }),
    );
  }

  /** Solo se pueden borrar gastos del turno abierto. */
  async remove(id: string): Promise<void> {
    const shift = await this.shifts.getOpenOrFail();
    const expense = await this.expenses.findOneBy({ id, tenantId: tenantId() });
    if (!expense) throw new NotFoundException('Gasto no encontrado');
    if (expense.shiftId !== shift.id) throw new DomainError('Solo se pueden eliminar gastos del turno abierto');
    await this.expenses.delete({ id, tenantId: expense.tenantId });
  }
}
