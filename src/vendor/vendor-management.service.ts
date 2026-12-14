import { HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomBytes } from 'node:crypto';
import { Response } from 'express';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { ExcelExportHelper } from '../common/helpers/common.helper';
import { Product } from '../product/entities/product.entity';
import { CatalogProduct } from '../wholesale/catalog.entity';
import { VendorDirectoryContact, VendorDirectoryExport, VendorDirectoryQuery, VendorImportRow } from './dto/vendor-management.dto';
import { RegisterVendorDto } from './dto/register-vendor.dto';
import { Vendor } from './entities/vendor.entity';
import { ShopCertificateService } from './shop-certificate.service';
import { VendorService } from './vendor.service';

export interface DirectorySeller {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  status: string;
  registeredAt: Date;
  lastActivity: Date | null;
  shopId: number | null;
  shopName: string | null;
  shopSlug: string | null;
  whatsapp: string | null;
}

@Injectable()
export class VendorManagementService {
  constructor(
    @InjectRepository(Vendor) private readonly vendors: Repository<Vendor>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly vendorService: VendorService,
    private readonly certificates: ShopCertificateService,
  ) {}

  private directoryQuery(filters: Partial<VendorDirectoryQuery> = {}) {
    const query = this.vendors.createQueryBuilder('seller')
      .leftJoin('seller.shop', 'shop', 'shop.is_deleted = :deleted')
      .where('seller.is_deleted = :deleted', { deleted: false });

    if (filters.status) query.andWhere('seller.status = :status', { status: filters.status });
    const search = filters.search?.trim();
    if (search) {
      const pattern = `%${search.toLowerCase().replace(/[!%_]/g, '!$&')}%`;
      const id = /^#?\d+$/.test(search) ? Number(search.replace('#', '')) : null;
      const digits = /^[+\d ()-]+$/.test(search) ? search.replace(/\D/g, '') : '';
      query.andWhere(new Brackets((where) => {
        where.where("LOWER(CONCAT_WS(' ', seller.f_name, seller.l_name)) LIKE :pattern ESCAPE '!'", { pattern })
          .orWhere("LOWER(shop.name) LIKE :pattern ESCAPE '!'")
          .orWhere("LOWER(shop.slug) LIKE :pattern ESCAPE '!'");
        if (digits) {
          where.orWhere("REPLACE(REPLACE(REPLACE(REPLACE(seller.phone, ' ', ''), '-', ''), '(', ''), ')', '') LIKE :phone", {
            phone: `%${digits}%`,
          });
        }
        if (Number.isSafeInteger(id)) where.orWhere('seller.id = :id', { id });
      }));
    }

    if (filters.catalogue) {
      const listings = query.subQuery().select('1').from(Product, 'listing')
        .where('listing.shopId = shop.id')
        .andWhere('listing.catalog_product_id IS NOT NULL AND listing.is_deleted = :deleted');
      const selected = `EXISTS ${listings.getQuery()}`;
      const published = `EXISTS ${listings.andWhere('listing.status = 1').getQuery()}`;
      if (filters.catalogue === 'PUBLISHED') query.andWhere(published);
      if (filters.catalogue === 'DRAFT') query.andWhere(`${selected} AND NOT ${published}`);
      if (filters.catalogue === 'EMPTY') query.andWhere(`NOT ${selected}`);
    }
    return query;
  }

  private selectSellers(query: SelectQueryBuilder<Vendor>) {
    return query.select('seller.id', 'id')
      .addSelect('seller.f_name', 'firstName')
      .addSelect('seller.l_name', 'lastName')
      .addSelect('seller.email', 'email')
      .addSelect('seller.phone', 'phone')
      .addSelect('seller.status', 'status')
      .addSelect('seller.created_datetime', 'registeredAt')
      .addSelect('seller.catalog_last_login', 'lastActivity')
      .addSelect('shop.id', 'shopId')
      .addSelect('shop.name', 'shopName')
      .addSelect('shop.slug', 'shopSlug')
      .addSelect('shop.whatsapp_number', 'whatsapp')
      .orderBy('seller.id', 'DESC');
  }

  private catalogueListings() {
    return this.products.createQueryBuilder('listing')
      .where('listing.catalog_product_id IS NOT NULL AND listing.is_deleted = :deleted', { deleted: false });
  }

  private async withCatalogue<T extends DirectorySeller>(sellers: T[]) {
    const shopIds = sellers.map(({ shopId }) => shopId).filter((id) => id != null);
    const stats = shopIds.length ? await this.catalogueListings()
      .andWhere('listing.shopId IN (:...shopIds)', { shopIds })
      .select('listing.shopId', 'shopId')
      .addSelect('COUNT(*)', 'selected')
      .addSelect('SUM(CASE WHEN listing.status = 1 THEN 1 ELSE 0 END)', 'published')
      .addSelect('SUM(listing.view_count)', 'productViews')
      .groupBy('listing.shopId')
      .getRawMany<{ shopId: number; selected: string; published: string; productViews: string }>() : [];
    const byShop = new Map(stats.map((entry) => [entry.shopId, entry]));

    return sellers.map((seller) => {
      const stat = byShop.get(seller.shopId);
      const selectedProducts = Number(stat?.selected ?? 0);
      const publishedProducts = Number(stat?.published ?? 0);
      return {
        ...seller,
        selectedProducts,
        publishedProducts,
        catalogueStatus: publishedProducts ? 'PUBLISHED' : selectedProducts ? 'DRAFT' : 'EMPTY',
        productViews: Number(stat?.productViews ?? 0),
      };
    });
  }

