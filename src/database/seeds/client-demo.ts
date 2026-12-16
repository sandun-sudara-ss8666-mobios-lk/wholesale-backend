import { faker } from '@faker-js/faker';
import * as bcrypt from 'bcrypt';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import dataSource from '../data-source';
import { Brand } from '../../brand/entities/brand.entity';
import { Cart } from '../../cart/entities/cart.entity';
import { CartProduct } from '../../cart/entities/cart-product.entity';
import { Category } from '../../category/entities/category.entity';
import {
  CatalogCost,
  ReportEvent,
} from '../../catalogue-reports/report.entity';
import { BillingAddress } from '../../billing-address/entities/billing-address.entity';
import { OrderDelivery } from '../../orders/entities/order-delivery.entity';
import { Orders } from '../../orders/entities/order.entity';
import { OrderProduct } from '../../order-product/entities/order-product.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { Product } from '../../product/entities/product.entity';
import { ProductHistory } from '../../product-history/entities/product-history.entity';
import { ProductSpecification } from '../../product_specification/entities/product_specification.entity';
import { RefundRequest } from '../../refund_request/entities/refund_request.entity';
import { Review } from '../../review/entities/review.entity';
import { ShippingAddress } from '../../shipping-address/entities/shipping-address.entity';
import { Shop } from '../../shop/entities/shop.entity';
import { SubCategory } from '../../sub-category/entities/sub-category.entity';
import { SubAdmin } from '../../sub_admin/entities/sub_admin.entity';
import { SubscriptionPlan } from '../../subscription-plan/entities/subscription-plan.entity';
import { UserAddress } from '../../user-address/entities/user-address.entity';
import { User } from '../../user/entities/user.entity';
import { VendorReview } from '../../vendor-review/entities/vendor-review.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { WishList } from '../../wish-list/entities/wish-list.entity';
import { WishListProduct } from '../../wish-list/entities/wish-list-product.entity';
import { CatalogProduct } from '../../wholesale/catalog.entity';
import {
  ADDRESS_TYPE,
  BOOLEAN_TYPE,
  CHECKOUT_TYPE,
  DATA_TYPE,
  DISCOUNTMETHOD,
  IS_APPROVED_METHOD,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PAYMENT_STATUS_METHOD,
  REFUND_REQUEST_STATUS,
  ROLE_TYPE,
  SHIPPING_METHOD,
  STATUS,
  TAXMODEL,
  TXN_TYPE,
  USER_TYPE,
  VENDOR_SUBSCRIPTION_STATUS,
} from '../../utils/types';

const demoPassword = 'DemoPass123!';
const customerCount = 18;
const vendorCount = 4;
const productsPerVendor = 6;
const orderCount = 50;
const dayMs = 24 * 60 * 60 * 1000;

const departments = [
  { name: 'Home & Kitchen', brand: 'Cedar & Coast' },
  { name: 'Fashion & Accessories', brand: 'Loom & Lane' },
  { name: 'Outdoor & Travel', brand: 'Trailmark Goods' },
  { name: 'Beauty & Wellness', brand: 'Fern & Fig' },
  { name: 'Electronics & Office', brand: 'Northstar Works' },
  { name: 'Toys & Hobbies', brand: 'Bright Day Studio' },
];

const orderScenarios = [
  ORDER_STATUS.DELIVERED,
  ORDER_STATUS.DELIVERED,
  ORDER_STATUS.PROCESSING,
  ORDER_STATUS.PENDING,
  ORDER_STATUS.DISPATCHED,
  ORDER_STATUS.RETURNED,
  ORDER_STATUS.CANCELED,
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.FAILED_TO_DELIVER,
  ORDER_STATUS.DELIVERED,
] as const;

type CustomerSeed = {
  user: User;
  shipping: ShippingAddress;
  billing: BillingAddress;
  cart: Cart;
  wishList: WishList;
};

type VendorSeed = {
  vendor: Vendor;
  shop: Shop;
};

type ProductSeed = {
  product: Product;
  history: ProductHistory;
  catalog: CatalogProduct;
  vendorIndex: number;
};

