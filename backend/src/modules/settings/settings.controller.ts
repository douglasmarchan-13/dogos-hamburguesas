import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Ajustes')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Ajustes de la empresa, con el logo que le asignó el superadmin (solo lectura aquí). */
  @Get()
  async get() {
    const [settings, logo] = await Promise.all([this.settings.get(), this.settings.logo()]);
    return { ...settings, logo };
  }

  @Roles(UserRole.Gerente)
  @Patch()
  async update(@Body() dto: UpdateSettingsDto) {
    const settings = await this.settings.update(dto);
    return { ...settings, logo: await this.settings.logo() };
  }
}
