import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain.error';
import { tenantId } from '../../common/tenancy/tenant-context';
import { Supply } from '../inventory/entities/supply.entity';
import { ONION_STYLES } from './domain/customization';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateIngredientDto, UpdateIngredientDto } from './dto/ingredient.dto';
import { CreateProductDto, UpdateExtraDto, UpdateProductDto } from './dto/product.dto';
import { CategorySupply } from './entities/category-supply.entity';
import { Category } from './entities/category.entity';
import { ComboSlot } from './entities/combo-slot.entity';
import { Extra } from './entities/extra.entity';
import { Ingredient } from './entities/ingredient.entity';
import { ProductIngredient } from './entities/product-ingredient.entity';
import { ProductOption } from './entities/product-option.entity';
import { ProductSupply } from './entities/product-supply.entity';
import { Product } from './entities/product.entity';

type CategoryWithSupplies = Category & { supplies: { supplyId: string; quantity: number }[] };

const PRODUCT_RELATIONS = { options: true, supplies: { supply: true }, ingredients: { ingredient: true }, slots: true } as const;

/** Los espacios del combo en su orden. */
const sortSlots = <T extends Product | null>(product: T): T => {
  product?.slots?.sort((a, b) => a.sortOrder - b.sortOrder);
  return product;
};

/** "Tortas Ahogadas" -> "tortas-ahogadas" */
const slugify = (text: string, max: number) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, max)
    .replace(/-$/, '');