function stableUuid(key: string): string {
  const hex = createHash('sha1')
    .update(`client-demo-v1:${key}`)
    .digest('hex')
    .slice(0, 32)
    .split('');
  hex[12] = '5';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const value = hex.join('');
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

function dateOffset(now: Date, daysAgo: number, hoursAgo = 0): Date {
  return new Date(now.getTime() - daysAgo * dayMs - hoursAgo * 60 * 60 * 1000);
}

function orderHistory(
  status: string,
  createdAt: Date,
): Array<{ status: string; at: string }> {
  const paths: Record<string, string[]> = {
    [ORDER_STATUS.PENDING]: [ORDER_STATUS.PENDING],
    [ORDER_STATUS.CONFIRMED]: [ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED],
    [ORDER_STATUS.PROCESSING]: [
      ORDER_STATUS.PENDING,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.PROCESSING,
    ],
    [ORDER_STATUS.DISPATCHED]: [
      ORDER_STATUS.PENDING,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.PROCESSING,
      ORDER_STATUS.DISPATCHED,
    ],
    [ORDER_STATUS.DELIVERED]: [
      ORDER_STATUS.PENDING,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.PROCESSING,
      ORDER_STATUS.DISPATCHED,
      ORDER_STATUS.DELIVERED,
    ],
    [ORDER_STATUS.RETURNED]: [
      ORDER_STATUS.PENDING,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.PROCESSING,
      ORDER_STATUS.DISPATCHED,
      ORDER_STATUS.FAILED_TO_DELIVER,
      ORDER_STATUS.RETURNED,
    ],
    [ORDER_STATUS.CANCELED]: [ORDER_STATUS.PENDING, ORDER_STATUS.CANCELED],
    [ORDER_STATUS.FAILED_TO_DELIVER]: [
      ORDER_STATUS.PENDING,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.PROCESSING,
      ORDER_STATUS.DISPATCHED,
      ORDER_STATUS.FAILED_TO_DELIVER,
    ],
  };
  const statuses = paths[status] ?? [ORDER_STATUS.PENDING];
  return statuses.map((entry, index) => ({
    status: entry,
    at: new Date(createdAt.getTime() + index * 30 * 60 * 1000).toISOString(),
  }));
}

async function promptForDatabase(databaseName: string): Promise<void> {
  if (/(^|[_-])(prod|production)([_-]|$)/i.test(databaseName)) {
    throw new Error(
      `Refusing to seed a production-named database (${databaseName}).`,
    );
  }
  if (process.argv.includes('--yes')) return;
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error(
      'Use an interactive terminal, or pass --yes only after verifying the target database.',
    );
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await prompt.question(
      `This adds or updates client-demo records in "${databaseName}" without deleting data. Type the database name to continue: `,
    );
    if (answer !== databaseName) {
      throw new Error(
        'Database confirmation did not match; no data was seeded.',
      );
    }
  } finally {
    prompt.close();
  }
}

async function seedManager(
  manager: import('typeorm').EntityManager,
  password: string,
): Promise<SubAdmin> {
  const repository = manager.getRepository(SubAdmin);
  const email = 'demo.account.manager@example.test';
  const managerRow =
    (await repository.findOneBy({ email })) ?? repository.create({ email });
  Object.assign(managerRow, {
    name: 'Demo Account Manager',
    phone: '+94770002000',
    password,
    status: STATUS.ACTIVE,
    role_name: ROLE_TYPE.ACCOUNT_MANAGER,
    is_deleted: BOOLEAN_TYPE.N,
    is_dashboard: BOOLEAN_TYPE.Y,
    is_order_management: BOOLEAN_TYPE.Y,
    is_product_management: BOOLEAN_TYPE.Y,
    is_quotation_management: BOOLEAN_TYPE.Y,
    is_promotion_management: BOOLEAN_TYPE.Y,
    is_help_and_support: BOOLEAN_TYPE.Y,
    is_reports_and_analysis: BOOLEAN_TYPE.Y,
    is_user_management: BOOLEAN_TYPE.Y,
    is_system_settings: BOOLEAN_TYPE.Y,
  });
  return repository.save(managerRow);
}

async function seedSubscriptionPlan(
  manager: import('typeorm').EntityManager,
): Promise<SubscriptionPlan> {
  const repository = manager.getRepository(SubscriptionPlan);
  const plan =
    (await repository.findOneBy({ subscription_name: 'Client Demo Plan' })) ??
    repository.create({ subscription_name: 'Client Demo Plan' });
  Object.assign(plan, {
    is_quotation_enabled: true,
    is_store_enabled: true,
    is_verified_badge_enabled: true,
    is_default: 'N',
    price: 0,
    setup_price: 0,
    subscription_days: 365,
    grace_period_days: 30,
    payment_reminder_days: 7,
    is_active: true,
  });
  return repository.save(plan);
}

