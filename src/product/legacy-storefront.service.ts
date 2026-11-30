import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { WholesaleCatalogService } from '../wholesale/wholesale-catalog.service';

@Injectable()
export class LegacyStorefrontService {
  constructor(private readonly db: DataSource, private readonly catalog: WholesaleCatalogService) {}

  private async storefront(body: any) {
    const predicates = ['s.is_deleted=0', 'v.is_deleted=0', "v.status='ACTIVE'"];
    const values = [];
    for (const [key, column] of [['shop_id', 's.id'], ['vendor_id', 'v.id']]) {
      if (body[key] === undefined || body[key] === null) continue;
      const id = Number(body[key]);
      if (!Number.isSafeInteger(id) || id < 1) throw new BadRequestException('Invalid storefront');
      predicates.push(column + '=?');
      values.push(id);
    }
    if (body.slug) {
      predicates.push('s.slug=?');
      values.push(body.slug);
    }
    if (!values.length) throw new BadRequestException('Storefront is required');
    const [shop] = await this.db.query('SELECT s.id FROM shops s JOIN vendors v ON v.id=s.vendorId WHERE ' + predicates.join(' AND '), values);
    if (!shop) throw new NotFoundException('Shop unavailable');
    return shop.id;
  }

  private legacyProduct(item: any) {
    return {
      ...item, name: item.title, thumbnail: item.images[0] ?? null,
      product_images: item.images.map(name => ({ name })), unit_price: item.sellingPrice,
      current_stock: item.stock, price_currency: item.currency,
      product_attribute_combination: item.variants.map(v => ({ ...v, price: v.sellingPrice })),
    };
  }

  async list(body: any) {
    const shopId = await this.storefront(body);
    const result = await this.catalog.read(shopId, {
      page: body.page, limit: body.limit, q: body.name, categoryId: body.category_id,
    }, true);
    return { data: result.items.map(item => this.legacyProduct(item)), total: result.total,
      currentPage: result.page, totalPages: Math.ceil(result.total / result.limit), shuffleSeed: null };
  }

  async detail(body: any) {
    if (typeof body.product_id !== 'string' || !body.product_id) throw new BadRequestException('Product ID is required');
    const shopId = await this.storefront(body);
    return this.legacyProduct(await this.catalog.read(shopId, {}, true, undefined, body.product_id));
  }
}
