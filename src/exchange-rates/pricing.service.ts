import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { createHash } from 'crypto';
import { Product } from '../product/entities/product.entity';
import { ProductAttributeCombination } from '../product-attribute-combination/entities/product-attribute-combination.entity';
import { Shop } from '../shop/entities/shop.entity';
import { ExchangeRateSet } from './exchange-rate-set.entity';
import { ExchangeRatesService } from './exchange-rates.service';
import { D, roundMoney } from './money';
import { priceLine } from './pricing';

@Injectable()
export class PricingService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly ratesService: ExchangeRatesService,
  ) {}
  async quote(
    input: {
      shop_slug: string;
      product: Array<{
        product_id: string;
        variation_id?: number;
        qty: number;
      }>;
      shipping_method?: string;
    },
    manager?: EntityManager,
  ) {
    if (typeof input.shop_slug !== 'string' || !input.shop_slug.trim() || input.shop_slug.length > 255)
      throw new BadRequestException('Shop slug is required.');
    if (
      !Array.isArray(input.product) ||
      !input.product.length ||
      input.product.length > 200
    )
      throw new BadRequestException('Select between 1 and 200 products.');
    if (
      input.shipping_method &&
      !['DELIVERY', 'PICK_UP'].includes(input.shipping_method)
    )
      throw new BadRequestException('Select a valid shipping method.');
    for (const item of input.product) {
      if (
        typeof item?.product_id !== 'string' ||
        !item.product_id ||
        item.product_id.length > 64 ||
        !Number.isSafeInteger(item.qty) ||
        item.qty < 1 ||
        (item.variation_id &&
          (!Number.isSafeInteger(item.variation_id) || item.variation_id < 0))
      )
        throw new BadRequestException('Invalid checkout item.');
    }
    const repo = manager?.getRepository(Product) || this.products;
    const db = manager || this.products.manager;
    const shop = await db.findOne(Shop, {
      where: { slug: input.shop_slug, is_deleted: false },
      ...(manager ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!shop) throw new BadRequestException('Shop not found.');
    const target = shop.display_currency || 'LKR';
    const saved = manager
      ? await manager.findOne(ExchangeRateSet, {
          where: { id: 1 },
          lock: { mode: 'pessimistic_read' },
        })
      : await this.ratesService.snapshot();
    const rates = { ...(saved?.rates || {}), LKR: '1' };
    const lines: (ReturnType<typeof priceLine> & { name: string; description: string; thumbnail: string })[] = [];
    const minimumTotals: string[] = [];
    const seen = new Set<string>();
    const quantities = new Map<string, number>();
    for (const item of [...input.product].sort((a, b) =>
      String(a.product_id).localeCompare(String(b.product_id)),
    )) {
      const key = `${item.product_id}:${item.variation_id || 0}`;
      if (seen.has(key)) throw new BadRequestException('Duplicate order item.');
      seen.add(key);
      const product = await repo.findOne({
        where: { id: item.product_id },
        ...(manager ? { lock: { mode: 'pessimistic_write' as const } } : {}),
      });
      if (
        !product ||
        product.is_deleted ||
        Number(product.status) !== 1 ||
        product.is_approved !== 'APPROVED' ||
        !product.is_buy_enabled
      )
        throw new BadRequestException(
          'Checkout must contain available products from one shop.',
        );
      const variation = item.variation_id
        ? await (
            manager?.getRepository(ProductAttributeCombination) ||
            this.products.manager.getRepository(ProductAttributeCombination)
          ).findOne({
            where: {
              id: item.variation_id,
              product: { id: product.id },
              is_deleted: 'N',
            },
            ...(manager
              ? { lock: { mode: 'pessimistic_write' as const } }
              : {}),
          })
        : null;
      if (item.variation_id && !variation)
        throw new BadRequestException(
          'Variation does not belong to this product.',
        );
      if (
        !Number.isSafeInteger(item.qty) ||
        item.qty < Math.max(1, product.minimum_order_qty || 1)
      )
        throw new BadRequestException('Invalid order quantity.');
      const productQuantity = (quantities.get(product.id) || 0) + item.qty;
      quantities.set(product.id, productQuantity);
      if (
        Number(product.current_stock) < productQuantity ||
        Number(variation?.stock ?? product.current_stock) < item.qty
      )
        throw new ConflictException('Insufficient stock.');
      const rows = await db.query(
        `SELECT l.title, l.description, l.images,
                COALESCE(l.selling_price, c.retail) AS base_price, c.wholesale AS base_floor,
                v.variant_id, COALESCE(p.selling_price, v.retail) AS variant_price,
                v.wholesale AS variant_floor
         FROM wholesale_listing l JOIN wholesale_catalog c ON c.product_id = l.product_id
         LEFT JOIN wholesale_variant v ON v.product_id = c.product_id
         LEFT JOIN wholesale_variant_price p ON p.shop_id = l.shop_id
           AND p.product_id = l.product_id AND p.variant_id = v.variant_id
         WHERE l.shop_id = ? AND l.product_id = ? AND l.published = 1
         ORDER BY v.variant_id${manager ? ' FOR UPDATE' : ''}`,
        [shop.id, product.id],
      );
      if (!rows.length) throw new BadRequestException('Product is not published in this shop.');
      const row = rows.find(row => (row.variant_id ?? null) === (variation?.id ?? null));
      if (!row) throw new BadRequestException('Select an available catalog variation.');
      const amount = variation ? row.variant_price : row.base_price;
      const floor = new D(variation ? row.variant_floor : row.base_floor);
      if (new D(amount).lt(floor) || floor.lt(0))
        throw new BadRequestException('The listing price is invalid.');
      const line = priceLine(
        { ...product, unit_price: amount, price_currency: 'LKR' },
        variation ? { ...variation, price: amount } : null,
        item.qty, target, rates, (input.shipping_method || 'DELIVERY') === 'DELIVERY',
      );
      const minimum = new D(roundMoney(floor.mul(line.rate), target)).mul(item.qty);
      if (new D(line.subtotal).minus(line.discount).lt(minimum))
        throw new BadRequestException('The discount exceeds the available price reduction.');
      minimumTotals.push(minimum.toString());
      const images = typeof row.images === 'string' ? JSON.parse(row.images) : row.images;
      lines.push({ ...line, name: row.title ?? product.name, description: row.description ?? product.description,
        thumbnail: images?.[0] ?? product.thumbnail });

    }
    const sum = (
      key: 'subtotal' | 'discount' | 'tax' | 'shipping' | 'processing_fee',
    ) => lines.reduce((total, line) => total.add(line[key]), new D(0));
    const groups = new Map<
      string,
      { currency: string; amount: string; converted: string }
    >();
    for (const line of lines) {
      const group = groups.get(line.source_currency) || {
        currency: line.source_currency,
        amount: '0',
        converted: '0',
      };
      group.amount = new D(group.amount).add(line.source_subtotal).toString();
      group.converted = new D(group.converted).add(line.subtotal).toString();
      groups.set(line.source_currency, group);
    }
    return {
      minimumTotals,
      shop_id: shop.id,
      currency: target,
      rate_version: saved?.version ?? 0,
      lines,
      groups: [...groups.values()],
      subtotal: roundMoney(sum('subtotal'), target),
      discount: roundMoney(sum('discount'), target),
      tax: roundMoney(sum('tax'), target),
      shipping: roundMoney(sum('shipping'), target),
      processing_fee: roundMoney(sum('processing_fee'), target),
      total: roundMoney(
        sum('subtotal')
          .minus(sum('discount'))
          .add(sum('tax'))
          .add(sum('shipping'))
          .add(sum('processing_fee')),
        target,
      ),
    };
  }
  token(quote: unknown) {
    return createHash('sha256').update(JSON.stringify(quote)).digest('hex');
  }
}