async function seedCustomers(
  manager: import('typeorm').EntityManager,
  password: string,
): Promise<CustomerSeed[]> {
  const userRepository = manager.getRepository(User);
  const shippingRepository = manager.getRepository(ShippingAddress);
  const billingRepository = manager.getRepository(BillingAddress);
  const userAddressRepository = manager.getRepository(UserAddress);
  const cartRepository = manager.getRepository(Cart);
  const wishListRepository = manager.getRepository(WishList);
  const customers: CustomerSeed[] = [];

  for (let index = 0; index < customerCount; index++) {
    const number = String(index + 1).padStart(2, '0');
    const email = `demo.customer.${number}@example.test`;
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const phone = `+9477${String(1000000 + index).slice(-7)}`;
    const city = faker.helpers.arrayElement([
      'Colombo',
      'Kandy',
      'Galle',
      'Negombo',
      'Matara',
      'Kurunegala',
    ]);

    const user =
      (await userRepository.findOneBy({ email })) ??
      userRepository.create({ email });
    Object.assign(user, {
      name: `${firstName} ${lastName}`,
      f_name: firstName,
      l_name: lastName,
      email,
      phone,
      password,
      status: STATUS.ACTIVE,
      is_deleted: false,
      is_active: true,
      is_email_verified: true,
      email_verified_at: new Date(),
      user_type: USER_TYPE.NON_CORPORATE,
      street_address: faker.location.streetAddress(),
      country: 'Sri Lanka',
      city,
      zip: faker.location.zipCode('#####'),
      login_medium: 'email',
      wallet_balance: faker.number.float({
        min: 0,
        max: 2500,
        fractionDigits: 2,
      }),
      loyalty_point: faker.number.int({ min: 0, max: 450 }),
      referral_code: `DEMO${number}`,
    });
    await userRepository.save(user);

    const addressLine = faker.location.streetAddress();
    let shipping =
      (await shippingRepository.findOneBy({
        email,
        address_type: 'SHIPPING',
      })) ?? shippingRepository.create({ email });
    Object.assign(shipping, {
      email,
      contact_name: `${firstName} ${lastName}`,
      contact_phone: phone,
      address_type: 'SHIPPING',
      country: 'Sri Lanka',
      city,
      zip_code: faker.location.zipCode('#####'),
      address: addressLine,
    });
    shipping = await shippingRepository.save(shipping);

    let billing =
      (await billingRepository.findOneBy({ email, address_type: 'BILLING' })) ??
      billingRepository.create({ email });
    Object.assign(billing, {
      email,
      contact_name: `${firstName} ${lastName}`,
      contact_phone: phone,
      address_type: 'BILLING',
      country: 'Sri Lanka',
      city,
      zip_code: shipping.zip_code,
      address: addressLine,
    });
    billing = await billingRepository.save(billing);

    const groupId = `demo-customer-${number}`;
    const savedUserAddress =
      (await userAddressRepository.findOneBy({ group_id: groupId })) ??
      userAddressRepository.create({ group_id: groupId });
    Object.assign(savedUserAddress, {
      group_id: groupId,
      contact_name: `${firstName} ${lastName}`,
      email,
      contact_phone: phone,
      address_type: 'Home',
      country: 'Sri Lanka',
      city,
      type: ADDRESS_TYPE.SHIPPING,
      zip_code: shipping.zip_code,
      address: addressLine,
      is_default: 'Y',
      user,
    });
    await userAddressRepository.save(savedUserAddress);

    const cartId = stableUuid(`cart-${number}`);
    const cart = await cartRepository.save(
      Object.assign(
        (await cartRepository.findOneBy({ cart_id: cartId })) ??
          cartRepository.create({ cart_id: cartId }),
        {
          user: userRepository.create({ id: user.id }),
          status: 'PENDING',
          is_deleted: false,
        },
      ),
    );
    const wishListId = stableUuid(`wishlist-${number}`);
    const wishList = await wishListRepository.save(
      Object.assign(
        (await wishListRepository.findOneBy({ id: wishListId })) ??
          wishListRepository.create({ id: wishListId }),
        {
          user: userRepository.create({ id: user.id }),
          status: 'PENDING',
          is_deleted: false,
        },
      ),
    );
    user.cart = cartRepository.create({ cart_id: cart.cart_id });
    user.wish_list = wishListRepository.create({ id: wishList.id });
    await userRepository.save(user);
    cart.user = userRepository.create({ id: user.id });
    await cartRepository.save(cart);
    wishList.user = userRepository.create({ id: user.id });
    await wishListRepository.save(wishList);
    customers.push({ user, shipping, billing, cart, wishList });
  }

  return customers;
}

async function seedVendors(
  manager: import('typeorm').EntityManager,
  password: string,
  subAdmin: SubAdmin,
  plan: SubscriptionPlan,
): Promise<VendorSeed[]> {
  const shopRepository = manager.getRepository(Shop);
  const vendorRepository = manager.getRepository(Vendor);
  const vendors: VendorSeed[] = [];

  for (let index = 0; index < vendorCount; index++) {
    const number = String(index + 1).padStart(2, '0');
    const email = `demo.vendor.${number}@example.test`;
    const phone = `+9477${String(2000000 + index).slice(-7)}`;
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const shopName = `${faker.company.name()} ${faker.helpers.arrayElement([
      'Market',
      'House',
      'Store',
      'Collective',
    ])}`;
    const slug = `client-demo-${number}`;
    let shop =
      (await shopRepository.findOneBy({ slug })) ??
      shopRepository.create({ slug });
    Object.assign(shop, {
      name: shopName,
      slug,
      display_currency: 'LKR',
      address_line1: faker.location.streetAddress(),
      district: 'Colombo',
      city: faker.helpers.arrayElement([
        'Colombo',
        'Kandy',
        'Galle',
        'Negombo',
      ]),
      zip_code: faker.location.zipCode('#####'),
      contact: phone,
      whatsapp_number: phone,
      description: faker.company.catchPhrase(),
      about_us: faker.lorem.paragraph(),
      website: `https://${slug}.example.test`,
      business_type: faker.helpers.arrayElement([
        'Retail',
        'Home Goods',
        'Lifestyle',
      ]),
      is_deleted: false,
      temporary_close: false,
      vacation_status: false,
    });
    shop = await shopRepository.save(shop);

    let vendor =
      (await vendorRepository.findOneBy({ email })) ??
      vendorRepository.create({ email });
    Object.assign(vendor, {
      f_name: firstName,
      l_name: lastName,
      email,
      phone,
      country_code: '+94',
      password,
      status: STATUS.ACTIVE,
      person_designation: 'Store owner',
      sales_commission_percentage: 8,
      minimum_order_amount: 0,
      app_language: 'en',
      billing_date: new Date(),
      product_count: productsPerVendor,
      order_count: 0,
      review_count: 0,
      is_deleted: false,
      is_trusted: BOOLEAN_TYPE.Y,
      is_verified: BOOLEAN_TYPE.Y,
      is_subscription_expired: BOOLEAN_TYPE.N,
      subscription_status: VENDOR_SUBSCRIPTION_STATUS.ACTIVE,
      average_rating: 0,
      shop,
      sub_admin: subAdmin,
      subscriptionPlan: plan,
    });
    vendor = await vendorRepository.save(vendor);
    shop.vendor = vendorRepository.create({ id: vendor.id });
    shop = await shopRepository.save(shop);
    vendors.push({ vendor, shop });
  }
  return vendors;
}

