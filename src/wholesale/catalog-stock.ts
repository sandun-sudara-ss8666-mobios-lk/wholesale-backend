import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Product } from '../product/entities/product.entity';
import { CatalogProduct } from './catalog.entity';

// Checkout and catalog edits lock the same row before changing inventory.
export async function lockCatalog(manager: EntityManager, id: string) {
  const catalog = await manager.findOne(CatalogProduct, {
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!catalog) throw new NotFoundException('Catalog product not found');
  return catalog;
}

export async function syncCatalogStock(
  manager: EntityManager,
  catalog: CatalogProduct,
) {
  await manager.update(
    Product,
    { catalog_product_id: catalog.id },
    { current_stock: catalog.stock },
  );
  for (const variant of catalog.variants) {
    await manager.query(
      'UPDATE product_attribute_combination v JOIN products p ON p.id = v.productId SET v.stock = ? WHERE p.catalog_product_id = ? AND v.variation = ?',
      [variant.stock, catalog.id, variant.name],
    );
  }
}

export async function changeCatalogStock(
  manager: EntityManager,
  product: Product,
  variationId: number | null,
  delta: number,
) {
  if (!Number.isSafeInteger(delta) || !delta)
    throw new BadRequestException('Invalid stock quantity');
  const catalog = await lockCatalog(manager, product.catalog_product_id);
  if (catalog.variants.length || variationId) {
    const combination = product.combination.find(
      (row) => row.id === variationId,
    );
    const variant = catalog.variants.find(
      (row) => row.name === combination?.variation,
    );
    if (!variant)
      throw new BadRequestException('Select a valid catalog variant');
    if (variant.stock + delta < 0)
      throw new ConflictException('Variant is out of stock');
    variant.stock += delta;
  }
  if (catalog.stock + delta < 0)
    throw new ConflictException('Product is out of stock');
  catalog.stock += delta;
  await manager.save(catalog);
  await syncCatalogStock(manager, catalog);
}
