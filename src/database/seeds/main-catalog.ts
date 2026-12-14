import db from '../data-source';
import { Brand } from '../../brand/entities/brand.entity';
import { Category } from '../../category/entities/category.entity';
import { SubCategory } from '../../sub-category/entities/sub-category.entity';
import { CatalogProduct } from '../../wholesale/catalog.entity';
import { CatalogService } from '../../wholesale/catalog.service';
import { SubAdmin } from '../../sub_admin/entities/sub_admin.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { Shop } from '../../shop/entities/shop.entity';
import { SubscriptionPlan } from '../../subscription-plan/entities/subscription-plan.entity';
import { FeatureValueType, SubscriptionFeature } from '../../subscription-plan/entities/subscription-feature.entity';
import { SubscriptionPlanFeature } from '../../subscription-plan/entities/subscription-plan-feature.entity';
import { Product } from '../../product/entities/product.entity';
import { Template } from '../../template/entities/template.entity';
import * as bcrypt from 'bcrypt';

const assortment = [
  { category: 'Kitchen Essentials', brand: 'Emberleaf', groups: [
    ['Cookware', 'Cast Iron Grill Pan', 'Enamel Saucepan', 'Steel Stockpot'],
    ['Kitchen Tools', 'Beechwood Spatula Set', 'Silicone Whisk'],
  ] },
  { category: 'Desk Supplies', brand: 'Paper Finch', groups: [
    ['Stationery', 'Dot Grid Journal', 'Weekly Desk Planner', 'Pocket Sketchbook'],
    ['Desk Storage', 'Cork Pen Holder', 'Mesh Letter Tray'],
  ] },
  { category: 'Outdoor Gear', brand: 'Trail Cove', groups: [
    ['Trail Accessories', 'Compact Trail Compass', 'Rainproof Map Case', 'Hiking Pole Pair'],
    ['Camping Equipment', 'Folding Camp Stool', 'Rechargeable Camp Lantern'],
  ] },
  { category: 'Home Textiles', brand: 'Loom Harbor', groups: [
    ['Bath Linens', 'Waffle Bath Towel', 'Cotton Hand Towel Set', 'Striped Bath Mat'],
    ['Table Linens', 'Linen Table Runner', 'Woven Placemat Set'],
  ] },
];

const testPassword = 'TestOnly#2026';
const templates = [
  { code: '1', name: 'CLASSIC MARKETPLACE', image: 'none-1791525335536-template03.png', description: 'Clean and vibrant retail layout optimized for fast conversions.' },
  { code: '2', name: 'MIDNIGHT LUXURY', image: 'none-1791526440971-screencapture-sasa-localhost-3000-2026-10-09-11_43_22.png', description: 'Sleek dark mode styling tailored for premium and luxury brands.' },
  { code: '3', name: 'DYNAMIC COMMERCE', image: 'none-1791525365854-Screenshot 2026-10-09 112117.png', description: 'Bold warm tones crafted for high-engagement product promotions.' },
  { code: '4', name: 'MODERN GLASSMORPHIC', image: 'none-1791525344697-screencapture-dev-shopadmin-bizbuddy-lk-template-theme-4-edit-template-2026-10-09-11_23_10.png', description: 'State-of-the-art SaaS & storefront aesthetic with refined gradients.' },
  { code: '5', name: 'MINIMALIST EDITORIAL', image: 'none-1791526646984-screencapture-localhost-5175-template-theme-5-edit-template-2026-10-09-11_46_30.png', description: 'High-end editorial hero with floating product showcases and warm luxury palette.' },
];
const accounts = [
  { key: 'one', first: 'Asha', last: 'Perera', shop: 'Asha Home Goods', slug: 'seed-asha-home-goods', email: 'vendor.asha@example.test', phone: '+94770001001' },
  { key: 'two', first: 'Nimal', last: 'Silva', shop: 'Nimal Desk Supply', slug: 'seed-nimal-desk-supply', email: 'vendor.nimal@example.test', phone: '+94770001002' },
  { key: 'three', first: 'Kavya', last: 'Fernando', shop: 'Kavya Outdoor Store', slug: 'seed-kavya-outdoor-store', email: 'vendor.kavya@example.test', phone: '+94770001003' },
];
const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');
const option = (row: Brand | Category | SubCategory) => ({ value: row.id, label: row.name });