async function seedCatalog(
  manager: import('typeorm').EntityManager,
  vendors: VendorSeed[],
): Promise<ProductSeed[]> {
  const categoryRepository = manager.getRepository(Category);
  const subCategoryRepository = manager.getRepository(SubCategory);
  const brandRepository = manager.getRepository(Brand);
  const catalogRepository = manager.getRepository(CatalogProduct);
  const productRepository = manager.getRepository(Product);
  const historyRepository = manager.getRepository(ProductHistory);
  const specificationRepository = manager.getRepository(ProductSpecification);
  const catalogCostRepository = manager.getRepository(CatalogCost);
  const products: ProductSeed[] = [];

  for (
    let departmentIndex = 0;
    departmentIndex < departments.length;
    departmentIndex++
  ) {
    const department = departments[departmentIndex];
    const categorySlug = `client-demo-${departmentIndex + 1}`;
    let category =
      (await categoryRepository.findOneBy({ slug: categorySlug })) ??
      categoryRepository.create({ slug: categorySlug });
    Object.assign(category, {
      name: department.name,
      slug: categorySlug,
      priority: departmentIndex + 1,
      homeStatus: true,
      is_deleted: false,
    });
    category = await categoryRepository.save(category);

    let subCategory =
      (await subCategoryRepository.findOneBy({
        slug: `${categorySlug}-essentials`,
      })) ??
      subCategoryRepository.create({ slug: `${categorySlug}-essentials` });
    Object.assign(subCategory, {
      name: `${department.name} Essentials`,
      slug: `${categorySlug}-essentials`,
      priority: 1,
      homeStatus: true,
      is_deleted: false,
      category,
    });
    subCategory = await subCategoryRepository.save(subCategory);

    let brand =
      (await brandRepository.findOneBy({ name: department.brand })) ??
      brandRepository.create({ name: department.brand });
    Object.assign(brand, {
      name: department.brand,
      image: 'def.png',
      imageStorageType: 'public',
      status: 1,
      total_products: 0,
      total_orders: 0,
      is_deleted: false,
    });
    brand = await brandRepository.save(brand);

    for (let vendorIndex = 0; vendorIndex < vendorCount; vendorIndex++) {
      const vendor = vendors[vendorIndex];
      const itemIndex = vendorIndex * productsPerVendor + departmentIndex;
      const productName = faker.commerce.productName();
      const key = `product-${String(itemIndex + 1).padStart(2, '0')}`;
      const catalogId = stableUuid(`catalog-${key}`);
      const productId = stableUuid(`product-${key}`);
      const sku = `DEMO-SKU-${String(itemIndex + 1).padStart(4, '0')}`;
      const wholesale = Number(faker.commerce.price({ min: 500, max: 4500 }));
      const retail = Math.round(wholesale * (1.45 + (itemIndex % 4) * 0.1));
      const details = {
        seedKey: `client-demo-v1/${key}`,
        status: 1,
        category: { value: category.id, label: category.name },
        subCategory: { value: subCategory.id, label: subCategory.name },
        brand: { value: brand.id, label: brand.name },
      };

      const catalog = await catalogRepository.save(
        Object.assign(
          (await catalogRepository.findOneBy({ id: catalogId })) ??
            catalogRepository.create({ id: catalogId }),
          {
            title: productName,
            details,
            shortDescription: `Thoughtfully selected ${productName.toLowerCase()} for everyday use.`,
            description: `${productName} combines dependable quality, practical details, and an easy-to-style design. A client-demo selection from ${vendor.shop.name}.`,
            wholesale,
            retail,
            stock: 18 + (itemIndex % 35),
            images: ['demo-product.jpg'],
            variants: [],
            categoryId: category.id,
          },
        ),
      );

      const productFields = {
        catalog_product_id: catalog.id,
        catalog_details: details,
        name: productName,
        description: catalog.description,
        short_description: catalog.shortDescription,
        slug: `client-demo-${key}`,
        unit: 'piece',
        free_shipping: itemIndex % 3 === 0,
        refundable: true,
        is_deleted: false,
        thumbnail: 'demo-product.jpg',
        is_featured: itemIndex % 6 === 0 ? BOOLEAN_TYPE.Y : BOOLEAN_TYPE.N,
        video_provider: 'youtube',
        video_url: '',
        is_approved: IS_APPROVED_METHOD.APPROVED,
        unit_price: retail,
        price_currency: 'LKR',
        purchase_price: wholesale,
        order_count: 0,
        average_rating: 0,
        review_count: 0,
        tax: 0,
        tax_type: 'PERCENT',
        tax_model: TAXMODEL.INCLUDE,
        discount: itemIndex % 5 === 0 ? 5 : 0,
        discount_type:
          itemIndex % 5 === 0 ? DISCOUNTMETHOD.PERCENT : DISCOUNTMETHOD.NONE,
        current_stock: 18 + (itemIndex % 35),
        view_count: faker.number.int({ min: 35, max: 1800 }),
        minimum_order_qty: 1,
        status: 1,
        meta_title: productName,
        display_message: 'Ready to ship',
        sku,
        is_new_product: itemIndex < 6 ? BOOLEAN_TYPE.Y : BOOLEAN_TYPE.N,
        badge_label: itemIndex < 6 ? 'New arrival' : '',
        meta_description: `Discover ${productName}, selected for quality and everyday value.`,
        meta_image: 'demo-product.jpg',
        request_status: 1,
        denied_note: '',
        shipping_cost: 250,
        shipping_days: 3 + (itemIndex % 4),
        is_multiply_qty: false,
        is_quotation_enabled: true,
        is_buy_enabled: true,
        is_show_stock: true,
        is_shipping_available: true,
        is_pickup_available: true,
        is_processing_fee: false,
        processing_fee: 0,
        is_stock_clearance: BOOLEAN_TYPE.N,
        category,
        sub_category: subCategory,
        brand,
        shop: vendor.shop,
      };

      const product = await productRepository.save(
        Object.assign(
          (await productRepository.findOneBy({ id: productId })) ??
            productRepository.create({ id: productId }),
          productFields,
        ),
      );
      const history = await historyRepository.save(
        Object.assign(
          (await historyRepository.findOneBy({ id: productId })) ??
            historyRepository.create({ id: productId }),
          {
            ...productFields,
            original_product_id: product.id,
          },
        ),
      );

      for (const [name, value] of [
        ['Material', faker.commerce.productMaterial()],
        ['Care', 'Wipe clean with a soft, dry cloth.'],
        ['Origin', 'Designed in Sri Lanka'],
      ]) {
        const specification =
          (await specificationRepository.findOne({
            where: { product: { id: product.id }, name },
          })) ?? specificationRepository.create({ name, product });
        specification.value = value;
        specification.product = product;
        await specificationRepository.save(specification);
      }

      let catalogCost = await catalogCostRepository.findOneBy({ catalogId });
      if (!catalogCost)
        catalogCost = catalogCostRepository.create({ catalogId });
      catalogCost.unitCost = wholesale * 0.72;
      catalogCost.reorderLevel = 5;
      await catalogCostRepository.save(catalogCost);
      products.push({ product, history, catalog, vendorIndex });
    }
    brand.total_products = products.filter(
      ({ product }) => product.brand?.id === brand.id,
    ).length;
    await brandRepository.save(brand);
  }

  return products;
}

