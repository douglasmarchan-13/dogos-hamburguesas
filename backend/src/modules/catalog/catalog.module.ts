import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { CategorySupply } from './entities/category-supply.entity';
import { ComboSlot } from './entities/combo-slot.entity';
import { Category } from './entities/category.entity';
import { Extra } from './entities/extra.entity';
import { Ingredient } from './entities/ingredient.entity';
import { ProductIngredient } from './entities/product-ingredient.entity';
import { ProductOption } from './entities/product-option.entity';
import { ProductSupply } from './entities/product-supply.entity';
import { Product } from './entities/product.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Category, CategorySupply, Ingredient, Product, ProductOption, ProductSupply, ProductIngredient, ComboSlot, Extra])],
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
