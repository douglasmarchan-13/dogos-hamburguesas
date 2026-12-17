import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain.error';
import { ShiftStatus } from '../../common/enums';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { tenantId } from '../../common/tenancy/tenant-context';
import { InventoryService } from '../inventory/inventory.service';
import { ReportsService } from '../reports/reports.service';
import { CloseShiftDto, OpenShiftDto } from './dto/shift.dto';
import { Shift } from './entities/shift.entity';

@Injectable()
export class ShiftsService {
  constructor(
    @InjectRepository(Shift) private readonly shifts: Repository<Shift>,
    private readonly inventory: InventoryService,
    private readonly reports: ReportsService,
  ) {}

  /** Turno abierto de la empresa actual o null. */
  findOpen(): Promise<Shift | null> {
    return this.shifts.findOneBy({ tenantId: tenantId(), status: ShiftStatus.Abierto });
  }

  async getOpenOrFail(): Promise<Shift> {
    const shift = await this.findOpen();
    if (!shift) throw new ConflictException('No hay un turno abierto. Abre el turno para continuar.');
    return shift;
  }

  /**
   * Bloquea la fila del turno abierto dentro de una transacción.
   * Serializa la asignación de números de orden entre cajas simultáneas.
   */
  async lockOpen(manager: EntityManager): Promise<Shift> {
    const shift = await manager.findOne(Shift, {
      where: { tenantId: tenantId(), status: ShiftStatus.Abierto },
      lock: { mode: 'pessimistic_write' },
    });
    if (!shift) throw new ConflictException('No hay un turno abierto. Abre el turno para continuar.');
    return shift;
  }

  async open(dto: OpenShiftDto, user: AuthenticatedUser): Promise<Shift> {
    if (await this.findOpen()) throw new DomainError('Ya hay un turno abierto');
    if (dto.supplyCounts?.length) await this.inventory.restock({ counts: dto.supplyCounts }, user.id);
    // El índice único parcial de la BD evita dos turnos abiertos por empresa aunque lleguen dos peticiones a la vez.
    return this.shifts.save(
      this.shifts.create({ tenantId: tenantId(), openingCash: dto.openingCash, openedBy: user.id, status: ShiftStatus.Abierto }),
    );
  }

  /** Cierra el turno guardando la foto del corte y el texto para WhatsApp. */
  async close(dto: CloseShiftDto, user: AuthenticatedUser) {
    const shift = await this.getOpenOrFail();
    const countedCash = dto.countedCash ?? null;
    const [report, summary] = await Promise.all([
      this.reports.getShiftReport(shift.id, countedCash),
      this.reports.getWhatsAppSummary(shift.id, countedCash),
    ]);

    Object.assign(shift, {
      status: ShiftStatus.Cerrado,
      closedAt: new Date(),
      closedBy: user.id,
      countedCash,
      summary: { ...report, whatsappText: summary.text },
    });
    const closed = await this.shifts.save(shift);
    return { shift: closed, report, whatsapp: summary };
  }

  history(limit = 30): Promise<Shift[]> {
    return this.shifts.find({
      where: { tenantId: tenantId(), status: ShiftStatus.Cerrado },
      order: { openedAt: 'DESC' },
      take: Math.min(limit, 100),
    });
  }
}
