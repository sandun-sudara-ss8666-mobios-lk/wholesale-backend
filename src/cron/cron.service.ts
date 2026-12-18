import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { BOOLEAN_TYPE, EMAIL_CONFIG_TYPE } from 'src/utils/types';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Repository } from 'typeorm';
import { CreateCronDto } from './dto/create-cron.dto';
import { UpdateCronDto } from './dto/update-cron.dto';
import { Product } from 'src/product/entities/product.entity';
import { VendorService } from 'src/vendor/vendor.service';
import { MailService } from 'src/mail/mail.service';

@Injectable()
export class CronService {
  constructor(
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
    @InjectRepository(BundleProduct)
    private readonly bundleProductRepository: Repository<BundleProduct>,
    @InjectRepository(BundlePackageVendor)
    private readonly bundlePackageVendorRepository: Repository<BundlePackageVendor>,
    @InjectRepository(BundleBanner)
    private readonly bundleBannerRepository: Repository<BundleBanner>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly vendorService: VendorService,
    private readonly mailService: MailService,
  ) {}
  async expireSubscriptionsByCron(): Promise<string> {
    const vendors = await this.vendorRepository.find({
      where: {
        is_subscription_expired: 'N',
      },
      relations: ['subscriptionPlan'],
    });

    const updateList: Vendor[] = [];

    for (const vendor of vendors) {
      const plan = vendor.subscriptionPlan;

      // Skip if no plan or if plan is default
      if (!plan || plan.is_default === 'Y') continue;

      const billingDate = vendor.billing_date;
      if (!billingDate) continue;

      const totalDays =
        (plan.subscription_days || 0) + (plan.grace_period_days || 0);
      const expirationDate = dayjs(billingDate).add(totalDays, 'day');

      if (dayjs().isAfter(expirationDate)) {
        vendor.is_subscription_expired = 'Y';
        updateList.push(vendor);
      }
    }

    if (updateList.length > 0) {
      await this.vendorRepository.save(updateList);
    }

    return 'Subscription expiration check complete';
  }

  async expireBundlePackages(): Promise<string> {
    const now = new Date();

    const expiredBundles = await this.bundlePackageVendorRepository
      .createQueryBuilder('bpv')
      .leftJoinAndSelect('bpv.vendor', 'vendor')
      .leftJoinAndSelect('bpv.bundlePackage', 'bundlePackage')
      .where('bpv.expire_date IS NOT NULL AND bpv.expire_date < :now', { now })
      .getMany();

    for (const expired of expiredBundles) {
      const vendor = expired.vendor;

      const recycleBinBundleVendor = await this.bundlePackageVendorRepository
        .createQueryBuilder('bpv')
        .leftJoinAndSelect('bpv.bundlePackage', 'bp')
        .where('bpv.vendorId = :vendorId', { vendorId: vendor.id })
        .andWhere('bp.bundle_package_name = :name', { name: 'Recycle Bin' })
        .getOne();

      if (!recycleBinBundleVendor) {
        throw new NotFoundException(
          `Recycle Bin bundle not found for vendor ID ${vendor.id}`,
        );
      }

      const recycleBinId = recycleBinBundleVendor.id;

      // Move bundle products
      await this.bundleProductRepository
        .createQueryBuilder()
        .update(BundleProduct)
        .set({
          bundle_package_vendor: recycleBinBundleVendor,
          is_expired: BOOLEAN_TYPE.N,
        })
        .where('bundle_package_vendor = :expiredId', { expiredId: expired.id })
        .execute();

      // Soft-delete actual products
      const movedProducts = await this.bundleProductRepository.find({
        where: { bundle_package_vendor: { id: recycleBinId } },
        relations: ['product'],
      });

      const productIds = movedProducts.map(bp => bp.product.id);

      if (productIds.length) {
        await this.productRepository
          .createQueryBuilder()
          .update()
          .set({ is_deleted: true })
          .set({ status: 0 })
          .whereInIds(productIds)
          .execute();

        for (const _ of productIds) {
          await this.vendorService.updateVendorProductCount(vendor.id, false);
        }
      }

      // Move bundle banners
      await this.bundleBannerRepository
        .createQueryBuilder()
        .update(BundleBanner)
        .set({
          bundle_package_vendor: recycleBinBundleVendor,
          is_expired: BOOLEAN_TYPE.N,
        })
        .where('bundle_package_vendor = :expiredId', { expiredId: expired.id })
        .execute();

      console.log(`Vendor ${vendor.id} products and banners moved to Recycle Bin.`);
    }

    return 'Bundle expiration and migration to Recycle Bin completed.';
  }

  async sendPaymentReminderEmails(): Promise<string> {
    const vendors = await this.vendorRepository.find({
      where: {
        is_subscription_expired: 'N',
      },
      relations: ['subscriptionPlan'],
    });

    for (const vendor of vendors) {
      const plan = vendor.subscriptionPlan;

      if (!plan || plan.is_default === 'Y') continue;

      const billingDate = vendor.billing_date;
      if (!billingDate) continue;

      const totalDays = plan.subscription_days || 0;
      const reminderDays = plan.payment_reminder_days || 0;

      const expirationDate = dayjs(billingDate).add(totalDays, 'day');
      const reminderDate = expirationDate.subtract(reminderDays, 'day');

      if (dayjs().isSame(reminderDate, 'day')) {
        try {
          await this.mailService.sendCustomEmail(
            {
              email: vendor.email,
              name: vendor.shop.name || 'Vendor',
            },
            'Subscription Payment Reminder',
            `Your subscription is about to expire on ${expirationDate.format('YYYY-MM-DD')}`,
            `Please renew your subscription before the expiration to avoid interruptions.`,
            EMAIL_CONFIG_TYPE.NOTIFICATION,
          );
          console.log(`Reminder email sent to vendor ${vendor.id}`);
        } catch (err) {
          console.error(`Failed to send email to vendor ${vendor.id}:`, err);
        }
      }
    }

    return 'Payment reminder emails sent.';
  }

  create(createCronDto: CreateCronDto) {
    return 'This action adds a new cron';
  }

  findAll() {
    return `This action returns all cron`;
  }

  findOne(id: number) {
    return `This action returns a #${id} cron`;
  }

  update(id: number, updateCronDto: UpdateCronDto) {
    return `This action updates a #${id} cron`;
  }

  remove(id: number) {
    return `This action removes a #${id} cron`;
  }
}
