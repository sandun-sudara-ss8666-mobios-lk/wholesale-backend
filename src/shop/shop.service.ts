import { Product } from 'src/product/entities/product.entity';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateShopDto } from './dto/create-shop.dto';
import { UpdateShopDto } from './dto/update-shop.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Shop } from './entities/shop.entity';
import { EntityManager, Repository, IsNull, Not } from 'typeorm';
import { Orders } from '../orders/entities/order.entity';
import { OrderProduct } from '../order-product/entities/order-product.entity';
import { RegisterVendorDto } from 'src/vendor/dto/register-vendor.dto';
import {validateParams} from "../common/helpers/validator.helper";
import {paginate} from "../common/helpers/common.helper";
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { ShopDeliveryDistrict } from 'src/shop-delivery-districts/entities/shop-delivery-district.entity';

@Injectable()
export class ShopService {
  constructor(
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    @InjectRepository(ShopBanner)
    private readonly shopBannerRepository: Repository<ShopBanner>,
    @InjectRepository(ShopDeliveryDistrict)
    private readonly shopDeliveryDistrictRepository: Repository<ShopDeliveryDistrict>,
  ) {}

  async createShop(
    registerVendorDto: RegisterVendorDto,
    manager?: EntityManager,
  ): Promise<Shop> {
    const shopRepository = manager?.getRepository(Shop) ?? this.shopRepository;
    const requestedSlug = registerVendorDto.slug?.trim();
    const slug =
      requestedSlug && requestedSlug.length > 0
        ? requestedSlug // use as-is (trim only)
        : registerVendorDto.shop_name
          ?.toLowerCase()
          .trim()
          .replace(/\s+/g, '-')       // Replace spaces with -
          .replace(/[^\w\-]+/g, '')   // Remove non-word chars
          .replace(/\-\-+/g, '-');    // Replace multiple - with single -

      // Check for duplicate slug
    const existing = await shopRepository.findOne({ where: { slug } });
    if (existing) {
      throw new BadRequestException('Shop with this domain already exists.');
    }
    const shopData = {
        name: registerVendorDto.shop_name,
        address_line1: registerVendorDto.address_line1,
        address_line2: registerVendorDto.address_line2,
        city: registerVendorDto.city,
        district: registerVendorDto.district,
        zip_code: registerVendorDto.zip_code,
        contact: registerVendorDto.shop_contact,
        contact2: registerVendorDto.shop_contact2,
        whatsapp_number: registerVendorDto.whatsapp_number,
        description: registerVendorDto.description,
        image: registerVendorDto.shop_image,
        cover_image: registerVendorDto.cover_image,
        website: registerVendorDto.website,
        business_type: registerVendorDto.business_type,
        br_number: registerVendorDto.br_number,
        search_tag: Array.isArray(registerVendorDto.search_tag)
          ? registerVendorDto.search_tag.join(',')
          : registerVendorDto.search_tag,
        slug,
      };

    const shop = shopRepository.create(shopData);

    return shopRepository.save(shop);
  }

  // Legacy orders may predate orders.shopId and the persisted lock flag.
  // Do not filter by status: a committed order permanently fixes its shop currency.
  async isCurrencyLocked(shop: Pick<Shop, 'id' | 'currency_locked'>, manager: EntityManager = this.shopRepository.manager): Promise<boolean> {
    if (shop.currency_locked) return true;
    if (await manager.getRepository(Orders).exists({ where: { shop: { id: shop.id } } })) return true;
    return manager.getRepository(OrderProduct).exists({
      where: { product: { shop: { id: shop.id } }, orders: { id: Not(IsNull()) } },
    });
  }

  async updateShop(updateShopDto: UpdateShopDto, user?: { id: number; role: string; main_vendor?: number; roleType?: string }): Promise<any> {
    return this.shopRepository.manager.transaction(manager => this.updateShopInTransaction(updateShopDto, user, manager));
  }

  private async updateShopInTransaction(updateShopDto: UpdateShopDto, user: { id: number; role: string; main_vendor?: number; roleType?: string } | undefined, manager: EntityManager): Promise<any> {
    const shopRepository = manager.getRepository(Shop);
    const { id, name, address_line1, address_line2, city, district, zip_code, contact, contact2, whatsapp_number, description, about_us, contact_us, branch_network, image, cover_image, website, business_type, br_number, delivery_districts, slug } = updateShopDto;

    // Find the shop by ID
    const shop = await shopRepository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!shop) {
      throw new NotFoundException('Shop not found');
    }
    if (!user || (user.role !== 'admin' && (user.role !== 'vendor' || user.main_vendor ||
        !(await shopRepository.exists({ where: { id, vendor: { id: user.id } } }))))) {
      throw new ForbiddenException('Select your own shop.');
    }
    shop.currency_locked = await this.isCurrencyLocked(shop, manager);