async function seedReviews(
  manager: import('typeorm').EntityManager,
  customers: CustomerSeed[],
  vendors: VendorSeed[],
  products: ProductSeed[],
): Promise<void> {
  const reviewRepository = manager.getRepository(Review);
  const vendorReviewRepository = manager.getRepository(VendorReview);
  const vendorRepository = manager.getRepository(Vendor);
  const productRepository = manager.getRepository(Product);
  const historyRepository = manager.getRepository(ProductHistory);
  const ratingTotals = new Map<string, { count: number; total: number }>();
  const vendorRatingTotals = new Map<
    number,
    { count: number; total: number }
  >();

  for (let index = 0; index < 36; index++) {
    const customer = customers[index % customers.length];
    const seededProduct = products[(index * 5) % products.length];
    const rating = [5, 4, 5, 4, 3, 5][index % 6];
    let review = await reviewRepository.findOne({
      where: {
        product: { id: seededProduct.product.id },
        user: { id: customer.user.id },
      },
    });
    if (!review) {
      review = reviewRepository.create({
        product: seededProduct.product,
        user: customer.user,
      });
    }
    Object.assign(review, {
      product: seededProduct.product,
      user: customer.user,
      rating,
      review_description: faker.helpers.arrayElement([
        'Excellent quality and exactly as described. Delivery was smooth too.',
        'Great value for money. The finish and packaging were both impressive.',
        'A lovely addition to our home. I would happily order from this store again.',
        'Good product, responsive seller, and arrived earlier than expected.',
        'The details are well made and it feels even better than the photos.',
      ]),
      is_deleted: false,
    });
    await reviewRepository.save(review);

    const total = ratingTotals.get(seededProduct.product.id) ?? {
      count: 0,
      total: 0,
    };
    total.count++;
    total.total += rating;
    ratingTotals.set(seededProduct.product.id, total);

    const vendor = vendors[seededProduct.vendorIndex].vendor;
    let vendorReview = await vendorReviewRepository.findOne({
      where: { vendor: { id: vendor.id }, user: { id: customer.user.id } },
    });
    if (!vendorReview) {
      vendorReview = vendorReviewRepository.create({
        vendor,
        user: customer.user,
      });
    }
    Object.assign(vendorReview, {
      vendor,
      user: customer.user,
      rating,
      review_description:
        'Friendly service, clear communication, and careful packaging.',
      is_deleted: false,
    });
    await vendorReviewRepository.save(vendorReview);

    const vendorTotal = vendorRatingTotals.get(vendor.id) ?? {
      count: 0,
      total: 0,
    };
    vendorTotal.count++;
    vendorTotal.total += rating;
    vendorRatingTotals.set(vendor.id, vendorTotal);
  }

  for (const seededProduct of products) {
    const rating = ratingTotals.get(seededProduct.product.id);
    const count = rating?.count ?? 0;
    const average = rating
      ? Number((rating.total / rating.count).toFixed(1))
      : 0;
    await productRepository.update(seededProduct.product.id, {
      average_rating: average,
      review_count: count,
    });
    await historyRepository.update(seededProduct.history.id, {
      average_rating: average,
      review_count: count,
    });
  }

  for (const vendorSeed of vendors) {
    const rating = vendorRatingTotals.get(vendorSeed.vendor.id);
    const count = rating?.count ?? 0;
    const average = rating
      ? Number((rating.total / rating.count).toFixed(1))
      : 0;
    await vendorRepository.update(vendorSeed.vendor.id, {
      average_rating: average,
      review_count: count,
    });
  }
}

