import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseBoolPipe, ParseUUIDPipe, Patch, Post, Query, DefaultValuePipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { CatalogService } from './catalog.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateIngredientDto, UpdateIngredientDto } from './dto/ingredient.dto';
import { CreateProductDto, UpdateExtraDto, UpdateProductDto } from './dto/product.dto';

@ApiTags('Catálogo')
@ApiBearerAuth()
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  /** Menú completo para el punto de venta: categorías, productos activos, extras y opciones de preparación. */
  @Get('menu')
  menu() {
    return this.catalog.getMenu();
  }

  @Get('categories')
  findCategories() {
    return this.catalog.findCategories();
  }

  @Roles(UserRole.Gerente)
  @Post('categories')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.catalog.createCategory(dto);
  }

  @Roles(UserRole.Gerente)
  @Patch('categories/:id')
  updateCategory(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.catalog.updateCategory(id, dto);
  }

  @Roles(UserRole.Gerente)
  @Delete('categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeCategory(@Param('id') id: string) {
    return this.catalog.removeCategory(id);
  }

  @Get('ingredients')
  findIngredients() {
    return this.catalog.findIngredients();
  }

  @Roles(UserRole.Gerente)
  @Post('ingredients')
  createIngredient(@Body() dto: CreateIngredientDto) {
    return this.catalog.createIngredient(dto);
  }

  @Roles(UserRole.Gerente)
  @Patch('ingredients/:id')
  updateIngredient(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateIngredientDto) {
    return this.catalog.updateIngredient(id, dto);
  }

  @Roles(UserRole.Gerente)
  @Delete('ingredients/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeIngredient(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.removeIngredient(id);
  }

  @Get('products')
  findProducts(@Query('includeInactive', new DefaultValuePipe(false), ParseBoolPipe) includeInactive: boolean) {
    return this.catalog.findProducts(includeInactive);
  }

  @Get('products/:id')
  findProduct(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.findProduct(id);
  }

  @Roles(UserRole.Gerente)
  @Post('products')
  createProduct(@Body() dto: CreateProductDto) {
    return this.catalog.createProduct(dto);
  }

  @Roles(UserRole.Gerente)
  @Patch('products/:id')
  updateProduct(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.catalog.updateProduct(id, dto);
  }

  @Roles(UserRole.Gerente)
  @Delete('products/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeProduct(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.removeProduct(id);
  }

  @Get('extras')
  findExtras() {
    return this.catalog.findExtras();
  }

  @Roles(UserRole.Gerente)
  @Patch('extras/:id')
  updateExtra(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateExtraDto) {
    return this.catalog.updateExtra(id, dto);
  }
}
