import {
  checkStoreCapacity,
  lockSubscriptionShop,
} from '../subscription-plan/subscription-access';
import { event } from '../catalogue-reports/ledger';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Optional } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ProductSpecification } from '../product_specification/entities/product_specification.entity';
import { randomUUID } from 'crypto';
import {
  CatalogNotification,
  CatalogProduct,
  CatalogVariant,
} from './catalog.entity';
import { isSameCatalogProduct } from './catalog-duplicate';
import { lockCatalog, syncCatalogStock } from './catalog-stock';
import { Product } from '../product/entities/product.entity';
import { ProductImage } from '../product-image/entities/product-image.entity';
import { ProductAttributeCombination } from '../product-attribute-combination/entities/product-attribute-combination.entity';
import { AttributeValue } from '../attribute-value/entities/attribute-value.entity';
import { Attribute } from '../attribute/entities/attribute.entity';
import { Shop } from '../shop/entities/shop.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../mail/sms.service';
import { SmsCreditService } from '../sms-credit/sms-credit.service';

function amount(value: unknown, integer = false): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    (integer && !Number.isSafeInteger(value))
  ) {
    throw new BadRequestException('Invalid price or stock quantity');
  }
  return value;
}

function title(value: unknown) {
  if (typeof value !== 'string' || !value.trim() || value.length > 200)
    throw new BadRequestException('Invalid title');
  return value.trim();
}

function images(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== 'string' || !item || item.length > 255)
  ) {
    throw new BadRequestException('Invalid product images');
  }
  return [...new Set<string>(value)];
}

function variants(value: unknown): CatalogVariant[] {
  if (!Array.isArray(value))
    throw new BadRequestException('Invalid catalog variants');
  const rows = value.map((row) => ({
    name: title(row?.name),
    stock: amount(row?.stock, true),
  }));
  if (new Set(rows.map((row) => row.name.toLowerCase())).size !== rows.length)
    throw new BadRequestException('Duplicate variant name');
  return rows;
}

