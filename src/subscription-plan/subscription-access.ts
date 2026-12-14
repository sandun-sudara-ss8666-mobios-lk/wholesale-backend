import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager, IsNull, Not } from 'typeorm';
import * as dayjs from 'dayjs';
import { BundlePackageVendor } from '../bundle-package-vendor/entities/bundle-package-vendor.entity';
import { Product } from '../product/entities/product.entity';
import { Shop } from '../shop/entities/shop.entity';
import { ShopBanner } from '../shop-banner/entities/shop-banner.entity';
import { SubscriptionPlanFeature } from './entities/subscription-plan-feature.entity';

type Limit = 'product_limit' | 'banner_limit';

export async function planLimit(tx: EntityManager, planId: number, key: Limit) {
  const assignment = await tx.findOneBy(SubscriptionPlanFeature, {
    plan_id: planId, feature: { feature_key: key },
  });
  return assignment?.value_integer ?? 0;
}

// Acquire before any snapshot read in a capacity-consuming transaction.
export async function lockSubscriptionShop(tx: EntityManager, shopId: number) {
  const shop = await tx.findOne(Shop, {
    where: { id: shopId, is_deleted: false }, lock: { mode: 'pessimistic_write' },
  });
  if (!shop) throw new NotFoundException('Shop not found');
}

export async function checkStoreCapacity(tx: EntityManager, shopId: number, key: Limit, additional: number) {
  const shop = await tx.findOne(Shop, {
    where: { id: shopId }, relations: ['vendor', 'vendor.subscriptionPlan'],
  });
  const vendor = shop?.vendor;
  const plan = vendor?.subscriptionPlan;
  if (!vendor || vendor.is_deleted || vendor.status !== 'ACTIVE' || !plan?.is_active ||
      vendor.is_subscription_expired === 'Y' || (vendor.subscription_status && vendor.subscription_status !== 'ACTIVE')) {
    throw new BadRequestException('An active vendor subscription is required.');
  }
  if (plan.is_default !== 'Y' && vendor.billing_date &&
      dayjs().isAfter(dayjs(vendor.billing_date).add(plan.subscription_days + plan.grace_period_days, 'day'))) {
    throw new BadRequestException('Your subscription has expired.');
  }
  if (!additional) return;
  const bundles = await tx.find(BundlePackageVendor, {
    where: { vendor: { id: vendor.id } }, relations: ['bundlePackage'],
  });
  const base = await planLimit(tx, plan.id, key);
  const capacity = bundles.reduce((total, item) => {
    if (item.isExpired || item.bundlePackage.is_hidden === 'Y') return total;
    return total + (key === 'product_limit' ? item.bundlePackage.product_count : item.bundlePackage.banner_count);
  }, base);
  const used = key === 'product_limit'
    ? await tx.countBy(Product, { shop: { id: shopId }, catalog_product_id: Not(IsNull()), is_deleted: false })
    : await tx.countBy(ShopBanner, { shop: { id: shopId }, is_active: true });
  if (used + additional > capacity) {
    const resource = key === 'product_limit' ? 'catalog products' : 'active banners';
    throw new BadRequestException(`Your subscription allows ${capacity} ${resource}. Currently using ${used}.`);
  }
}