async function seed() {
  await db.initialize();
  const runner = db.createQueryRunner();
  try {
    const [lock] = await runner.query("SELECT GET_LOCK('main_catalog_seed_v1', 30) AS acquired");
    if (Number(lock.acquired) !== 1) throw new Error('Catalog seed is busy');
    const tx = runner.manager;
    const service = new CatalogService(db);
    // Step 1: create or reuse one account manager before assigning vendors.
    const managerEmail = 'account.manager@example.test';
    let accountManager = await tx.findOneBy(SubAdmin, { email: managerEmail });
    if (!accountManager) {
      accountManager = await tx.save(SubAdmin, tx.create(SubAdmin, {
        name: 'Sample Account Manager',
        email: managerEmail,
        phone: '+94770001000',
        password: await bcrypt.hash(testPassword, 10),
        role_name: 'ACCOUNT_MANAGER' as any,
        status: 'ACTIVE' as any,
        is_deleted: 'N' as any,
        is_dashboard: 'Y' as any,
        is_product_management: 'Y' as any,
        is_order_management: 'Y' as any,
        is_quotation_management: 'Y' as any,
      }));
    }
    // Step 2: create or update storefront templates before shops are created.
    for (const template of templates) {
      let row = await tx.findOneBy(Template, { template_code: template.code });
      if (!row) row = tx.create(Template, { template_code: template.code });
      Object.assign(row, {
        name: template.name, image: template.image,
        description: template.description, isActive: true,
      });
      await tx.save(Template, row);
    }
    // Step 3: establish the default subscription and its catalog capacity before vendors.
    const featureDefinitions = [
      ['product_limit', 'Product Count', FeatureValueType.INTEGER],
      ['banner_limit', 'Banner Count', FeatureValueType.INTEGER],
      ['quotation_enabled', 'Quotations', FeatureValueType.BOOLEAN],
      ['store_enabled', 'Storefront', FeatureValueType.BOOLEAN],
      ['verified_badge_enabled', 'Verified Badge', FeatureValueType.BOOLEAN],
    ] as const;
    const features = new Map<string, SubscriptionFeature>();
    for (const [feature_key, name, value_type] of featureDefinitions) {
      let feature = await tx.findOneBy(SubscriptionFeature, { feature_key });
      if (!feature) feature = await tx.save(SubscriptionFeature, tx.create(SubscriptionFeature, { feature_key, name, value_type }));
      features.set(feature_key, feature);
    }
    let defaultPlan = await tx.findOneBy(SubscriptionPlan, { is_default: 'Y' });
    if (!defaultPlan) {
      defaultPlan = await tx.save(SubscriptionPlan, tx.create(SubscriptionPlan, {
        subscription_name: 'Default', is_default: 'Y', price: 0, setup_price: 0,
        subscription_days: 0, grace_period_days: 0, payment_reminder_days: 0,
        is_quotation_enabled: true, is_store_enabled: true, is_verified_badge_enabled: true,
        is_active: true,
      }));
    }
    const limitFeature = features.get('product_limit')!;
    const existingLimit = await tx.findOneBy(SubscriptionPlanFeature, { plan_id: defaultPlan.id, feature_id: limitFeature.id });
    if (!existingLimit) {
      await tx.save(SubscriptionPlanFeature, tx.create(SubscriptionPlanFeature, {
        plan_id: defaultPlan.id, feature_id: limitFeature.id, value_integer: 100, display_text: 'Up to 100 products',
      }));
    }
    const vendors: Vendor[] = [];
    for (const account of accounts) {
      let shop = await tx.findOneBy(Shop, { slug: account.slug });
      if (!shop) {
        shop = await tx.save(Shop, tx.create(Shop, {
          name: account.shop, slug: account.slug, city: 'Colombo', district: 'Colombo',
          address_line1: '100 Sample Street', contact: account.phone, display_currency: 'LKR',
        }));
      }
      let vendor = await tx.findOne(Vendor, { where: { email: account.email }, relations: ['shop'] });
      if (!vendor) {
        vendor = await tx.save(Vendor, tx.create(Vendor, {
          f_name: account.first, l_name: account.last, email: account.email, phone: account.phone,
          password: await bcrypt.hash(testPassword, 10), status: 'ACTIVE', person_designation: 'Owner',
          shop, sub_admin: accountManager, subscriptionPlan: defaultPlan,
          billing_date: new Date(), is_subscription_expired: 'N' as any, subscription_status: 'ACTIVE' as any,
        }));
      }
      if (shop.vendor?.id !== vendor.id) {
        shop.vendor = vendor;
        await tx.save(shop);
      }
      vendors.push(vendor);
    }
    // Step 5: create the shared catalog taxonomy before products.
    let insertedCatalog = 0;
      const now = Date.now();
      const day = 86400000;
      const offset = 330 * 60000; // Asia/Colombo
      const midnight = Math.floor((now + offset) / day) * day - offset;
      let index = 0;
      for (const group of assortment) {
        const category = await tx.findOneBy(Category, { slug: slug(group.category), is_deleted: false })
          ?? await tx.save(Category, { name: group.category, slug: slug(group.category) });
        const brand = await tx.findOneBy(Brand, { name: group.brand, is_deleted: false })
          ?? await tx.save(Brand, { name: group.brand });
        for (const [name, ...titles] of group.groups) {
          const sub = await tx.findOneBy(SubCategory, { slug: slug(name), category: { id: category.id }, is_deleted: false })
            ?? await tx.save(SubCategory, { name, slug: slug(name), category });
          for (const title of titles) {
            const daysAgo = index++;
            const seedKey = 'main-catalog-v1/' + slug(title);
            const existing = await tx.createQueryBuilder(CatalogProduct, 'c')
              .where("JSON_UNQUOTE(JSON_EXTRACT(c.details, '$.seedKey')) = :seedKey", { seedKey })
              .getCount();
            if (existing) continue;
            // Today starts at midnight. Earlier days have distinct daytime hours and minutes.
            const minutes = daysAgo === 0 ? 0 : (8 + daysAgo % 12) * 60 + daysAgo;
            const createdAt = new Date(midnight - daysAgo * day + minutes * 60000);
            const wholesale = 450 + daysAgo * 85;
            const row = await service.write({
              title, categoryId: category.id, wholesale, retail: wholesale + 350, stock: 15 + daysAgo,
              description: title + ' by ' + brand.name + '.', images: [], variants: [],
              details: { seedKey, status: 1, category: option(category), subCategory: option(sub), brand: option(brand) },
            }, undefined, tx);
            await tx.update(CatalogProduct, row.id, { createdAt });
            insertedCatalog++;
          }
        }
      }
    // Step 6: leave the first shop empty, add drafts to the second, and published items to the third.
    const catalogRows = await tx.find(CatalogProduct, { order: { createdAt: 'DESC' }, take: 6 });
    const listingCounts = [0, 0, 0];
    for (const row of catalogRows.slice(0, 2)) {
      await service.publish(vendors[1].shop ?? await tx.findOneByOrFail(Shop, { slug: accounts[1].slug }), row.id, { published: false });
      listingCounts[1]++;
    }
    for (const row of catalogRows.slice(2, 5)) {
      await service.publish(vendors[2].shop ?? await tx.findOneByOrFail(Shop, { slug: accounts[2].slug }), row.id, { published: true });
      listingCounts[2]++;
    }
    console.log('Seed stages complete.');
    console.log('Created or reused 1 account manager, 3 active vendors with shops, and 5 active templates.');
    console.log('Added ' + insertedCatalog + ' catalog products. Listings by shop: empty=' + listingCounts[0] + ', draft=' + listingCounts[1] + ', published=' + listingCounts[2] + '.');
    console.log('Test login password for all four accounts: ' + testPassword);
    console.log('Account manager: ' + managerEmail);
    for (const account of accounts) console.log(account.shop + ': ' + account.email);
  } finally {
    try { await runner.query("SELECT RELEASE_LOCK('main_catalog_seed_v1')"); }
    finally { await runner.release(); await db.destroy(); }
  }
}

seed().catch(error => {
  console.error('Main catalog seed failed:', error.message);
  process.exitCode = 1;
});