const masterStatus =
  "COALESCE(JSON_UNQUOTE(JSON_EXTRACT(c.details, '$.status')), '1')";

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(
    private readonly db: DataSource,
    @Optional() private readonly mailService?: MailService,
    @Optional() private readonly smsService?: SmsService,
    @Optional() private readonly smsCreditService?: SmsCreditService,
  ) {}

  async ownedShop(shopId: number, actor: any) {
    if (actor.roleType === 'sub-vendor') throw new ForbiddenException();
    const shop = await this.db.manager.findOne(Shop, {
      where: { id: shopId, is_deleted: false, vendor: { id: actor.id } },
    });
    if (!shop) throw new ForbiddenException('Shop access denied');
    return shop;
  }

  async write(
    body: any,
    id?: string,
    manager?: EntityManager,
    notifyVendors = true,
  ) {
    const transactionHost = manager ?? this.db;
    const saved = await transactionHost.transaction(async (tx) => {
      const row = id ? await lockCatalog(tx, id) : tx.create(CatalogProduct);
      const previousStock = row.stock || 0,
        previousWholesale = row.wholesale ?? null;
      const nextVariants = variants(body.variants ?? row.variants ?? []);
      if (id && (await tx.countBy(Product, { catalog_product_id: id }))) {
        if (
          row.variants.some(
            (old) => !nextVariants.some((v) => v.name === old.name),
          ) ||
          nextVariants.length !== row.variants.length
        ) {
          throw new BadRequestException(
            'Published variants must retain their names. Set stock to zero to retire a variant.',
          );
        }
      }
      row.title = title(body.title ?? row.title);
      if (body.details !== undefined) {
        if (
          !body.details ||
          typeof body.details !== 'object' ||
          Array.isArray(body.details)
        )
          throw new BadRequestException('Invalid product details');
        row.details = body.details;
      }
      if (body.status !== undefined) {
        if (body.status !== 0 && body.status !== 1)
          throw new BadRequestException('Invalid catalog status');
        row.details = { ...row.details, status: body.status };
      }
      if (body.shortDescription !== undefined) {
        if (typeof body.shortDescription !== 'string')
          throw new BadRequestException('Invalid short description');
        row.shortDescription = body.shortDescription;
      }
      row.description = body.description ?? row.description ?? '';
      if (typeof row.description !== 'string')
        throw new BadRequestException('Invalid description');
      row.images = images(body.images ?? row.images ?? []);
      row.wholesale = amount(body.wholesale ?? row.wholesale);
      row.retail = amount(body.retail ?? row.retail);
      row.variants = nextVariants;
      row.stock = nextVariants.length
        ? nextVariants.reduce((sum, v) => sum + v.stock, 0)
        : amount(body.stock ?? row.stock, true);
      row.categoryId = body.categoryId ?? row.categoryId ?? null;
      if (!id) {
        const sameTitleRows = await tx
          .createQueryBuilder(CatalogProduct, 'c')
          .where('LOWER(TRIM(c.title)) = LOWER(:title)', { title: row.title })
          .getMany();
        if (
          sameTitleRows.some((existing) => isSameCatalogProduct(existing, row))
        ) {
          throw new ConflictException(
            'A product with the same name and details already exists in the central catalog.',
          );
        }
      }
      await tx.save(row);
      if (row.stock !== previousStock || !id)
        await event(tx, id ? 'ADJUSTMENT' : 'RECEIPT', {
          catalogId: row.id,
          qty: row.stock - previousStock,
          before: previousStock,
          after: row.stock,
          reason: 'Catalogue inventory update',
        });
      if (row.wholesale !== previousWholesale)
        await event(tx, 'PRICE', {
          catalogId: row.id,
          before: previousWholesale,
          after: row.wholesale,
          reason: 'Catalogue price update',
        });
      if (id) await syncCatalogStock(tx, row);
      else
        await tx.query(
          'INSERT INTO wholesale_notification (vendorId, productId, productTitle) SELECT id, ?, ? FROM vendors',
          [row.id, row.title],
        );
      return row;
    });
    if (!id && !manager && notifyVendors) {
      await this.notifyVendorsOfNewProducts([saved]);
    }
    return saved;
  }

  async writeMany(products: any[]) {
    if (
      !Array.isArray(products) ||
      products.length === 0 ||
      products.length > 500
    )
      throw new BadRequestException(
        'Upload must include between 1 and 500 products',
      );
    const created: Array<{ index: number; product: CatalogProduct }> = [];
    const failed: Array<{ index: number; message: string; status: number }> =
      [];
    for (const [index, product] of products.entries()) {
      try {
        created.push({
          index,
          product: await this.write(product, undefined, undefined, false),
        });
      } catch (error) {
        failed.push({
          index,
          message: error?.message || 'Product could not be imported',
          status:
            typeof error?.getStatus === 'function' ? error.getStatus() : 500,
        });
      }
    }
    await this.notifyVendorsOfNewProducts(created.map((item) => item.product));
    return { created, failed };
  }

  private async notifyVendorsOfNewProducts(products: CatalogProduct[]) {
    if ((!this.mailService && !this.smsService) || products.length === 0)
      return;
    try {
      const vendors = await this.db.manager.find(Vendor, {
        select: { id: true, f_name: true, email: true, phone: true },
        where: { status: 'ACTIVE', is_deleted: false },
      });
      const notifications = await Promise.allSettled(
        vendors.flatMap((vendor) => {
          const sends: Promise<unknown>[] = [];
          const productDetails = products.map((product) => ({
            title: product.title,
            description: product.shortDescription || product.description,
            wholesale: product.wholesale,
            retail: product.retail,
            stock: product.stock,
          }));
          if (vendor.email && this.mailService) {
            sends.push(
              this.mailService.sendNewProductsEmail(
                { email: vendor.email, name: vendor.f_name || 'Vendor' },
                productDetails,
              ),
            );
          }
          if (vendor.phone && this.smsService) {
            const send = () => this.smsService!.sendNewProductsSms(vendor.phone, products.map(({ title }) => ({ title })));
            sends.push(this.smsCreditService
              ? this.smsCreditService.consume(vendor.id, `CATALOG:${products.map(product => product.id).join(',')}`, send).catch(error => {
                  this.logger.warn(`Chargeable catalog SMS skipped for vendor ${vendor.id}: ${error.message}`);
                  return { sent: false, reason: 'SMS_CREDIT_UNAVAILABLE' };
                })
              : send());
          }
          return sends;
        }),
      );
      const failures = notifications.filter(
        (result) => result.status === 'rejected',
      );
      if (!failures.length) return;
      this.logger.error(
        `Failed to send new catalog product notifications (${failures.length} of ${notifications.length} delivery attempts)`,
      );
    } catch (error) {
      this.logger.error(
        'Failed to load active vendors for catalog notifications',
        error?.stack,
      );
    }
  }

  /**
   * Removes a master catalog product and unpublishes/soft-deletes any adopted shop listings.
   */
  async remove(id: string) {
    return this.db.transaction(async (tx) => {
      const row = await lockCatalog(tx, id);
      await tx.update(
        Product,
        { catalog_product_id: id },
        { is_deleted: true, status: 0, catalog_product_id: null },
      );
      await tx.delete(CatalogNotification, { productId: id });
      await tx.delete(CatalogProduct, { id: row.id });
      return { id: row.id };
    });
  }

  async stats() {
    const [totals] = await this.db.query(`
      SELECT COUNT(*) AS totalProducts, COUNT(CASE WHEN ${masterStatus} <> '0' THEN 1 END) AS activeProducts,
             COUNT(CASE WHEN stock <= 20 THEN 1 END) AS lowOrOutOfStock,
             (SELECT COUNT(*) FROM products p
              JOIN wholesale_catalog source ON source.id = p.catalog_product_id
              JOIN shops shop ON shop.id = p.shopId AND shop.is_deleted = 0
              WHERE p.is_deleted = 0) AS totalStoreAdoptions
      FROM wholesale_catalog c
    `);
    return {
      totalProducts: Number(totals.totalProducts),
      activeProducts: Number(totals.activeProducts),
      lowOrOutOfStock: Number(totals.lowOrOutOfStock),
      totalStoreAdoptions: Number(totals.totalStoreAdoptions),
    };
  }

  private async unitsSold(ids: string[], shopId?: number) {
    const totals = new Map<string, { portal: number; shop: number }>();
    if (!ids.length) return totals;

    // Order lines reference the product snapshot, not the current shop listing.
    // Keep historical sales even if the listing is now unpublished or deleted.
    const sales = await this.db.query(
      `SELECT p.catalog_product_id AS catalogId,
              SUM(op.qty) AS portalUnitsSold,
              SUM(CASE WHEN COALESCE(o.shopId, ph.shopId) = ? THEN op.qty ELSE 0 END) AS shopUnitsSold
       FROM products p
       JOIN product_history ph ON ph.original_product_id = p.id
       JOIN orders_product op ON op.productId = ph.id
       JOIN orders o ON o.id = op.ordersId
       WHERE p.catalog_product_id IN (${ids.map(() => '?').join(', ')})
         AND o.status IN ('DELIVERED', 'HAND_OVER')
       GROUP BY p.catalog_product_id`,
      [shopId ?? null, ...ids],
    );
    for (const sale of sales) {
      totals.set(sale.catalogId, {
        portal: Number(sale.portalUnitsSold),
        shop: Number(sale.shopUnitsSold),
      });
    }
    return totals;
  }

  async list(query: any, shop?: Shop, vendorId?: number, productId?: string) {
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 24));
    const page = Math.max(1, Number(query.page) || 1);
    const qb = this.db.manager.createQueryBuilder(CatalogProduct, 'c');
    const vendor =
      shop && (await this.db.manager.findOneBy(Vendor, { id: vendorId }));
    if (productId || query.productId)
      qb.andWhere('c.id = :productId', {
        productId: productId || query.productId,
      });
    if (query.q || query.search)
      qb.andWhere('c.title LIKE :q', {
        q: '%' + (query.q || query.search) + '%',
      });
    if (query.categoryId)
      qb.andWhere('c.categoryId = :id', { id: query.categoryId });
    if (query.stockStatus === 'IN_STOCK') qb.andWhere('c.stock > 20');
    if (query.stockStatus === 'LOW_STOCK')
      qb.andWhere('c.stock BETWEEN 1 AND 20');
    if (query.stockStatus === 'OUT_OF_STOCK') qb.andWhere('c.stock = 0');
    if (!shop && query.status === 'DRAFT') qb.andWhere(`${masterStatus} = '0'`);
    if (!shop && query.status === 'ACTIVE')
      qb.andWhere(`${masterStatus} <> '0'`);
    if (query.newOnly === 'true' && vendor?.catalog_previous_login)
      qb.andWhere('c.createdAt > :since', {
        since: vendor.catalog_previous_login,
      });
    if (shop) {
      qb.leftJoin(
        Product,
        'p',
        'p.catalog_product_id = c.id AND p.shopId = :shopId AND p.is_deleted = 0',
        { shopId: shop.id },
      );
      qb.andWhere(`(${masterStatus} <> '0' OR p.id IS NOT NULL)`);
      if (query.listed === 'true') qb.andWhere('p.id IS NOT NULL');
      if (query.published === 'true') qb.andWhere('p.status = 1');
      if (query.published === 'false')
        qb.andWhere('(p.id IS NULL OR p.status = 0)');
    }
    if (query.sort === 'PRICE_ASC') qb.addOrderBy('c.wholesale', 'ASC');
    if (query.sort === 'PRICE_DESC') qb.addOrderBy('c.wholesale', 'DESC');
    if (query.sort === 'STOCK_DESC') qb.addOrderBy('c.stock', 'DESC');
    if (query.sort === 'titleAsc') qb.addOrderBy('c.title', 'ASC');
    if (!shop && query.sort === 'MOST_ADOPTED') {
      qb.addSelect(
        (subquery) =>
          subquery
            .select('COUNT(DISTINCT listingShop.id)')
            .from(Product, 'listing')
            .innerJoin(
              'listing.shop',
              'listingShop',
              'listingShop.is_deleted = 0',
            )
            .where(
              'listing.catalog_product_id = c.id AND listing.is_deleted = 0',
            ),
        'shop_count',
      ).addOrderBy('shop_count', 'DESC');
    }
    const [rows, total] = await qb
      .addOrderBy('c.createdAt', 'DESC')
      .addOrderBy('c.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    const ids = rows.map((row) => row.id);
    const sales = await this.unitsSold(ids, shop?.id);
    const counts =
      !shop && rows.length
        ? await this.db.manager
            .createQueryBuilder(Product, 'listing')
            .innerJoin('listing.shop', 'shop', 'shop.is_deleted = 0')
            .select('listing.catalog_product_id', 'sourceId')
            .addSelect('COUNT(DISTINCT shop.id)', 'shopCount')
            .where('listing.catalog_product_id IN (:...ids)', { ids })
            .andWhere('listing.is_deleted = 0')
            .groupBy('listing.catalog_product_id')
            .getRawMany()
        : [];
    const shopCounts = new Map(
      counts.map((count) => [count.sourceId, Number(count.shopCount)]),
    );
    const listings =
      shop && rows.length
        ? await this.db.manager
            .createQueryBuilder(Product, 'listing')
            .addSelect('listing.catalog_details')
            .leftJoinAndSelect('listing.image', 'photo')
            .where('listing.catalog_product_id IN (:...ids)', { ids })
            .andWhere('listing.shopId = :shopId AND listing.is_deleted = 0', {
              shopId: shop.id,
            })
            .orderBy('photo.id', 'ASC')
            .getMany()
        : [];
    const bySource = new Map(
      listings.map((product) => [product.catalog_product_id, product]),
    );
    const items = rows.map((row) => {
      const listing = bySource.get(row.id);
      const sold = sales.get(row.id);
      return {
        ...row,
        portalUnitsSold: sold?.portal ?? 0,
        ...(shop
          ? {
              shopUnitsSold: sold?.shop ?? 0,
              listingSlug: listing?.slug ?? null,
              priceCurrency:
                listing?.price_currency || shop.display_currency || 'LKR',
            }
          : { shopCount: shopCounts.get(row.id) ?? 0 }),
        details: listing ? listing.catalog_details : row.details,
        shortDescription:
          listing?.short_description ?? row.shortDescription ?? row.description,
        suggestedRetail: row.retail,
        title: listing?.name ?? row.title,
        description: listing?.description ?? row.description,
        videoUrl:
          listing?.video_url ??
          (row.details?.link || row.details?.youtubeLink || ''),
        listingId: listing?.id,
        sellingPrice: listing?.unit_price ?? row.retail,
        published: listing?.status === 1,
        images: listing
          ? [listing.thumbnail, ...listing.image.map((i) => i.name)].filter(
              Boolean,
            )
          : row.images,
        isNew: Boolean(
          vendor?.catalog_previous_login &&
            row.createdAt > vendor.catalog_previous_login,
        ),
      };
    });
    return { items, total };
  }

  async detail(id: string) {
    const row = await this.db.manager.findOneBy(CatalogProduct, { id });
    if (!row) throw new NotFoundException('Catalog product not found');
    return { ...row, subVendorAdoptions: await this.shopPlacements(id) };
  }

  async resellerCatalog(query: any) {
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const page = Math.max(1, Number(query.page) || 1);
    const filters = [
      'p.catalog_product_id IS NOT NULL',
      'p.is_deleted = 0',
      'p.status = 1',
      'shop.is_deleted = 0',
      'vendor.is_deleted = 0',
    ];
    const parameters: (string | number)[] = [];

    if (query.vendorId !== undefined && query.vendorId !== '') {
      const vendorId = Number(query.vendorId);
      if (!Number.isSafeInteger(vendorId) || vendorId < 1)
        throw new BadRequestException('Invalid vendor id');
      filters.push('vendor.id = ?');
      parameters.push(vendorId);
    }

    const search = String(query.search ?? '').trim();
    if (search) {
      filters.push(
        "(p.name LIKE ? OR p.sku LIKE ? OR shop.name LIKE ? OR CONCAT_WS(' ', vendor.f_name, vendor.l_name) LIKE ?)",
      );
      const searchTerm = `%${search}%`;
      parameters.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const where = filters.join(' AND ');
    const [count] = await this.db.query(
      `
      SELECT COUNT(*) AS total
      FROM products p
      JOIN shops shop ON shop.id = p.shopId
      JOIN vendors vendor ON vendor.id = shop.vendorId
      JOIN wholesale_catalog master_product ON master_product.id = p.catalog_product_id
      WHERE ${where}
      `,
      parameters,
    );
    const offset = (page - 1) * limit;
    const items = await this.db.query(
      `
      SELECT p.id AS productId, p.catalog_product_id AS catalogProductId,
             p.name AS productName, p.sku AS sku, p.thumbnail AS image,
             p.unit_price AS resellerSellingPrice,
             master_product.retail AS suggestedMarketPrice,
             shop.id AS shopId, shop.name AS shopName,
             vendor.id AS vendorId,
             CONCAT_WS(' ', vendor.f_name, vendor.l_name) AS vendorName
      FROM products p
      JOIN shops shop ON shop.id = p.shopId
      JOIN vendors vendor ON vendor.id = shop.vendorId
      JOIN wholesale_catalog master_product ON master_product.id = p.catalog_product_id
      WHERE ${where}
      ORDER BY p.created_datetime DESC, p.id ASC
      LIMIT ? OFFSET ?
      `,
      [...parameters, limit, offset],
    );

    return {
      items,
      total: Number(count?.total ?? 0),
      page,
      limit,
    };
  }

  async resellerCatalogVendors() {
    return this.db.query(`
      SELECT DISTINCT vendor.id AS id,
             CONCAT_WS(' ', vendor.f_name, vendor.l_name) AS name,
             shop.name AS shopName
      FROM products p
      JOIN shops shop ON shop.id = p.shopId
      JOIN vendors vendor ON vendor.id = shop.vendorId
      WHERE p.catalog_product_id IS NOT NULL
        AND p.is_deleted = 0 AND p.status = 1
        AND shop.is_deleted = 0 AND vendor.is_deleted = 0
      ORDER BY name ASC, vendor.id ASC
    `);
  }

  async publish(shop: Shop, id: string, body: any, manager?: EntityManager) {
    if (!body || typeof body !== 'object' || Array.isArray(body))
      throw new BadRequestException('Invalid listing data');
    const allowed = [
      'published',
      'title',
      'description',
      'shortDescription',
      'images',
      'sellingPrice',
      'videoUrl',
    ];
    if (Object.keys(body).some((k) => !allowed.includes(k)))
      throw new BadRequestException('Unsupported listing field');
    return (manager ?? this.db).transaction(async (tx) => {
      await lockSubscriptionShop(tx, shop.id);
      const source = await lockCatalog(tx, id);
      let listing = await tx.findOne(Product, {
        where: { shop: { id: shop.id }, catalog_product_id: id },
        relations: ['image'],
      });
      const creating = !listing;
      if (
        creating ||
        listing.is_deleted ||
        (body.published && !listing.status)
      ) {
        await checkStoreCapacity(
          tx,
          shop.id,
          'product_limit',
          creating || listing.is_deleted ? 1 : 0,
        );
      }
      if (!listing) {
        if (String(source.details?.status) === '0')
          throw new ConflictException('This catalog product is a draft');
        const uuid = randomUUID();
        listing = tx.create(Product, {
          id: uuid,
          catalog_product_id: id,
          shop,
          category: source.categoryId ? { id: source.categoryId } : null,
          slug: 'product-' + uuid,
          name: source.title,
          description: source.description,
          unit_price: source.retail,
          price_currency: 'LKR',
          purchase_price: source.wholesale,
          order_count: 0,
          current_stock: source.stock,
          video_provider: '',
          video_url: '',
          is_approved: 'APPROVED',
          tax: 0,
          tax_type: '',
          tax_model: 'INCLUDE',
          discount: 0,
          discount_type: 'NONE',
          view_count: 0,
          minimum_order_qty: 1,
          status: 0,
          meta_title: '',
          display_message: '',
          meta_description: '',
          meta_image: '',
          denied_note: '',
          shipping_cost: 0,
          shipping_days: 0,
          is_shipping_available: true,
          is_pickup_available: true,
          short_description: source.shortDescription ?? source.description,
          catalog_details: source.details,
        });
        if (source.details) {
          const d = source.details;
          const relation = (option) =>
            option?.value ? { id: Number(option.value) } : null;
          Object.assign(listing, {
            sub_category: relation(d.subCategory),
            sub_sub_category: relation(d.subSubCategory),
            sub_sub_sub_category: relation(d.subSubSubCategory),
            brand: relation(d.brand),
            unit: d.unit,
            sku: d.productSKU,
            search_tag: d.searchtags?.join(',') || '',
            price_currency: d.price_currency || null,
            minimum_order_qty: Number(d.MinimumOrderQty || 1),
            discount_type: d.DiscountType || 'NONE',
            discount: Number(d.DiscountAmount || 0),
            tax: Number(d.TaxAmount || 0),
            tax_type: 'PERCENT',
            tax_model: d.TaxCalculation || 'INCLUDE',
            is_multiply_qty: Boolean(d.shippingCostMultiply),
            free_shipping: Boolean(d.freeShipping),
            shipping_cost: Number(d.ShippingCost || 0),
            shipping_days: Number(d.ShippingDays || 0),
            is_shipping_available:
              d.ShippingMethod?.includes('ShippingAvailable') ?? true,
            is_pickup_available:
              d.ShippingMethod?.includes('PickupAvailable') ?? true,
            is_processing_fee: Boolean(d.processingFeeEnabled),
            processing_fee: Number(d.processingFee || 0),
            is_buy_enabled: d.enableBuyNow ?? true,
            is_show_stock: d.showStocks ?? true,
            is_quotation_enabled: Boolean(d.enableQuotation),
            is_featured: d.FeatureProduct || 'N',
            is_new_product: d.NewProductBadge || 'N',
            badge_label: d.BadgeLabel || null,
            is_stock_clearance: d.ClearanceSale || 'N',
            video_provider: d.videoProvider || 'YOUTUBE',
            video_url: d.link || d.youtubeLink || '',
          });
        }
      }
      listing.name = title(body.title ?? listing.name);
      listing.description = body.description ?? listing.description;
      if (typeof listing.description !== 'string')
        throw new BadRequestException('Invalid description');
      if (body.shortDescription !== undefined) {
        if (typeof body.shortDescription !== 'string')
          throw new BadRequestException('Invalid short description');
        listing.short_description = body.shortDescription;
      }
      if (body.videoUrl !== undefined) {
        if (typeof body.videoUrl !== 'string' || body.videoUrl.length > 255)
          throw new BadRequestException('Invalid video URL');
        listing.video_url = body.videoUrl.trim();
      }
      listing.unit_price = amount(body.sellingPrice ?? listing.unit_price);
      if (body.published !== undefined && typeof body.published !== 'boolean')
        throw new BadRequestException('Invalid publication status');
      listing.status = (body.published ?? Boolean(listing.status)) ? 1 : 0;
      listing.is_deleted = false;
      const photos =
        creating || body.images !== undefined
          ? images(body.images ?? source.images)
          : null;
      if (photos) listing.thumbnail = photos[0] ?? '';
      await tx.save(listing);
      if (creating && source.details?.specifications) {
        const specs = source.details.specifications
          .filter((s) => s.specification && s.details)
          .map((s) =>
            tx.create(ProductSpecification, {
              product: listing,
              name: s.specification,
              value: s.details,
            }),
          );
        await tx.save(ProductSpecification, specs);
      }
      if (photos) {
        await tx.delete(ProductImage, { product: { id: listing.id } });
        await tx.save(
          ProductImage,
          photos
            .slice(1)
            .map((name) => tx.create(ProductImage, { product: listing, name })),
        );
      }
      if (creating && source.variants.length)
        await this.createVariants(tx, listing, source);
      else
        await tx.update(
          ProductAttributeCombination,
          { product: { id: listing.id } },
          { price: listing.unit_price },
        );
      return {
        id: source.id,
        listingId: listing.id,
        published: Boolean(listing.status),
      };
    });
  }

  private async shopPlacements(id: string) {
    return this.db.query(
      `
      SELECT shop.id AS shopId, shop.name AS shopName,
             p.name AS subVendorCustomTitle, p.unit_price AS subVendorSellingPrice,
             p.status AS published, p.created_datetime AS addedAt, p.order_count AS salesCount
      FROM products p JOIN shops shop ON shop.id = p.shopId AND shop.is_deleted = 0
      WHERE p.catalog_product_id = ? AND p.is_deleted = 0
      ORDER BY shop.name, shop.id
    `,
      [id],
    );
  }

  private async createVariants(
    tx: EntityManager,
    listing: Product,
    source: CatalogProduct,
  ) {
    const groups: AttributeValue[][] = [];
    for (const group of source.details?.attributeValues || []) {
      const attribute = await tx.findOneByOrFail(Attribute, {
        id: Number(group.attributeId),
      });
      const values = group.values.map((value) =>
        tx.create(AttributeValue, { product: listing, attribute, value }),
      );
      groups.push(await tx.save(AttributeValue, values));
    }
    const valuesByVariation = new Map<string, AttributeValue[]>();
    if (groups.length) {
      let combinations: AttributeValue[][] = [[]];
      for (const group of groups)
        combinations = combinations.flatMap((prefix) =>
          group.map((value) => [...prefix, value]),
        );
      for (const combination of combinations)
        valuesByVariation.set(
          combination.map((v) => v.value).join('-'),
          combination,
        );
    }
    const fallback = groups.length
      ? null
      : ((await tx.findOneBy(Attribute, {
          name: 'Variant',
          is_deleted: false,
        })) ?? (await tx.save(tx.create(Attribute, { name: 'Variant' }))));
    for (const variant of source.variants) {
      const values = fallback
        ? [
            await tx.save(
              tx.create(AttributeValue, {
                product: listing,
                attribute: fallback,
                value: variant.name,
              }),
            ),
          ]
        : valuesByVariation.get(variant.name);
      if (!values)
        throw new BadRequestException(
          'Variant does not match its product attributes',
        );
      const combination = source.details?.combinations?.find(
        (row) => row.attributeVariation === variant.name,
      );
      await tx.save(
        tx.create(ProductAttributeCombination, {
          product: listing,
          attributeValues: values,
          variation: variant.name,
          image: combination?.image || listing.thumbnail,
          price: listing.unit_price,
          stock: variant.stock,
          sku: combination?.sku || '',
          is_deleted: 'N',
        }),
      );
    }
  }
}
