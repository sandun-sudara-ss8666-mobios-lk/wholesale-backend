import { readFileSync } from 'fs';
import { join } from 'path';
import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Announcement } from 'src/announcement/entities/announcement.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { Shop } from 'src/shop/entities/shop.entity';
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { planLimit, lockSubscriptionShop } from 'src/subscription-plan/subscription-access';
import { Template } from 'src/template/entities/template.entity';
import { TemplatePage } from 'src/template-page/entities/template-page.entity';
import { BOOLEAN_TYPE, IS_APPROVED_METHOD } from 'src/utils/types';
import { Vendor } from './entities/vendor.entity';

interface DefaultShopSetup {
  templateId: number;
  pages: Pick<TemplatePage, 'name' | 'path' | 'components'>[];
  banners: Pick<ShopBanner, 'banner_image' | 'click_action'>[];
  announcement: Pick<Announcement, 'announcement' | 'description'>;
}

export async function applyDefaultShopSetup(
  manager: EntityManager,
  vendor: Vendor,
  shop: Shop,
): Promise<void> {
  const setup = JSON.parse(
    readFileSync(join(__dirname, 'default-shop.json'), 'utf8'),
  ) as DefaultShopSetup;

  const template = await manager.findOneByOrFail(Template, {
    id: setup.templateId,
  });
  await manager.save(Vendor, {
    id: vendor.id,
    template: { id: template.id },
  });

  const address = [
    shop.address_line1,
    shop.address_line2,
    shop.city,
    shop.district,
    shop.zip_code,
  ]
    .filter(Boolean)
    .join(', ');

  for (const page of setup.pages) {
    const components = JSON.parse(JSON.stringify(page.components));
    for (const component of components) {
      if (component.headerData) {
        component.headerData.logoText = shop.name;
      }
      if (component.logoSettings) {
        component.logoSettings = {
          logo: shop.image || '',
          shopName: shop.name,
        };
      }
      if (component.type === 'Header' && component.props?.topBar) {
        component.props.topBar.logo = shop.image || '';
        component.props.topBar.logoText = shop.name;
      }
      if (component.type === 'Footer' && component.props?.footer) {
        component.props.footer.logo = shop.image || '';
      }
      if (component.type === 'Contacts') {
        component.props.contacts = [
          { id: '1', type: 'phone', value: shop.contact || vendor.phone },
          { id: '2', type: 'email', value: vendor.email },
          { id: '3', type: 'address', value: address },
        ].filter((contact) => contact.value);
      }
    }

    await manager.save(TemplatePage, {
      name: page.name,
      path: page.path,
      components,
      vendor: { id: vendor.id },
      template: null,
    });
  }

  const planId = vendor.subscriptionPlan?.id;
  if (!planId) {
    throw new BadRequestException(
      'A subscription plan is required for default shop banners.',
    );
  }

  await lockSubscriptionShop(manager, shop.id);
  const baseBannerLimit = await planLimit(manager, planId, 'banner_limit');
  const bundles = await manager.find(BundlePackageVendor, {
    where: { vendor: { id: vendor.id } },
    relations: ['bundlePackage'],
  });
  const bundleBannerLimit = bundles.reduce((total, bundle) => {
    if (bundle.isExpired || bundle.bundlePackage.is_hidden === BOOLEAN_TYPE.Y) {
      return total;
    }
    return total + bundle.bundlePackage.banner_count;
  }, 0);
  const activeBannerCount = await manager.countBy(ShopBanner, {
    shop: { id: shop.id },
    is_active: true,
  });
  if (
    activeBannerCount + setup.banners.length >
    baseBannerLimit + bundleBannerLimit
  ) {
    throw new BadRequestException(
      `Default shop setup needs ${setup.banners.length} banner slots.`,
    );
  }

  await manager.save(
    ShopBanner,
    setup.banners.map((banner) => ({
      ...banner,
      shop: { id: shop.id },
      url: 'home',
      is_active: true,
      is_approved: IS_APPROVED_METHOD.APPROVED,
    })),
  );

  const announcement = setup.announcement.announcement;
  const availableNameLength =
    255 - announcement.replace('{shopName}', '').length;
  await manager.save(Announcement, {
    vendor: { id: vendor.id },
    announcement: announcement.replace(
      '{shopName}',
      () => shop.name.slice(0, availableNameLength),
    ),
    description: setup.announcement.description,
    is_deleted: false,
  });
}

export function vendorRegistrationMessage(payload: {
  defaultSetupStatus?: string;
}): string {
  return payload?.defaultSetupStatus === 'failed'
    ? 'Vendor and shop created successfully, but default shop setup failed.'
    : 'Vendor registered successfully';
}
