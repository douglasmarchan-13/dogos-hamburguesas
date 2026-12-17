import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain.error';
import { tenantId } from '../../common/tenancy/tenant-context';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { Settings } from './entities/settings.entity';

@Injectable()
export class SettingsService {
  constructor(@InjectRepository(Settings) private readonly settings: Repository<Settings>) {}

  /** Ajustes de la empresa actual. */
  async get(): Promise<Settings> {
    const tenant = tenantId();
    const current = await this.settings.findOneBy({ tenantId: tenant });
    if (current) return current;
    // Si la empresa no tiene fila de ajustes, se crea con valores por defecto.
    await this.settings.createQueryBuilder().insert().values({ tenantId: tenant }).orIgnore().execute();
    return this.settings.findOneByOrFail({ tenantId: tenant });
  }

  async update(dto: UpdateSettingsDto): Promise<Settings> {
    const current = await this.get();
    const next = { ...current, ...dto };
    if (next.redMinutes <= next.yellowMinutes) {
      throw new DomainError('Los minutos para rojo deben ser mayores que los de amarillo');
    }
    await this.settings.save(next);
    return this.get();
  }
}
