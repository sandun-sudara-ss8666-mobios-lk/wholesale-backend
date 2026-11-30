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
import { plainToClass } from 'class-transformer';
import { BannerDto } from './dto/banner.dto';
import { BANNER_TYPE, BOOLEAN_TYPE, IS_APPROVED_METHOD, VENDOR_SUBSCRIPTION_STATUS } from 'src/utils/types';
import { validateParams } from 'src/common/helpers/validator.helper';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import * as moment from 'moment';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { paginate } from 'src/common/helpers/common.helper';

@Injectable()
export class ShopBannerService {
  constructor(
    @InjectRepository(ShopBanner)
    private readonly shopBannerRepository: Repository<ShopBanner>,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
    @InjectRepository(BundlePackage)
    private readonly bundlePackageRepository: Repository<BundlePackage>,
    @InjectRepository(BundleBanner)
    private readonly bundleBannerRepository: Repository<BundleBanner>,
    @InjectRepository(BundlePackageVendor)
    private bundlePackageVendorRepository: Repository<BundlePackageVendor>,
  ) {}

  async createShopBanners(shopBannerDto: ShopBannerDto): Promise<ShopBanner[]> {
    const { shop_id, banners, vendor_bundle_id } = shopBannerDto;

    if (!shop_id) {
        throw new BadRequestException('Shop ID is required');
    }

    const shop = await this.shopRepository.findOne({
        where: { id: shop_id, is_deleted: false },
        relations: ['vendor', 'vendor.subscriptionPlan'],
    });

    if (!shop) {
        throw new NotFoundException('Shop not found');
    }

    const vendor = shop.vendor;
    if (!vendor) {
        throw new NotFoundException('Vendor not found.');
    }

    if (vendor.is_deleted || vendor.status !== 'ACTIVE') {
      throw new BadRequestException('Vendor is either deleted or inactive.');
    }

    if (
      vendor.is_subscription_expired === BOOLEAN_TYPE.Y ||
      (vendor.subscription_status &&
        vendor.subscription_status !== VENDOR_SUBSCRIPTION_STATUS.ACTIVE)
    ) {
      throw new BadRequestException('Vendor subscription is not active.');
    }

    if (!vendor.subscriptionPlan) {
        throw new NotFoundException('Vendor does not have an active subscription plan.');
    }

    if (vendor.billing_date) {
      const expiryDate = moment(vendor.billing_date)
        .add(vendor.subscriptionPlan.subscription_days, 'days')
        .add(vendor.subscriptionPlan.grace_period_days, 'days');
      const today = moment();
  
      if (today.isAfter(expiryDate)) {
        throw new BadRequestException('Your subscription has expired. Please renew to add new banners.');
      }
    }

    // Count the number of banners vendor already has
    let existingBannerCount: number;
    let allowedBannerCount: number;

    if (vendor_bundle_id) {
      const bundleVendor = await this.bundlePackageVendorRepository.findOne({
        where: { id: vendor_bundle_id },
        relations: ['bundlePackage'],
      });
  
      if (!bundleVendor) {
        throw new NotFoundException('Invalid vendor bundle ID.');
      }
  
      if (bundleVendor.isExpired) {
        throw new BadRequestException('The selected bundle has expired.');
      }
  
      existingBannerCount = await this.bundleBannerRepository.count({
        where: { bundle_package_vendor: { id: bundleVendor.id }, is_expired: BOOLEAN_TYPE.N },
      });
  
      allowedBannerCount = bundleVendor.bundlePackage.banner_count;
    } else {
      existingBannerCount = await this.shopBannerRepository.createQueryBuilder("banner")
        .leftJoin("banner.bundleBanner", "bundleBanner")
        .where("banner.shopId = :shopId", { shopId: shop.id })
        .andWhere("bundleBanner.id IS NULL")
        .getCount();
  
      allowedBannerCount = vendor.subscriptionPlan.banner_count;
    }

    console.log('Existing Banner Count:', existingBannerCount);
    console.log('Incoming Banner Count:', banners.length);
    console.log('Allowed Banner Count:', allowedBannerCount);

    // **🚀 New Validation: Check if new total exceeds the allowed limit**
    if (existingBannerCount + banners.length > allowedBannerCount) {
        throw new BadRequestException(`You can only add ${allowedBannerCount - existingBannerCount} more banners.`);
    }

    // Create and save the banners
    // const shopBanners = banners.map((banner: BannerDto) => {
    //   const shopBanner = this.shopBannerRepository.create({
    //     ...banner,
    //     shop,
    //     is_approved: vendor.is_trusted === 'Y' ? IS_APPROVED_METHOD.APPROVED : IS_APPROVED_METHOD.PENDING
    //   });
    //   return shopBanner;
    // });   
    
        const shopBanners = banners.map((banner: BannerDto) => {
        const shopBanner = this.shopBannerRepository.create({
          ...banner,
          shop,
          is_approved: IS_APPROVED_METHOD.APPROVED
        });
        return shopBanner;
      });

    const savedBanners = await this.shopBannerRepository.save(shopBanners);

    // If bundle exists, add banners to bundle_banners table
    if (vendor_bundle_id) {
      const bundleVendor = await this.bundlePackageVendorRepository.findOne({ where: { id: vendor_bundle_id } });
  
      const bundleBanners = savedBanners.map((banner) => {
        const bundleBanner = new BundleBanner();
        bundleBanner.banner = banner;
        bundleBanner.bundle_package_vendor = bundleVendor;
        return bundleBanner;
      });
  
      await this.bundleBannerRepository.save(bundleBanners);
    }

    return savedBanners;
  }

  async updateShopBanner(banner: BannerDto): Promise<ShopBanner> {
    if (!banner.id) {
      throw new BadRequestException('Banner ID is required for update');
    }

    const existingBanner = await this.shopBannerRepository.findOne({
      where: { id: banner.id, type: BANNER_TYPE.VENDOR },
      relations: ['shop', 'shop.vendor'],
    });

    if (!existingBanner) {
      throw new NotFoundException(`Banner with ID ${banner.id} not found`);
    }

    const vendor = existingBanner.shop?.vendor;
    if (!vendor || vendor.is_deleted || vendor.status !== 'ACTIVE') {
      throw new BadRequestException('Vendor is either deleted or inactive.');
    }

banner.is_approved =
  vendor.is_trusted === 'Y' ? IS_APPROVED_METHOD.APPROVED : IS_APPROVED_METHOD.PENDING;

    Object.assign(existingBanner, banner);
    return await this.shopBannerRepository.save(existingBanner);
  }

  async updateIsActive(id: number, is_active: boolean): Promise<ShopBanner> {
    const banner = await this.shopBannerRepository.findOne({ where: { id } });

    if (!banner) {
      throw new NotFoundException(`ShopBanner with ID ${id} not found`);
    }

    banner.is_active = is_active;
    return this.shopBannerRepository.save(banner);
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