  async list(filters: VendorDirectoryQuery) {
    const query = this.directoryQuery(filters);
    const [sellers, total, counts, catalogueTotal] = await Promise.all([
      this.selectSellers(query.clone()).offset((filters.page - 1) * filters.limit).limit(filters.limit).getRawMany<DirectorySeller>(),
      query.getCount(),
      this.directoryQuery().select('seller.status', 'status').addSelect('COUNT(*)', 'count')
        .groupBy('seller.status').getRawMany<{ status: string; count: string }>(),
      this.vendors.manager.count(CatalogProduct),
    ]);
    return {
      sellers: await this.withCatalogue(sellers),
      total,
      catalogueTotal,
      counts: {
        total: counts.reduce((sum, row) => sum + Number(row.count), 0),
        ...Object.fromEntries(counts.map(({ status, count }) => [status, Number(count)])),
      },
    };
  }

  async detail(id: number, { page, limit }: VendorDirectoryQuery) {
    const seller = await this.selectSellers(this.directoryQuery())
      .addSelect('shop.address_line1', 'addressLine1')
      .addSelect('shop.address_line2', 'addressLine2')
      .addSelect('shop.city', 'city')
      .addSelect('shop.district', 'district')
      .addSelect('shop.zip_code', 'zipCode')
      .addSelect('seller.catalog_previous_login', 'previousLogin')
      .andWhere('seller.id = :id', { id })
      .getRawOne<DirectorySeller & { previousLogin: Date | null }>();
    if (!seller) throw new NotFoundException('Vendor not found.');

    const [[summary], listings] = await Promise.all([
      this.withCatalogue([seller]),
      seller.shopId == null ? [] : this.catalogueListings()
        .andWhere('listing.shopId = :shopId', { shopId: seller.shopId })
        .select('listing.id', 'id').addSelect('listing.name', 'name')
        .addSelect('listing.status', 'published').addSelect('listing.created_datetime', 'addedAt')
        .orderBy('listing.id', 'DESC').offset((page - 1) * limit).limit(limit).getRawMany(),
    ]);
    let catalogueUrl: string | null = null;
    if (seller.shopSlug) {
      try {
        catalogueUrl = `https://${this.certificates.domain(seller.shopSlug)}`;
      } catch (error) {
        if (!(error instanceof HttpException)) throw error;
      }
    }
    return {
      ...summary,
      catalogueUrl,
      listings: listings.map((listing) => ({ ...listing, published: Number(listing.published) === 1 })),
    };
  }

  async edit(id: number, contact: VendorDirectoryContact) {
    const seller = await this.vendors.existsBy({ id, is_deleted: false });
    if (!seller) throw new NotFoundException('Vendor not found.');
    const { f_name, l_name, phone, email } = contact;
    await this.vendorService.updateVendorDetails({ id, f_name, l_name, email, phone });
  }

  async export(filters: VendorDirectoryExport, res: Response) {
    const query = this.directoryQuery(filters);
    if (filters.ids) query.andWhere('seller.id IN (:...ids)', { ids: filters.ids.split(',').map(Number) });
    const sellers = await this.selectSellers(query).getRawMany<DirectorySeller>();
    const rows = await this.withCatalogue(sellers);
    return ExcelExportHelper.exportToExcel(rows.map((seller) => ({
      ...seller,
      name: [seller.firstName, seller.lastName].filter(Boolean).join(' '),
    })), [
      { header: 'Seller ID', key: 'id' },
      { header: 'Seller Name', key: 'name', width: 30 },
      { header: 'Business Name', key: 'shopName', width: 30 },
      { header: 'Mobile', key: 'phone' },
      { header: 'Email', key: 'email', width: 35 },
      { header: 'Status', key: 'status' },
      { header: 'Selected Products', key: 'selectedProducts' },
      { header: 'Published Products', key: 'publishedProducts' },
      { header: 'Catalogue Status', key: 'catalogueStatus' },
      { header: 'Registered', key: 'registeredAt' },
      { header: 'Last Login', key: 'lastActivity' },
    ], 'sellers', res);
  }

  async importSellers(rows: unknown[]) {
    const results: { row: number; id?: number; error?: string }[] = [];
    for (const [index, input] of rows.entries()) {
      const row = index + 2;
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        results.push({ row, error: 'Enter seller details.' });
        continue;
      }
      const fields = Object.fromEntries(Object.entries(input).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
      const seller = plainToInstance(VendorImportRow, fields);
      const errors = await validate(seller, { whitelist: true });
      if (errors.length) {
        results.push({ row, error: errors.flatMap(({ constraints }) => Object.values(constraints ?? {})).join(' ') });
        continue;
      }
      try {
        const input = Object.assign(new RegisterVendorDto(), seller, {
          shop_contact: seller.phone,
          password: randomBytes(32).toString('base64url'),
          is_admin: 'Y',
        });
        const created = await this.vendorService.createVendor(input, false, 'super-admin');
        results.push({ row, id: created.id });
      } catch (error) {
        results.push({ row, error: error instanceof HttpException ? error.message : 'Could not create the seller. Check whether the email, mobile, or subdomain is already in use.' });
      }
    }
    return { results };
  }
}
