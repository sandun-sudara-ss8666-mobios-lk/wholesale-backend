import { checkStoreCapacity, lockSubscriptionShop } from '../subscription-plan/subscription-access';
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShopBanner } from './entities/shop-banner.entity';
import { ShopBannerDto } from './dto/shop-banner.dto';
import { Shop } from 'src/shop/entities/shop.entity';
import { BannerDto } from './dto/banner.dto';
import { BANNER_TYPE, IS_APPROVED_METHOD } from 'src/utils/types';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { paginate } from 'src/common/helpers/common.helper';

@Injectable()
export class ShopBannerService {
  constructor(
    @InjectRepository(ShopBanner)
    private readonly shopBannerRepository: Repository<ShopBanner>,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
    @InjectRepository(BundleBanner)
    private readonly bundleBannerRepository: Repository<BundleBanner>,
  ) {}

  async createShopBanners(shopBannerDto: ShopBannerDto): Promise<ShopBanner[]> {
    const { shop_id, banners, vendor_bundle_id } = shopBannerDto;

    if (!shop_id) {
        throw new BadRequestException('Shop ID is required');
    }

    return this.shopRepository.manager.transaction(async tx => {
      await lockSubscriptionShop(tx, shop_id);
      await checkStoreCapacity(tx, shop_id, 'banner_limit', banners.filter(banner => banner.is_active).length);
      const bundle = vendor_bundle_id ? await tx.findOne(BundlePackageVendor, {
        where: { id: vendor_bundle_id, vendor: { shop: { id: shop_id } } },
      }) : null;
      if (vendor_bundle_id && (!bundle || bundle.isExpired)) {
        throw new BadRequestException('Invalid or expired vendor bundle.');
      }
      const saved = await tx.save(ShopBanner, banners.map(banner => tx.create(ShopBanner, {
        banner_image: banner.banner_image, url: banner.url, click_action: banner.click_action,
        is_active: banner.is_active, shop: { id: shop_id }, is_approved: IS_APPROVED_METHOD.APPROVED,
      })));
      if (bundle) await tx.save(BundleBanner, saved.map(banner =>
        tx.create(BundleBanner, { banner, bundle_package_vendor: bundle })));
      return saved;
    });
  }

  async updateShopBanner(banner: BannerDto): Promise<ShopBanner> {
    if (!banner.id) throw new BadRequestException('Banner ID is required for update');
    return this.changeBanner(banner.id, banner);
  }

  async updateIsActive(id: number, is_active: boolean): Promise<ShopBanner> {
    return this.changeBanner(id, { is_active });
  }

  private async changeBanner(id: number, changes: Partial<BannerDto>): Promise<ShopBanner> {
    const banner = await this.shopBannerRepository.findOne({ where: { id }, relations: ['shop'] });
    if (!banner) throw new NotFoundException('Shop banner not found');
    return this.shopRepository.manager.transaction(async tx => {
      if (banner.shop) await lockSubscriptionShop(tx, banner.shop.id);
      const current = await tx.findOneOrFail(ShopBanner, {
        where: { id }, relations: ['shop', 'shop.vendor'],
      });
      if (changes.id && (current.type !== BANNER_TYPE.VENDOR || !current.shop?.vendor ||
          current.shop.vendor.is_deleted || current.shop.vendor.status !== 'ACTIVE')) {
        throw new BadRequestException('An active vendor is required.');
      }
      if (current.shop && changes.is_active && !current.is_active) {
        await checkStoreCapacity(tx, current.shop.id, 'banner_limit', 1);
      }
      Object.assign(current, changes);
      if (changes.id) current.is_approved = current.shop.vendor.is_trusted === 'Y'
        ? IS_APPROVED_METHOD.APPROVED : IS_APPROVED_METHOD.PENDING;
      return tx.save(current);
    });
  }

  async bannerApproval(id: number, is_approved: IS_APPROVED_METHOD): Promise<ShopBanner> {
    const banner: ShopBanner = await this.shopBannerRepository.findOne({
      where: { id: id },
      relations: ['shop', 'shop.vendor'],
    });
  
    if (!banner) {
      throw new NotFoundException(`Banner with ID ${id} not found`);
    }
  
    banner.is_approved = is_approved;
    await this.shopBannerRepository.save(banner);
  
    return banner;
  }

  async deleteShopBanner(id: number): Promise<number> {
    const shopBanner = await this.shopBannerRepository.findOne({
      where: { id, type: BANNER_TYPE.VENDOR },
    });

    if (!shopBanner) {
      throw new NotFoundException(`Shop Banner with ID ${id} not found`);
    }

    // Delete from bundle_banners if exists
    await this.bundleBannerRepository.delete({ banner: { id } });

    // Delete the shop banner
    await this.shopBannerRepository.delete(id);

    return id;
  }

  async getBannersByShopId(
    shop_id: number,
    vendor_id: number,
    sub_admin_id: number,
    page: number,
    limit: number,
    name?: string,
    is_active?: boolean,
    is_approved?: IS_APPROVED_METHOD,
    type?: string,
  ): Promise<any> {
    let shopIdToUse: number;

    if (!page || !limit) {
      throw new BadRequestException('Page and limit are required');
    }
  
    if (vendor_id) {
      const shop = await this.shopRepository.findOne({
        where: { vendor: { id: vendor_id }, is_deleted: false },
      });
  
      if (!shop) {
        throw new NotFoundException('Shop not found for the given vendor.');
      }
  
      shopIdToUse = shop.id;
    } else {
      shopIdToUse = shop_id;
    }

    const query = this.shopBannerRepository
      .createQueryBuilder('banner')
      .leftJoin('banner.shop', 'shop')
      .addSelect(['shop.id', 'shop.name'])
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('banner.bundleBanner', 'bundleBanner')
      .leftJoinAndSelect('bundleBanner.bundle_package_vendor', 'bundleVendor')
      .leftJoinAndSelect('bundleVendor.bundlePackage', 'bundle')

    if (type === 'RECYCLE_BIN' && vendor_id) {
      query.andWhere('bundle.bundle_package_name = :recycleName', {
        recycleName: 'Recycle Bin',
      });
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    } else {
      // Exclude recycle bin banners
      query.andWhere('(bundle.bundle_package_name IS NULL OR bundle.bundle_package_name != :recycleName)', {
        recycleName: 'Recycle Bin',
      });
      query.andWhere('(bundle.is_hidden IS NULL OR bundle.is_hidden != :isHidden)', {
        isHidden: 'Y',
      });
    }
  
    if (is_active !== undefined) {
      query.andWhere('banner.is_active = :is_active', { is_active });
    }
  
    if (is_approved !== undefined) {
      query.andWhere('banner.is_approved = :is_approved', { is_approved });
    }

    if (shopIdToUse) {
      query.andWhere('shop.id = :shop_id', { shop_id: shopIdToUse });
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (name) {
      query.andWhere('LOWER(shop.name) LIKE :name', { name: `%${name.toLowerCase()}%` });
    }

    query.orderBy('banner.created_datetime', 'DESC');
  
    return paginate(query, page, limit);
  }  
}
