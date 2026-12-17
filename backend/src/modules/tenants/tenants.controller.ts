import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { CreateManagerDto, CreateTenantDto, UpdateManagerDto, UpdateTenantDto } from './dto/tenant.dto';
import { TenantsService } from './tenants.service';

/** Panel del superadministrador: alta de empresas y de sus gerentes. */
@ApiTags('Empresas (superadmin)')
@ApiBearerAuth()
@Roles(UserRole.SuperAdmin)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  /** Empresas con número de usuarios, gerentes, productos y última venta. */
  @Get()
  findAll() {
    return this.tenants.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenants.findOne(id);
  }

  /** Crea la empresa, sus datos base y su primer gerente. */
  @Post()
  create(@Body() dto: CreateTenantDto) {
    return this.tenants.create(dto);
  }

  /** Edita datos de la empresa o la activa / desactiva. */
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTenantDto) {
    return this.tenants.update(id, dto);
  }

  @Get(':id/managers')
  managers(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenants.findManagers(id);
  }

  @Post(':id/managers')
  addManager(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateManagerDto) {
    return this.tenants.addManager(id, dto);
  }

  @Patch(':id/managers/:userId')
  updateManager(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateManagerDto,
  ) {
    return this.tenants.updateManager(id, userId, dto);
  }
}