async function seedOrders(
  manager: import('typeorm').EntityManager,
  now: Date,
  customers: CustomerSeed[],
  vendors: VendorSeed[],
  products: ProductSeed[],
): Promise<void> {
  const orderRepository = manager.getRepository(Orders);
  const orderProductRepository = manager.getRepository(OrderProduct);
  const refundRepository = manager.getRepository(RefundRequest);
  const paymentRepository = manager.getRepository(Payment);
  const deliveryRepository = manager.getRepository(OrderDelivery);
  const eventRepository = manager.getRepository(ReportEvent);

  for (let index = 0; index < orderCount; index++) {
    const number = String(index + 1).padStart(4, '0');
    const orderId = `DEMO-ORDER-${number}`;
    const seededProduct = products[index % products.length];
    const customer = customers[(index * 7) % customers.length];
    const vendor = vendors[seededProduct.vendorIndex];
    const status = orderScenarios[index % orderScenarios.length];
    const createdAt = dateOffset(now, index % 45, (index % 8) + 1);
    const quantity = 1 + (index % 3);
    const retailPrice = Number(seededProduct.product.unit_price);
    const wholesalePrice = Number(seededProduct.catalog.wholesale);
    const shippingCost = 250;
    const discount =
      index % 6 === 0 ? Number((retailPrice * 0.05).toFixed(2)) : 0;
    const tax = Number(((retailPrice * quantity - discount) * 0.08).toFixed(2));
    const total = Number(
      (retailPrice * quantity - discount + tax + shippingCost).toFixed(2),
    );
    const paymentStatus =
      status === ORDER_STATUS.DELIVERED || status === ORDER_STATUS.RETURNED
        ? PAYMENT_STATUS.PAID
        : status === ORDER_STATUS.CANCELED ||
            status === ORDER_STATUS.FAILED_TO_DELIVER
          ? PAYMENT_STATUS.UNPAID
          : PAYMENT_STATUS.PENDING;

    let order =
      (await orderRepository.findOneBy({ order_id: orderId })) ??
      orderRepository.create({ order_id: orderId });
    Object.assign(order, {
      order_id: orderId,
      status,
      shipping_method: SHIPPING_METHOD.DELIVERY,
      payment_status: paymentStatus,
      tracking_id: `DEMO-TRACK-${number}`,
      waybill_number: `DEMO-WAYBILL-${number}`,
      currency: 'LKR',
      total,
      shop: vendor.shop,
      status_history: orderHistory(status, createdAt),
      checkout_type: CHECKOUT_TYPE.USER,
      confirmation_token: null,
      shippingAddress: customer.shipping,
      billingAddress: customer.billing,
      user: customer.user,
      created_datetime: createdAt,
      modified_datetime: createdAt,
    });
    order = await orderRepository.save(order);

    let line = await orderProductRepository.findOne({
      where: {
        orders: { id: order.id },
        product: { id: seededProduct.history.id },
      },
    });
    if (!line) line = orderProductRepository.create();
    Object.assign(line, {
      orders: order,
      product: seededProduct.history,
      qty: quantity,
      purchase_price: retailPrice,
      wholesale_unit_charge: wholesalePrice,
      processing_fee: 0,
      order_discount_amount: 0,
      shipping_cost: shippingCost,
      discount_amount: discount,
      tax_amount: tax,
      hold_stock: 0,
      status,
      is_shipping_multiply_qty: false,
    });
    line = await orderProductRepository.save(line);

    if (
      status === ORDER_STATUS.RETURNED ||
      status === ORDER_STATUS.FAILED_TO_DELIVER
    ) {
      let refund = await refundRepository.findOne({
        where: { order_product: { id: line.id } },
      });
      if (!refund) refund = refundRepository.create({ order_product: line });
      Object.assign(refund, {
        order_product: line,
        status:
          index % 3 === 0
            ? REFUND_REQUEST_STATUS.PENDING
            : index % 3 === 1
              ? REFUND_REQUEST_STATUS.APPROVED
              : REFUND_REQUEST_STATUS.REJECTED,
        comment: 'Customer requested a return after delivery.',
        vendor_remark:
          index % 3 === 1
            ? 'Return received and refund approved.'
            : 'Request reviewed by the demo store team.',
      });
      await refundRepository.save(refund);
    }

    const paymentClientRef = `DEMO-PAYMENT-${number}`;
    let payment = await paymentRepository.findOneBy({
      clientRef: paymentClientRef,
    });
    if (!payment)
      payment = paymentRepository.create({ clientRef: paymentClientRef });
    const paymentState =
      paymentStatus === PAYMENT_STATUS.PAID
        ? PAYMENT_STATUS_METHOD.SUCCESS
        : paymentStatus === PAYMENT_STATUS.UNPAID
          ? PAYMENT_STATUS_METHOD.FAILED
          : PAYMENT_STATUS_METHOD.PENDING;
    Object.assign(payment, {
      clientRef: paymentClientRef,
      reference_number: `DEMO-REF-${number}`,
      tr_id: `DEMO-TXN-${number}`,
      city: customer.shipping.city,
      country: 'Sri Lanka',
      surname: customer.user.l_name,
      forename: customer.user.f_name,
      address: customer.shipping.address,
      email: customer.user.email,
      mobile: customer.user.phone,
      currency: 'LKR',
      operation: 'SALE',
      amount: total,
      remark: `Client demo payment for ${orderId}`,
      payment_reject_note:
        paymentState === PAYMENT_STATUS_METHOD.FAILED
          ? 'Demo payment was not completed.'
          : null,
      payment_status: paymentState,
      payment_method:
        index % 3 === 0 ? PAYMENT_METHOD.CARD : PAYMENT_METHOD.CASH,
      data_type: DATA_TYPE.ORDER_PAYMENT,
      data_id: order.id,
      txn_type: TXN_TYPE.CUSTOMER,
      is_checked: paymentState === PAYMENT_STATUS_METHOD.SUCCESS ? 'Y' : 'N',
      is_processed: paymentState === PAYMENT_STATUS_METHOD.SUCCESS ? 'Y' : 'N',
      user: customer.user,
      vendor: vendor.vendor,
      created_datetime: createdAt,
      modified_datetime: createdAt,
    });
    await paymentRepository.save(payment);

    const collected =
      status === ORDER_STATUS.DELIVERED || status === ORDER_STATUS.RETURNED
        ? total
        : 0;
    const refunded =
      status === ORDER_STATUS.RETURNED ? Number((total * 0.8).toFixed(2)) : 0;
    const outboundFee = collected > 0 ? 180 : 0;
    const returnFee =
      status === ORDER_STATUS.RETURNED ||
      status === ORDER_STATUS.FAILED_TO_DELIVER
        ? 220
        : 0;
    const feeOffset = collected > 0 ? 20 : 0;
    const remitted = Math.max(
      0,
      collected - outboundFee - returnFee - refunded,
    );
    const delivery =
      (await deliveryRepository.findOneBy({ order_id: order.id })) ??
      deliveryRepository.create({ order_id: order.id });
    Object.assign(delivery, {
      order_id: order.id,
      cod_due: total,
      collected,
      outbound_fee: outboundFee,
      return_fee: returnFee,
      remitted,
      refunded,
      fee_offset: feeOffset,
    });
    await deliveryRepository.save(delivery);

    const lineReference = `client-demo-v1/line/${number}`;
    let lineEvent = await eventRepository.findOneBy({
      reference: lineReference,
    });
    if (!lineEvent)
      lineEvent = eventRepository.create({ reference: lineReference });
    Object.assign(lineEvent, {
      at: createdAt,
      shopId: vendor.shop.id,
      orderId: order.id,
      currency: 'LKR',
      kind: 'LINE',
      actor: customer.user.id,
      detail: {
        lineId: line.id,
        catalogId: seededProduct.catalog.id,
        sku: seededProduct.product.sku,
        unitCost: Number((wholesalePrice * 0.72).toFixed(2)),
      },
    });
    await eventRepository.save(lineEvent);

    const positionReference = `client-demo-v1/position/${number}`;
    let positionEvent = await eventRepository.findOneBy({
      reference: positionReference,
    });
    if (!positionEvent) {
      positionEvent = eventRepository.create({ reference: positionReference });
    }
    Object.assign(positionEvent, {
      at: createdAt,
      shopId: vendor.shop.id,
      orderId: order.id,
      currency: 'LKR',
      kind: 'POSITION',
      actor: vendor.vendor.id,
      detail: {
        amounts: {
          cod_due: total,
          collected,
          outbound_fee: outboundFee,
          return_fee: returnFee,
          remitted,
          refunded,
          fee_offset: feeOffset,
        },
      },
    });
    await eventRepository.save(positionEvent);
  }
}