/** Todas las consultas se limitan a la empresa del usuario (tenantId()). */
@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(CategorySupply) private readonly categorySupplies: Repository<CategorySupply>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(Extra) private readonly extras: Repository<Extra>,
    @InjectRepository(Ingredient) private readonly ingredients: Repository<Ingredient>,
    private readonly dataSource: DataSource,
  ) {}

  /** Todo lo que necesita la pantalla de venta en una sola llamada. */
  async getMenu() {
    const tenant = tenantId();
    const [categories, products, extras, ingredients] = await Promise.all([
      this.findCategories(),
      this.products.find({
        where: { tenantId: tenant, active: true },
        relations: PRODUCT_RELATIONS,
        order: { categoryId: 'ASC', sortOrder: 'ASC' },
      }),
      this.extras.find({ where: { tenantId: tenant, active: true }, order: { sortOrder: 'ASC' } }),
      this.findIngredients(),
    ]);
    return {
      categories,
      products: products.map(sortSlots),
      extras,
      ingredients,
      customization: { onionStyles: ONION_STYLES },
    };
  }

  async findProducts(includeInactive = false): Promise<Product[]> {
    const tenant = tenantId();
    const products = await this.products.find({
      where: includeInactive ? { tenantId: tenant } : { tenantId: tenant, active: true },
      relations: PRODUCT_RELATIONS,
      order: { categoryId: 'ASC', sortOrder: 'ASC' },
    });
    return products.map(sortSlots);
  }

  async findProduct(id: string): Promise<Product> {
    const product = await this.products.findOne({ where: { id, tenantId: tenantId() }, relations: PRODUCT_RELATIONS });
    if (!product) throw new NotFoundException('Producto no encontrado');
    return sortSlots(product);
  }

  /**
   * Un combo (producto con espacios) no lleva ingredientes ni agregados propios: esos van en cada parte.
   * Tampoco se le exigen los insumos obligatorios de su categoría (descuenta los de cada parte).
   */
  async createProduct(dto: CreateProductDto): Promise<Product> {
    const tenant = tenantId();
    const isCombo = (dto.slots?.length ?? 0) > 0;
    const id = await this.dataSource.transaction(async (manager) => {
      await this.assertCategory(manager, tenant, dto.categoryId);
      if (!isCombo) await this.assertRequiredSupplies(manager, tenant, dto.categoryId, dto.supplies ?? []);
      const { options, supplies, ingredients, slots, ...data } = dto;
      if (isCombo) data.kind = null;
      const product = await manager.save(Product, manager.create(Product, { ...data, tenantId: tenant, code: data.code.toLowerCase() }));
      await this.replaceChildren(manager, tenant, product.id, options, supplies, isCombo ? [] : ingredients, slots);
      return product.id;
    });
    return this.findProduct(id);
  }

  async updateProduct(id: string, dto: UpdateProductDto): Promise<Product> {
    const tenant = tenantId();
    const current = await this.findProduct(id);
    const isCombo = dto.slots ? dto.slots.length > 0 : current.slots.length > 0;
    await this.dataSource.transaction(async (manager) => {
      if (dto.categoryId) await this.assertCategory(manager, tenant, dto.categoryId);
      // Al cambiar de categoría, el producto debe llevar los insumos obligatorios de la nueva.
      // Los productos que ya existían en su categoría no se bloquean (ej. una burger de pollo sin carne de res).
      if (!isCombo && dto.categoryId && dto.categoryId !== current.categoryId) {
        await this.assertRequiredSupplies(manager, tenant, dto.categoryId, dto.supplies ?? current.supplies);
      }
      const { options, supplies, ingredients, slots, ...data } = dto;
      if (isCombo) data.kind = null;
      if (Object.keys(data).length) await manager.update(Product, { id, tenantId: tenant }, data);
      await this.replaceChildren(manager, tenant, id, options, supplies, isCombo ? [] : ingredients, slots);
    });
    return this.findProduct(id);
  }

  /** Borra el producto; el historial de ventas conserva nombre y precio. */
  async removeProduct(id: string): Promise<void> {
    const product = await this.findProduct(id);
    await this.products.delete({ id, tenantId: product.tenantId });
  }

  // ---------- Categorías ----------

  /** Categorías con sus insumos obligatorios: [{ id, name, emoji, sortOrder, supplies: [{ supplyId, quantity }] }]. */
  async findCategories(): Promise<CategoryWithSupplies[]> {
    const tenant = tenantId();
    const [categories, defaults] = await Promise.all([
      this.categories.find({ where: { tenantId: tenant }, order: { sortOrder: 'ASC' } }),
      this.categorySupplies.findBy({ tenantId: tenant }),
    ]);
    return categories.map((c) => ({
      ...c,
      supplies: defaults.filter((d) => d.categoryId === c.id).map(({ supplyId, quantity }) => ({ supplyId, quantity })),
    }));
  }

  private async findCategory(id: string): Promise<CategoryWithSupplies> {
    const category = (await this.findCategories()).find((c) => c.id === id);
    if (!category) throw new NotFoundException('Categoría no encontrada');
    return category;
  }

  /** El id se arma a partir del nombre ("Tortas Ahogadas" -> "tortas-ahogadas") y no cambia después. */
  async createCategory(dto: CreateCategoryDto): Promise<CategoryWithSupplies> {
    const tenant = tenantId();
    const name = dto.name.trim();
    if (!name) throw new DomainError('El nombre de la categoría es obligatorio');
    const existing = await this.categories.find({ where: { tenantId: tenant } });
    if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      throw new DomainError(`Ya existe la categoría "${name}"`);
    }
    const base = slugify(name, 26) || 'categoria';
    let id = base;
    for (let n = 2; existing.some((c) => c.id === id); n++) id = `${base}-${n}`;
    const sortOrder = dto.sortOrder ?? Math.max(0, ...existing.map((c) => c.sortOrder)) + 1;
    await this.dataSource.transaction(async (manager) => {
      await manager.insert(Category, { tenantId: tenant, id, name, emoji: dto.emoji ?? '', sortOrder });
      await this.replaceCategorySupplies(manager, tenant, id, dto.supplies);
    });
    return this.findCategory(id);
  }

  async updateCategory(id: string, dto: UpdateCategoryDto): Promise<CategoryWithSupplies> {
    const tenant = tenantId();
    const category = await this.categories.findOneBy({ tenantId: tenant, id });
    if (!category) throw new NotFoundException('Categoría no encontrada');
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new DomainError('El nombre de la categoría es obligatorio');
      const all = await this.categories.findBy({ tenantId: tenant });
      if (all.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) throw new DomainError(`Ya existe la categoría "${name}"`);
      category.name = name;
    }
    if (dto.emoji !== undefined) category.emoji = dto.emoji;
    if (dto.sortOrder !== undefined) category.sortOrder = dto.sortOrder;
    await this.dataSource.transaction(async (manager) => {
      await manager.save(Category, category);
      await this.replaceCategorySupplies(manager, tenant, id, dto.supplies);
    });
    return this.findCategory(id);
  }

  /** Solo se borra si ningún producto la usa (activo u oculto). Sus insumos obligatorios se borran en cascada. */
  async removeCategory(id: string): Promise<void> {
    const tenant = tenantId();
    if (!(await this.categories.existsBy({ tenantId: tenant, id }))) throw new NotFoundException('Categoría no encontrada');
    const used = await this.products.countBy({ tenantId: tenant, categoryId: id });
    if (used) {
      throw new DomainError(`La categoría tiene ${used} producto(s). Muévelos a otra categoría o elimínalos primero.`);
    }
    const inCombos = await this.dataSource.getRepository(ComboSlot).countBy({ tenantId: tenant, categoryId: id });
    if (inCombos) {
      throw new DomainError(`La categoría se usa en ${inCombos} espacio(s) de combo. Cámbialos primero.`);
    }
    await this.categories.delete({ tenantId: tenant, id });
  }

  /** Reemplaza los insumos obligatorios solo si vienen en el DTO. Deben ser insumos de la misma empresa. */
  private async replaceCategorySupplies(
    manager: EntityManager,
    tenant: string,
    categoryId: string,
    supplies?: CreateCategoryDto['supplies'],
  ): Promise<void> {
    if (!supplies) return;
    const ids = supplies.map((s) => s.supplyId);
    if (new Set(ids).size !== ids.length) throw new DomainError('Hay insumos repetidos en la categoría');
    if (ids.length && (await manager.countBy(Supply, { id: In(ids), tenantId: tenant })) !== ids.length) {
      throw new DomainError('Uno o más insumos de la categoría no existen');
    }
    await manager.delete(CategorySupply, { tenantId: tenant, categoryId });
    if (supplies.length) {
      await manager.insert(CategorySupply, supplies.map((s) => ({ tenantId: tenant, categoryId, supplyId: s.supplyId, quantity: s.quantity })));
    }
  }

  /** Productos nuevos o que cambian de categoría: la receta debe incluir los insumos obligatorios de su categoría (al menos la cantidad indicada). */
  private async assertRequiredSupplies(
    manager: EntityManager,
    tenant: string,
    categoryId: string,
    supplies: { supplyId: string; quantity: number }[],
  ): Promise<void> {
    const required = await manager.find(CategorySupply, { where: { tenantId: tenant, categoryId } });
    if (!required.length) return;
    const missing = required.filter((r) => (supplies.find((s) => s.supplyId === r.supplyId)?.quantity ?? 0) < r.quantity);
    if (missing.length) {
      const names = (await manager.findBy(Supply, { id: In(missing.map((m) => m.supplyId)) })).map((s) => s.name);
      throw new DomainError(`Los productos de esta categoría deben llevar: ${names.join(', ')}`);
    }
  }

  // ---------- Ingredientes (sin costo) ----------

  findIngredients(): Promise<Ingredient[]> {
    return this.ingredients.find({ where: { tenantId: tenantId() }, order: { sortOrder: 'ASC', name: 'ASC' } });
  }

  /** El código se arma a partir del nombre ("Queso Oaxaca" -> "queso-oaxaca") y no cambia al renombrar. */
  async createIngredient(dto: CreateIngredientDto): Promise<Ingredient> {
    const tenant = tenantId();
    const name = dto.name.trim();
    if (!name) throw new DomainError('El nombre del ingrediente es obligatorio');
    const existing = await this.ingredients.findBy({ tenantId: tenant });
    if (existing.some((i) => i.name.toLowerCase() === name.toLowerCase())) throw new DomainError(`Ya existe el ingrediente "${name}"`);
    const base = slugify(name, 36) || 'ingrediente';
    let code = base;
    for (let n = 2; existing.some((i) => i.code === code); n++) code = `${base}-${n}`;
    const sortOrder = dto.sortOrder ?? Math.max(0, ...existing.map((i) => i.sortOrder)) + 1;
    return this.ingredients.save(this.ingredients.create({ tenantId: tenant, code, name, sortOrder }));
  }

  async updateIngredient(id: string, dto: UpdateIngredientDto): Promise<Ingredient> {
    const tenant = tenantId();
    const ingredient = await this.ingredients.findOneBy({ id, tenantId: tenant });
    if (!ingredient) throw new NotFoundException('Ingrediente no encontrado');
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new DomainError('El nombre del ingrediente es obligatorio');
      const all = await this.ingredients.findBy({ tenantId: tenant });
      if (all.some((i) => i.id !== id && i.name.toLowerCase() === name.toLowerCase())) throw new DomainError(`Ya existe el ingrediente "${name}"`);
      ingredient.name = name;
    }
    if (dto.sortOrder !== undefined) ingredient.sortOrder = dto.sortOrder;
    return this.ingredients.save(ingredient);
  }

  /** Lo quita también de los productos que lo usan. Las órdenes ya hechas conservan sus notas. */
  async removeIngredient(id: string): Promise<void> {
    const tenant = tenantId();
    if (!(await this.ingredients.existsBy({ id, tenantId: tenant }))) throw new NotFoundException('Ingrediente no encontrado');
    await this.ingredients.delete({ id, tenantId: tenant });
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
    ingredients?: CreateProductDto['ingredients'],
    slots?: CreateProductDto['slots'],
  ): Promise<void> {
    if (slots) {
      const categoryIds = [...new Set(slots.map((s) => s.categoryId))];
      const found = await manager.countBy(Category, { tenantId: tenant, id: In(categoryIds) });
      if (found !== categoryIds.length) throw new DomainError('Uno o más espacios del combo usan una categoría que no existe');
      const allowedIds = [...new Set(slots.flatMap((s) => s.productIds ?? []))];
      if (allowedIds.includes(productId)) throw new DomainError('Un combo no puede incluirse a sí mismo');
      if (allowedIds.length) {
        const allowed = await manager.find(Product, { where: { id: In(allowedIds), tenantId: tenant }, relations: { slots: true } });
        if (allowed.length !== allowedIds.length) throw new DomainError('Uno o más productos del combo no existen');
        const combo = allowed.find((p) => p.slots.length);
        if (combo) throw new DomainError(`"${combo.name}" es un combo y no puede ir dentro de otro combo`);
        for (const slot of slots) {
          const wrong = allowed.find((p) => slot.productIds?.includes(p.id) && p.categoryId !== slot.categoryId);
          if (wrong) throw new DomainError(`"${wrong.name}" no es de la categoría elegida para "${slot.label}"`);
        }
      }
      await manager.delete(ComboSlot, { productId });
      if (slots.length) {
        await manager.insert(ComboSlot, slots.map((s, n) => ({
          tenantId: tenant, productId, label: s.label.trim(), categoryId: s.categoryId, productIds: [...new Set(s.productIds ?? [])], sortOrder: n,
        })));
      }
    }
    if (ingredients) {
      const ids = ingredients.map((i) => i.ingredientId);
      if (new Set(ids).size !== ids.length) throw new DomainError('Hay ingredientes repetidos');
      if (ids.length && (await manager.countBy(Ingredient, { id: In(ids), tenantId: tenant })) !== ids.length) {
        throw new DomainError('Uno o más ingredientes no existen');
      }
      await manager.delete(ProductIngredient, { productId });
      if (ingredients.length) {
        await manager.insert(ProductIngredient, ingredients.map((i, n) => ({ productId, ingredientId: i.ingredientId, included: i.included, sortOrder: n })));
      }
    }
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