    if (updateShopDto.display_currency !== undefined) {
      if (!user || user.role !== 'vendor' || user.main_vendor || user.roleType === 'sub-vendor' ||
          !(await shopRepository.exists({ where: { id, vendor: { id: user.id } } }))) {
        throw new ForbiddenException('Only the shop owner can change its display currency.');
      }
      const currency = updateShopDto.display_currency;
      const currencies = (Intl as typeof Intl & { supportedValuesOf(key: string): string[] }).supportedValuesOf('currency');
      if (!currencies.includes(currency)) {
        throw new BadRequestException('Select a supported currency code.');
      }
      if (currency !== shop.display_currency && shop.currency_locked) {
        throw new BadRequestException('Shop currency cannot change after its first order.');
      }
      shop.display_currency = currency;
    }

    if (slug) {
      const newSlug = (slug ?? '').trim();
      const existing = await shopRepository.findOne({ where: { slug: newSlug } });
      if (existing && existing.id !== shop.id) {
        throw new BadRequestException('Shop with this domain already exists.');
      }
      if (shop.slug !== newSlug) shop.certificate_status = null;
      shop.slug = newSlug;
    }

    // Update the shop details
    const fields = { name, address_line1, address_line2, city, district, zip_code, contact, contact2, whatsapp_number, description, about_us, contact_us, branch_network, website, business_type, br_number };
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined) shop[key] = value;
    });
    if (image) shop.image = image;
    if (cover_image) shop.cover_image = cover_image;

    if (updateShopDto.search_tag) {
      shop.search_tag = Array.isArray(updateShopDto.search_tag)
        ? updateShopDto.search_tag.join(',')
        : updateShopDto.search_tag;
    }

    const updatedShop = await shopRepository.save(shop);

    if (delivery_districts?.length >= 0) {
      await this.shopDeliveryDistrictRepository.delete({ shop });
      const newEntries = delivery_districts.map(id => ({ shop, district: { id } as any }));
      await this.shopDeliveryDistrictRepository.save(newEntries);
    }
    return updatedShop;
  }

  async validateSlug(slug: string) {
    if (!slug || slug.trim().length === 0) {
      throw new BadRequestException('Domain is required.');
    }

    const trimmedSlug = slug.trim();
    const existing = await this.shopRepository.findOne({ where: { slug: trimmedSlug } });

    if (existing) {
      return { is_available: false, message: 'Domain is already taken.' };
    }

    return { is_available: true, message: 'Domain is available.' };
  }

  create(createShopDto: CreateShopDto) {
    return 'This action adds a new shop';
  }

  findAll() {
    return `This action returns all shop`;
  }

  findOne(id: number) {
    return `This action returns a #${id} shop`;
  }

  update(id: number, updateShopDto: UpdateShopDto) {
    return `This action updates a #${id} shop`;
  }

  remove(id: number) {
    return `This action removes a #${id} shop`;
  }

    async listShop(productDto: CreateShopDto) {
      const {name, sub_admin_id, page, limit } = productDto;

      validateParams(productDto,['limit','page'])

      const query = this.shopRepository
        .createQueryBuilder('shop')
        .leftJoin('shop.vendor', 'vendor');

      // Filter by name (partial match)
      if (name) {
        query.andWhere('shop.name LIKE :name', { name: `%${name}%` });
      }

      if (sub_admin_id) {
        query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
      }

      query.orderBy('shop.created_datetime', 'DESC');

      // Pagination
      return paginate(query, page, limit);
    }

    async getShopBannersByCategory(category_id: number, page: number, limit: number) {
      const query = this.shopRepository
        .createQueryBuilder('shop')
        .leftJoinAndSelect('shop.banners', 'shop_banner') // LEFT JOIN to include shops without banners
        .innerJoin('wholesale_listing', 'listing', 'listing.shop_id = shop.id AND listing.published = 1')
        .innerJoin(Product, 'product', 'product.id = listing.product_id')
        .innerJoin('product.category', 'category')
        .where('category.id = :category_id', { category_id })
        .orderBy('shop_banner.id', 'DESC')
        .select([
          'shop.id',
          'shop.name',
          'shop_banner.id',
          'shop_banner.banner_image'
        ]);
    
      return paginate(query, page, limit);
    }
}