async function seedCustomerLists(
  manager: import('typeorm').EntityManager,
  customers: CustomerSeed[],
  products: ProductSeed[],
): Promise<void> {
  const cartProductRepository = manager.getRepository(CartProduct);
  const wishListProductRepository = manager.getRepository(WishListProduct);
  for (
    let customerIndex = 0;
    customerIndex < customers.length;
    customerIndex++
  ) {
    const customer = customers[customerIndex];
    for (let item = 0; item < 3; item++) {
      const seededProduct =
        products[(customerIndex * 3 + item) % products.length];
      const suffix = `${String(customerIndex + 1).padStart(2, '0')}-${item + 1}`;
      const cartProductId = stableUuid(`cart-product-${suffix}`);
      const cartProduct = await cartProductRepository.save(
        Object.assign(
          (await cartProductRepository.findOneBy({
            cart_product_id: cartProductId,
          })) ??
            cartProductRepository.create({ cart_product_id: cartProductId }),
          {
            cart: customer.cart,
            product: seededProduct.product,
            quantity: 1 + (item % 2),
          },
        ),
      );
      cartProduct.cart = customer.cart;
      const wishListProductId = stableUuid(`wishlist-product-${suffix}`);
      await wishListProductRepository.save(
        Object.assign(
          (await wishListProductRepository.findOneBy({
            id: wishListProductId,
          })) ?? wishListProductRepository.create({ id: wishListProductId }),
          {
            wish_list: customer.wishList,
            product: seededProduct.product,
            variation_id: null,
          },
        ),
      );
    }
  }
}

