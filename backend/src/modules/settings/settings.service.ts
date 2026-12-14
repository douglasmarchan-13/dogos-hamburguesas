import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain.error';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { Settings } from './entities/settings.entity';

const SETTINGS_ID = 1;

@Injectable()
export class SettingsService {
  constructor(@InjectRepository(Settings) private readonly settings: Repository<Settings>) {}

  async get(): Promise<Settings> {
    const current = await this.settings.findOneBy({ id: SETTINGS_ID });
    if (current) return current;
    // Si el seed no se ejecutó, crea la fila con valores por defecto.
    await this.settings.insert({ id: SETTINGS_ID });
    return this.settings.findOneByOrFail({ id: SETTINGS_ID });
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
