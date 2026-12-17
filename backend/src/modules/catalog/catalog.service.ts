import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain.error';
import { tenantId } from '../../common/tenancy/tenant-context';
import { Supply } from '../inventory/entities/supply.entity';
import { ONION_STYLES, SAUCES, VEGGIES } from './domain/customization';
import { CreateProductDto, UpdateExtraDto, UpdateProductDto } from './dto/product.dto';
import { Category } from './entities/category.entity';
import { Extra } from './entities/extra.entity';
import { ProductOption } from './entities/product-option.entity';
import { ProductSupply } from './entities/product-supply.entity';
import { Product } from './entities/product.entity';

const PRODUCT_RELATIONS = { options: true, supplies: { supply: true } } as const;

/** Todas las consultas se limitan a la empresa del usuario (tenantId()). */
@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(Extra) private readonly extras: Repository<Extra>,
    private readonly dataSource: DataSource,
  ) {}

  /** Todo lo que necesita la pantalla de venta en una sola llamada. */
  async getMenu() {
    const tenant = tenantId();
    const [categories, products, extras] = await Promise.all([
      this.categories.find({ where: { tenantId: tenant }, order: { sortOrder: 'ASC' } }),
      this.products.find({
        where: { tenantId: tenant, active: true },
        relations: PRODUCT_RELATIONS,
        order: { categoryId: 'ASC', sortOrder: 'ASC' },
      }),
      this.extras.find({ where: { tenantId: tenant, active: true }, order: { sortOrder: 'ASC' } }),
    ]);
    return {
      categories,
      products,
      extras,
      customization: { veggies: VEGGIES, sauces: SAUCES, onionStyles: ONION_STYLES },
    };
  }

  findProducts(includeInactive = false): Promise<Product[]> {
    const tenant = tenantId();
    return this.products.find({
      where: includeInactive ? { tenantId: tenant } : { tenantId: tenant, active: true },
      relations: PRODUCT_RELATIONS,
      order: { categoryId: 'ASC', sortOrder: 'ASC' },
    });
  }

  async findProduct(id: string): Promise<Product> {
    const product = await this.products.findOne({ where: { id, tenantId: tenantId() }, relations: PRODUCT_RELATIONS });
    if (!product) throw new NotFoundException('Producto no encontrado');
    return product;
  }

  async createProduct(dto: CreateProductDto): Promise<Product> {
    const tenant = tenantId();
    const id = await this.dataSource.transaction(async (manager) => {
      await this.assertCategory(manager, tenant, dto.categoryId);
      const { options, supplies, ...data } = dto;
      const product = await manager.save(Product, manager.create(Product, { ...data, tenantId: tenant, code: data.code.toLowerCase() }));
      await this.replaceChildren(manager, tenant, product.id, options, supplies);
      return product.id;
    });
    return this.findProduct(id);
  }

  async updateProduct(id: string, dto: UpdateProductDto): Promise<Product> {
    const tenant = tenantId();
    await this.findProduct(id);
    await this.dataSource.transaction(async (manager) => {
      if (dto.categoryId) await this.assertCategory(manager, tenant, dto.categoryId);
      const { options, supplies, ...data } = dto;
      if (Object.keys(data).length) await manager.update(Product, { id, tenantId: tenant }, data);
      await this.replaceChildren(manager, tenant, id, options, supplies);
    });
    return this.findProduct(id);
  }

  /** Borra el producto; el historial de ventas conserva nombre y precio. */
  async removeProduct(id: string): Promise<void> {
    const product = await this.findProduct(id);
    await this.products.delete({ id, tenantId: product.tenantId });
  }

  findExtras(): Promise<Extra[]> {
    return this.extras.find({ where: { tenantId: tenantId() }, order: { sortOrder: 'ASC' } });
  }

  async updateExtra(id: string, dto: UpdateExtraDto): Promise<Extra> {
    const extra = await this.extras.findOneBy({ id, tenantId: tenantId() });
    if (!extra) throw new NotFoundException('Agregado no encontrado');
    return this.extras.save({ ...extra, ...dto });
  }

  private async assertCategory(manager: EntityManager, tenant: string, categoryId: string): Promise<void> {
    if (!(await manager.existsBy(Category, { tenantId: tenant, id: categoryId }))) {
      throw new DomainError(`La categoría "${categoryId}" no existe`);
    }
  }

  /** Reemplaza opciones y receta solo si vienen en el DTO. Los insumos deben ser de la misma empresa. */
  private async replaceChildren(
    manager: EntityManager,
    tenant: string,
    productId: string,
    options?: CreateProductDto['options'],
    supplies?: CreateProductDto['supplies'],
  ): Promise<void> {
    if (options) {
      const codes = options.map((o) => o.code);
      if (new Set(codes).size !== codes.length) throw new DomainError('Hay opciones repetidas');
      await manager.delete(ProductOption, { productId });
      if (options.length) await manager.insert(ProductOption, options.map((o) => ({ ...o, productId })));
    }
    if (supplies) {
      const ids = supplies.map((s) => s.supplyId);
      if (new Set(ids).size !== ids.length) throw new DomainError('Hay insumos repetidos en la receta');
      if (ids.length && (await manager.countBy(Supply, { id: In(ids), tenantId: tenant })) !== ids.length) {
        throw new DomainError('Uno o más insumos de la receta no existen');
      }
      await manager.delete(ProductSupply, { productId });
      if (supplies.length) await manager.insert(ProductSupply, supplies.map((s) => ({ ...s, productId })));
    }
  }
}