async function seedDemo(): Promise<void> {
  const configuredDatabase = process.env.DATABASE_NAME;
  if (!configuredDatabase) {
    throw new Error('DATABASE_NAME is required in the backend environment.');
  }

  await promptForDatabase(configuredDatabase);
  faker.seed(20261216);
  const password = await bcrypt.hash(demoPassword, 10);
  await dataSource.initialize();
  const runner = dataSource.createQueryRunner();
  let lockAcquired = false;
  try {
    await runner.connect();
    const [lock] = await runner.query(
      "SELECT GET_LOCK('client_demo_seed_v1', 30) AS acquired",
    );
    if (Number(lock.acquired) !== 1) {
      throw new Error('The client demo seeder is already running.');
    }
    lockAcquired = true;
    const [{ databaseName }] = (await runner.query(
      'SELECT DATABASE() AS databaseName',
    )) as { databaseName: string }[];
    if (databaseName !== configuredDatabase) {
      throw new Error(
        `Configured database "${configuredDatabase}" does not match the connected database.`,
      );
    }

    await runner.startTransaction();
    const manager = runner.manager;
    const subAdmin = await seedManager(manager, password);
    const plan = await seedSubscriptionPlan(manager);
    const vendors = await seedVendors(manager, password, subAdmin, plan);
    const customers = await seedCustomers(manager, password);
    const products = await seedCatalog(manager, vendors);
    await seedCustomerLists(manager, customers, products);
    await seedReviews(manager, customers, vendors, products);
    await seedOrders(manager, new Date(), customers, vendors, products);

    await runner.commitTransaction();
    console.log('Client demo data seeded successfully.');
    console.log(
      `Created or refreshed ${customerCount} customers, ${vendorCount} vendors, ${products.length} storefront products, ${orderCount} historical orders, product and vendor reviews, refunds, and report data.`,
    );
    console.log(`Demo login password: ${demoPassword}`);
    console.log(
      'Customers: demo.customer.01@example.test through demo.customer.18@example.test',
    );
    console.log(
      'Vendors: demo.vendor.01@example.test through demo.vendor.04@example.test',
    );
  } catch (error) {
    if (runner.isTransactionActive) {
      await runner.rollbackTransaction();
    }
    throw error;
  } finally {
    if (lockAcquired) {
      try {
        await runner.query("SELECT RELEASE_LOCK('client_demo_seed_v1')");
      } catch (error) {
        console.error('Could not release the client demo seed lock:', error);
      }
    }
    await runner.release();
    await dataSource.destroy();
  }
}

seedDemo().catch((error: unknown) => {
  console.error('Client demo seeding failed:', error);
  process.exitCode = 1;
});
