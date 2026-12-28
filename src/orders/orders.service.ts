import { orderCountColumns } from './order-counts';
import { event, recordPosition } from '../catalogue-reports/ledger';
import { ExchangeRateSet } from '../exchange-rates/exchange-rate-set.entity';
import { allocateMoney, D, rateFor, roundMoney } from '../exchange-rates/money';
import { CatalogCost } from '../catalogue-reports/report.entity';
import { OrderDelivery } from './entities/order-delivery.entity';
import { districtByCity } from '../district/city-district';
import { changeCatalogStock } from '../wholesale/catalog-stock';
import { PricingService } from '../exchange-rates/pricing.service';
import { Shop } from '../shop/entities/shop.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
/* eslint-disable prettier/prettier */
/* eslint-disable prefer-const */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, In, Repository } from 'typeorm';
import { CartProduct } from '../cart/entities/cart-product.entity';
import { ShippingAddress } from '../shipping-address/entities/shipping-address.entity';
import { BillingAddress } from '../billing-address/entities/billing-address.entity';
import { ShippingAddressService } from '../shipping-address/shipping-address.service';
import { BillingAddressService } from '../billing-address/billing-address.service';
import { CreateShippingAddressDto } from '../shipping-address/dto/create-shipping-address.dto';
import { CreateBillingAddressDto } from '../billing-address/dto/create-billing-address.dto';
import { Orders } from './entities/order.entity';
import { Product } from '../product/entities/product.entity';
import { OrderProduct } from '../order-product/entities/order-product.entity';
import { ProductAttributeCombination } from '../product-attribute-combination/entities/product-attribute-combination.entity';
import { User } from '../user/entities/user.entity';
import { Payment } from '../payments/entities/payment.entity';
import { validateParams } from '../common/helpers/validator.helper';
import {
  applyAudit,
  ExcelExportHelper,
  paginate,
} from '../common/helpers/common.helper';
import {
  ACCOUNT_STATUS,
  ADDRESS_TYPE,
  CHECKOUT_SOURCE,
  CHECKOUT_TYPE,
  DATA_TYPE,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PAYMENT_STATUS_METHOD,
  STATUS,
  TXN_TYPE,
  USER_TYPE,
} from '../utils/types';
import { UserAddressService } from '../user-address/user-address.service';
import { CreateUserAddressDto } from '../user-address/dto/create-user-address.dto';
import { ProductHistoryService } from 'src/product-history/product-history.service';
import { MailService } from 'src/mail/mail.service';
import { OfferService } from 'src/offer/offer.service';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Orders)
    private readonly ordersRepository: Repository<Orders>,
    private readonly shippingService: ShippingAddressService,
    private readonly userAddressService: UserAddressService,
    private readonly billingService: BillingAddressService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    private readonly productHistoryService: ProductHistoryService,
    private readonly mailService: MailService,
    private readonly offerService: OfferService,
    private readonly pricingService: PricingService,
  ) {}

  async create(createOrderDto: CreateOrderDto, user: any) {
    // ── 1. Determine Actor (User vs Guest) ──────────────────────────────────
    const checkoutGuest = user?.role === 'order_guest';
    const isGuest = checkoutGuest || user?.role === 'guest_user';
    const effectiveUserId = Number(
      user?.id ??
        user?.user_id ??
        user?.guest_id ??
        createOrderDto.user_id ??
        createOrderDto.guest_id,
    );

    // ── 2. Validate Essential Params ────────────────────────────────────────
    validateParams(createOrderDto, ['billing', 'product', 'payment_method']);
    if (createOrderDto.payment_method !== PAYMENT_METHOD.CASH)
      throw new BadRequestException('Only cash on delivery is supported');

    const isDeliver =
      (createOrderDto.shipping_method ?? 'DELIVERY') === 'DELIVERY';

    // ── 3. Fetch or Provision User Entity ───────────────────────────────────
    let userEntity: User | null = null;
    if (!checkoutGuest && effectiveUserId && !isNaN(effectiveUserId)) {
      userEntity = await this.userRepository.findOne({
        where: { id: effectiveUserId },
        relations: ['vendor'],
      });
    }

    if (isGuest && userEntity && userEntity.user_type !== USER_TYPE.GUEST) {
      throw new UnauthorizedException('Please check the email again to continue as a guest.');
    }
    // ── 5. Address Creation & Address Saving ────────────────────────────────
    if (checkoutGuest && this.normalizeEmail(createOrderDto.shipping?.email ?? createOrderDto.billing?.email) !== user.email) {
      throw new BadRequestException('Checkout email changed. Please review the order.');
    }
    if (isDeliver) this.validateCheckoutAddresses(createOrderDto, true);

    if (
      !checkoutGuest && isDeliver &&
      (createOrderDto.is_address_save === 'Y' ||
        createOrderDto.is_address_save === 'true')
    ) {
      const groupId = this.groupId();
      const isDefault = createOrderDto?.is_default_address === 'Y' ? 'Y' : 'N';

      await this.userAddressService.addShipping(
        this.buildCheckoutUserAddress(
          createOrderDto.shipping,
          ADDRESS_TYPE.SHIPPING,
          groupId,
          isDefault,
          userEntity?.id ?? null,
        ),
      );

      await this.userAddressService.addShipping(
        this.buildCheckoutUserAddress(
          createOrderDto.billing,
          ADDRESS_TYPE.BILLING,
          groupId,
          isDefault,
          userEntity?.id ?? null,
        ),
      );
    }

    // ── 6. Guest Account Provisioning / Linking ──────────────────────────────
    let linkedUser: User | null = userEntity;
    let accountStatus: string = isGuest
      ? ACCOUNT_STATUS.NONE
      : ACCOUNT_STATUS.ACTIVE;

    let generatedPassword: string | undefined;

    // ── 7. Initialize Order Entity ──────────────────────────────────────────
    const confirmationToken = isGuest ? crypto.randomUUID() : null;
    const auditActor = isGuest
      ? {
          id: userEntity?.id ?? null,
          role: 'guest_user',
          roleType: 'guest_user',
        }
      : (user ?? {
          id: userEntity?.id ?? null,
          role: 'user',
          roleType: 'user',
        });

    const orders = new Orders();
    orders.shipping_method = createOrderDto.shipping_method ?? 'DELIVERY';
    orders.status = ORDER_STATUS.PENDING;
    orders.payment_status = PAYMENT_STATUS.PENDING;
    orders.status_history = [
      { status: ORDER_STATUS.PENDING, at: new Date().toISOString() },
    ];
    orders.order_id = this.generateOrderNumber();
    orders.checkout_type = isGuest ? CHECKOUT_TYPE.GUEST : CHECKOUT_TYPE.USER;
    orders.confirmation_token = confirmationToken;
    orders.user = linkedUser;
    orders.total = 0;

    applyAudit(orders, auditActor, true);
    const { finalOrder, payment_id } =
      await this.ordersRepository.manager.transaction(async (manager) => {
        const quote = await this.quote(createOrderDto, manager);
        if (quote.quote_token !== createOrderDto.quote_token) {
          throw new ConflictException({
            message:
              'Prices or exchange rates changed. Review the updated checkout total.',
            quote,
          });
        }
        const shop = await manager.findOneOrFail(Shop, {
          where: { id: quote.shop_id }, relations: ['vendor'],
        });
        if (checkoutGuest && Number(user.vendorId) !== shop.vendor.id) {
          throw new ForbiddenException('Checkout token belongs to a different shop');
        }
        if (!isGuest && userEntity?.vendor?.id !== shop.vendor.id) {
          throw new ForbiddenException('Customer account belongs to a different shop');
        }
        if (checkoutGuest) {
          const matches = await manager.find(User, {
            where: { email: user.email, vendor: { id: shop.vendor.id }, is_deleted: false },
            lock: { mode: 'pessimistic_write' },
          });
          const receiptOnly = user.registered || matches.some(row => row.user_type !== USER_TYPE.GUEST);
          linkedUser = receiptOnly ? null : matches[0] ??
            await this.adoptLegacyGuest(user.email, shop, manager) ?? await manager.save(User, manager.create(User, {
            email: user.email,
            name: createOrderDto.shipping?.contact_name ?? createOrderDto.billing.contact_name,
            phone: createOrderDto.shipping?.contact_phone ?? createOrderDto.billing.contact_phone,
            user_type: USER_TYPE.GUEST, status: STATUS.ACTIVE, is_active: true,
            vendor: shop.vendor,
          }));
        }
        if (isGuest && !checkoutGuest && linkedUser?.vendor?.id && linkedUser.vendor.id !== shop.vendor.id) {
          throw new ForbiddenException('Guest account belongs to a different shop');
        }
        if (isGuest && !checkoutGuest && linkedUser?.vendor?.id !== shop.vendor.id) {
          const guestEmail = this.normalizeEmail(linkedUser?.email ?? createOrderDto.billing?.email);
          const guest = guestEmail ? await manager.findOne(User, {
            where: { email: guestEmail, user_type: USER_TYPE.GUEST,
              vendor: { id: shop.vendor.id }, is_deleted: false },
          }) : null;
          linkedUser = guest ?? await this.adoptLegacyGuest(guestEmail, shop, manager) ?? await manager.save(User, manager.create(User, {
            email: guestEmail, name: linkedUser?.name ?? createOrderDto.billing?.contact_name,
            phone: linkedUser?.phone ?? createOrderDto.billing?.contact_phone, user_type: USER_TYPE.GUEST,
            status: STATUS.ACTIVE, is_active: true, vendor: shop.vendor,
          }));
        }
        if (isGuest && linkedUser && createOrderDto.create_account) {
          linkedUser.vendor = shop.vendor;
          const result = await this.handleGuestCustomer(linkedUser, createOrderDto.create_account, manager);
          linkedUser = result.linkedUser;
          accountStatus = result.accountStatus;
          generatedPassword = result.password;
        }
        if (isDeliver) {
          orders.shippingAddress = await manager.save(ShippingAddress, manager.create(ShippingAddress, createOrderDto.shipping));
        }
        if (isDeliver || createOrderDto.billing?.address) {
          orders.billingAddress = await manager.save(BillingAddress, manager.create(BillingAddress, createOrderDto.billing));
        }
        orders.user = linkedUser;
        orders.shop = { id: quote.shop_id } as Shop;
        orders.currency = quote.currency;
        const ordersSaved = await manager.save(Orders, orders);
        await this.processOrderItems(
          await this.resolveProductsToOrder(createOrderDto),
          ordersSaved,
          checkoutGuest ? null : linkedUser?.id ?? null,
          createOrderDto.checkout_source ?? CHECKOUT_SOURCE.BUY_NOW,
          isDeliver,
          auditActor,
          manager,
          quote,
        );
        ordersSaved.total = Number(quote.total);
        ordersSaved.offer_code =
          createOrderDto.offer_code?.trim().toUpperCase() || null;
        ordersSaved.offer_discount_amount = Number(quote.order_discount);
        await manager.update(Shop, quote.shop_id, { currency_locked: true });
        if (ordersSaved.offer_code)
          await this.offerService.markCodeAsUsed(
            ordersSaved.offer_code,
            ordersSaved.id,
            manager,
          );
        await manager.save(Orders, ordersSaved);
        const payment = manager.create(Payment, {
          user: linkedUser,
          data_id: ordersSaved.id,
          data_type: DATA_TYPE.ORDER_PAYMENT,
          payment_method: PAYMENT_METHOD.CASH,
          amount: ordersSaved.total,
          payment_status: PAYMENT_STATUS_METHOD.PENDING,
          txn_type: TXN_TYPE.CUSTOMER,
          reference_number: `COD-${ordersSaved.id}`,
          is_checked: 'N',
          is_processed: 'N',
          country: 'LK',
        });
        const savedPayment = await manager.save(payment);
        await recordPosition(manager, ordersSaved.id, 'Checkout');
        return { finalOrder: ordersSaved, payment_id: savedPayment.id };
      });

    let credentialsSent = false;
    if (generatedPassword && linkedUser) {
      try {
        await this.mailService.sendAccountCredentialsEmail(linkedUser, generatedPassword);
        credentialsSent = true;
      } catch {
        this.logger.error('Could not deliver checkout account credentials');
      }
    }

    try {
      await this.notifyOrderPlaced(finalOrder, createOrderDto);
    } catch (error) {
      this.logger.error('Order notification failed', error);
    }

    return {
      order_id: finalOrder.order_id,
      order_number: finalOrder.order_id,
      checkout_type: finalOrder.checkout_type,
      payment_method: createOrderDto.payment_method ?? PAYMENT_METHOD.CASH,
      tracking_id: null,
      confirmation_token: confirmationToken,
      account: {
        status: accountStatus,
        credentials_sent: credentialsSent,
      },
      payment_id,
      gatewayUrl: null,
      payment: {
        required: false,
        gateway_url: null,
      },
    };
  }

  async quote(dto: CreateOrderDto, manager?: EntityManager) {
    const quote = await this.pricingService.quote(
      {
        product: await this.resolveProductsToOrder(dto),
        shipping_method: dto.shipping_method,
      },
      manager,
    );
    const code = dto.offer_code?.trim().toUpperCase();
    const offer = code
      ? await this.offerService.validateOfferCode(
          { code, items: dto.product } as any,
          Number(quote.subtotal),
          manager,
        )
      : null;
    const orderDiscount = roundMoney(
      D.min(
        offer?.discount_amount || 0,
        new D(quote.subtotal).minus(quote.discount),
      ),
      quote.currency,
    );
    const allocations = allocateMoney(
      orderDiscount,
      quote.lines.map((line) =>
        new D(line.subtotal).minus(line.discount).toString(),
      ),
      quote.currency,
    );
    const lines = quote.lines.map((line, index) => ({
      ...line,
      order_discount_amount: allocations[index],
    }));
    const result = {
      ...quote,
      lines,
      offer_code: code || null,
      order_discount: orderDiscount,
      total: roundMoney(
        D.max(0, new D(quote.total).minus(orderDiscount)),
        quote.currency,
      ),
    };
    return { ...result, quote_token: this.pricingService.token(result) };
  }

  // ─── Resolve the list of {product_id, variation_id, qty} to order ──────────
  private buildCheckoutUserAddress(
    address: CreateShippingAddressDto | CreateBillingAddressDto,
    type: ADDRESS_TYPE,
    groupId: string,
    isDefault: string,
    userId: number | null,
  ): CreateUserAddressDto {
    const userAddress = { ...address } as CreateUserAddressDto;
    userAddress.group_id = groupId;
    userAddress.is_default = isDefault;
    userAddress.type = type;
    userAddress.email = address.email;
    userAddress.contact_name = address.contact_name;
    userAddress.contact_phone = address.contact_phone;

    if (userId) {
      userAddress.user_id = userId;
    }

    return userAddress;
  }

  // ─── GET /orders/:orderNumber/confirmation ──────────────────────────────────
  async getOrderConfirmation(orderNumber: string, confirmationToken: string) {
    const order = await this.ordersRepository.findOne({
      where: { order_id: orderNumber },
      relations: [
        'orderProducts',
        'orderProducts.product',
        'orderProducts.productAttributeCombination',
        'shippingAddress',
        'billingAddress',
        'user',
      ],
    });

    if (!order) throw new NotFoundException('Order not found');
    if (
      !order.confirmation_token ||
      order.confirmation_token !== confirmationToken
    ) {
      throw new UnauthorizedException('Invalid confirmation token');
    }

    const payment = await this.paymentRepository.findOne({
      where: {
        data_type: DATA_TYPE.ORDER_PAYMENT,
        data_id: order.id,
      },
      order: { id: 'DESC' },
    });

    return {
      order_id: order.order_id,
      order_number: order.order_id,
      tracking_id: order.tracking_id,
      waybill_number: order.waybill_number,
      status: order.status,
      payment_status: order.payment_status,
      payment_method: payment?.payment_method ?? PAYMENT_METHOD.CASH,
      checkout_type: order.checkout_type,
      customer_name:
        order.user?.name || order.shippingAddress?.contact_name || 'Customer',
      customer_email: order.user?.email || order.billingAddress?.email || null,
      customer_phone:
        order.user?.phone || order.shippingAddress?.contact_phone || null,
      total: order.total,
      shipping_method: order.shipping_method,
      shippingAddress: order.shippingAddress,
      items: order.orderProducts?.map((op) => ({
        product_name: op.product?.name,
        variation: op.productAttributeCombination?.variation,
        qty: op.qty,
        unit_price: op.purchase_price,
        tax: op.tax_amount,
        discount: op.discount_amount,
        order_discount: op.order_discount_amount,
        processing_fee: op.processing_fee,
        shipping_cost: op.shipping_cost,
      })),
      created_at: order.created_datetime,
    };
  }

  async view(createOrderDto: CreateOrderDto, ownerId?: number) {
    const vendorId = createOrderDto.vendor_id;
    const orderIdRaw = createOrderDto.order_id;
    validateParams(createOrderDto, ['order_id']);

    const relations = [
      'orderProducts.product',
      'orderProducts.product.shop',
      'orderProducts.product.shop.vendor',
      'orderProducts.productAttributeCombination',
      'orderProducts.refund_requests',
      'shippingAddress',
      'billingAddress',
      'user',
    ];

    let order = null;
    if (!isNaN(Number(orderIdRaw))) {
      const whereCondition: any = { id: Number(orderIdRaw) };
      if (ownerId) whereCondition.user = { id: ownerId };
      if (vendorId) {
        whereCondition.orderProducts = {
          product: {
            shop: {
              vendor: {
                id: vendorId,
              },
            },
          },
        };
      }
      order = await this.ordersRepository.findOne({
        where: whereCondition,
        relations,
      });
    }

    if (!order) {
      const whereCondition: any = { order_id: String(orderIdRaw) };
      if (ownerId) whereCondition.user = { id: ownerId };
      if (vendorId) {
        whereCondition.orderProducts = {
          product: {
            shop: {
              vendor: {
                id: vendorId,
              },
            },
          },
        };
      }
      order = await this.ordersRepository.findOne({
        where: whereCondition,
        relations,
      });
    }

    if (!order) return null;

    const originalUser = order.user;
    this.formatOrderUser(order);

    let userOrdersCount = 0;
    const vendorProductCondition = vendorId
      ? { product: { shop: { vendor: { id: vendorId } } } }
      : { product: { shop: { vendor: null } } };

    if (originalUser?.id) {
      userOrdersCount = await this.ordersRepository.count({
        where: {
          user: { id: originalUser.id },
          orderProducts: vendorProductCondition,
        },
      });
    }

    // Query payment record for slip image and bank transfer details
    const payment = await this.paymentRepository.findOne({
      where: {
        data_type: DATA_TYPE.ORDER_PAYMENT,
        data_id: order.id,
      },
      order: { id: 'DESC' },
    });

    const paymentImage = payment?.ref_image ?? null;
    const paymentMethod = payment?.payment_method ?? PAYMENT_METHOD.CASH;

    return {
      ...order,
      payment_method: paymentMethod,
      payment_image: paymentImage,
      payment_slip: paymentImage,
      transaction_reference: payment?.bank_ref_id ?? null,
      payment_notes: payment?.remark ?? null,
      user_orders_count: userOrdersCount,
    };
  }

  async list(createOrderDto: CreateOrderDto) {
    const {
      user_id,
      order_type,
      vendor_id,
      shop_id,
      date_from,
      date_to,
      guest_id,
      status,
      name,
      search_term,
      sub_admin_id,
      page,
      limit,
    } = createOrderDto;
    const effectiveUserId = Number(user_id || guest_id);

    validateParams(createOrderDto, ['page', 'limit']);
    const query = this.ordersRepository.createQueryBuilder('order');

    // Add relations
    query
      .leftJoinAndSelect('order.orderProducts', 'orderProducts')
      .leftJoinAndSelect('orderProducts.product', 'products')
      .leftJoin('products.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('vendor.sub_admin', 'sub_admin')
      .leftJoinAndSelect(
        'orderProducts.productAttributeCombination',
        'productAttributeCombination',
      )
      .leftJoinAndSelect('order.shippingAddress', 'shippingAddress')
      .leftJoinAndSelect('order.billingAddress', 'billingAddress')
      .leftJoinAndSelect('order.user', 'user');

    // Filter by status
    if (status) {
      query.andWhere('order.status = :status', { status });
    }
    if (shop_id) {
      query.andWhere('shop.id = :shop_id', { shop_id });
    }
    if (order_type == 'VENDOR') {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }
    if (order_type == 'IN_HOUSE') {
      query.andWhere('products.shop is null');
    }

    if (date_from && date_to) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);

      query.andWhere(
        'order.created_datetime BETWEEN :adjustedDateFrom AND :adjustedDateTo',
        {
          adjustedDateFrom,
          adjustedDateTo,
        },
      );
    } else if (date_from) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);
      query.andWhere('order.created_datetime >= :adjustedDateFrom', {
        adjustedDateFrom,
      });
    } else if (date_to) {
      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime <= :adjustedDateTo', {
        adjustedDateTo,
      });
    }

    // Filter by customer_id
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('user.id = :effectiveUserId', { effectiveUserId });
    }
    const searchTerm =
      search_term?.trim() ||
      (createOrderDto as any).search?.trim() ||
      name?.trim();
    if (searchTerm) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('order.order_id LIKE :searchTerm', {
            searchTerm: `%${searchTerm}%`,
          })
            .orWhere("REPLACE(order.tracking_id, '-', '') LIKE :tracking", {
              tracking: '%' + searchTerm.replace(/-/g, '').toUpperCase() + '%',
            })
            .orWhere('user.name LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('user.phone LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('user.email LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('shippingAddress.contact_name LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('shippingAddress.contact_phone LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('billingAddress.contact_name LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('billingAddress.contact_phone LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('billingAddress.email LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            });
        }),
      );
    }
    if (sub_admin_id) {
      query.andWhere('sub_admin.id = :sub_admin_id', { sub_admin_id });
    }
    query.distinct(true);

    query.orderBy('order.created_datetime', 'DESC');

    // Pagination
    const result = await paginate(query, page, limit);
    if (result && Array.isArray(result.data) && result.data.length > 0) {
      const orderIds = result.data.map((o) => o.id);
      const payments = await this.paymentRepository.find({
        where: {
          data_type: DATA_TYPE.ORDER_PAYMENT,
          data_id: In(orderIds),
        },
      });
      const paymentMap = new Map<number, Payment>();
      for (const p of payments) {
        paymentMap.set(Number(p.data_id), p);
      }
      result.data.forEach((order) => {
        const payment = paymentMap.get(order.id);
        (order as any).payment_method =
          payment?.payment_method ?? PAYMENT_METHOD.CASH;
        (order as any).payment_image = payment?.ref_image ?? null;
        (order as any).payment_slip = payment?.ref_image ?? null;
        this.formatOrderUser(order);
      });
    }
    return result;
  }

  // ─── Handle guest customer: find/create user if needed ─────────────────────
  private normalizeEmail(email?: string | null): string | null {
    const normalizedEmail = email?.trim().toLowerCase();
    return normalizedEmail || null;
  }

  private async adoptLegacyGuest(email: string | null, shop: Shop, manager: EntityManager): Promise<User | null> {
    if (!email) return null;
    const candidates = await manager.query(`
      SELECT u.id FROM users u INNER JOIN orders o ON o.userId = u.id
      WHERE u.email = ? AND u.user_type = 'GUEST' AND u.is_deleted = 0 AND u.vendorId IS NULL
      GROUP BY u.id HAVING COUNT(DISTINCT o.shopId) = 1 AND MIN(o.shopId) = ? LIMIT 1
    `, [email, shop.id]);
    if (!candidates.length) return null;
    const guest = await manager.findOne(User, {
      where: { id: candidates[0].id }, relations: ['vendor'], lock: { mode: 'pessimistic_write' },
    });
    if (!guest || guest.vendor) return null;
    guest.vendor = shop.vendor;
    return manager.save(User, guest);
  }

  async exportOrdersToExcel(createOrderDto: CreateOrderDto, res: any) {
    const {
      user_id,
      order_type,
      vendor_id,
      shop_id,
      date_from,
      date_to,
      guest_id,
      status,
      name,
      search_term,
      sub_admin_id,
    } = createOrderDto;

    const query = this.ordersRepository.createQueryBuilder('order');

    // Add relations
    query
      .leftJoinAndSelect('order.orderProducts', 'orderProducts')
      .leftJoinAndSelect('orderProducts.product', 'products')
      .leftJoin('products.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('vendor.sub_admin', 'sub_admin')
      .leftJoinAndSelect(
        'orderProducts.productAttributeCombination',
        'productAttributeCombination',
      )
      .leftJoinAndSelect('order.shippingAddress', 'shippingAddress')
      .leftJoinAndSelect('order.billingAddress', 'billingAddress')
      .leftJoinAndSelect('order.user', 'user');

    // Filter by status
    if (status) {
      query.andWhere('order.status = :status', { status });
    }
    if (shop_id) {
      query.andWhere('shop.id = :shop_id', { shop_id });
    }
    if (order_type == 'VENDOR') {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }
    if (order_type == 'IN_HOUSE') {
      query.andWhere('products.shop is null');
    }

    if (date_from && date_to) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);

      query.andWhere(
        'order.created_datetime BETWEEN :adjustedDateFrom AND :adjustedDateTo',
        {
          adjustedDateFrom,
          adjustedDateTo,
        },
      );
    } else if (date_from) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);
      query.andWhere('order.created_datetime >= :adjustedDateFrom', {
        adjustedDateFrom,
      });
    } else if (date_to) {
      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime <= :adjustedDateTo', {
        adjustedDateTo,
      });
    }

    // Filter by customer_id
    const effectiveUserId = Number(user_id ?? guest_id);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('user.id = :effectiveUserId', { effectiveUserId });
    }
    const searchTerm =
      search_term?.trim() ||
      (createOrderDto as any).search?.trim() ||
      name?.trim();
    if (searchTerm) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('order.order_id LIKE :searchTerm', {
            searchTerm: `%${searchTerm}%`,
          })
            .orWhere("REPLACE(order.tracking_id, '-', '') LIKE :tracking", {
              tracking: '%' + searchTerm.replace(/-/g, '').toUpperCase() + '%',
            })
            .orWhere('user.name LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('user.phone LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('user.email LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('shippingAddress.contact_name LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('shippingAddress.contact_phone LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('billingAddress.contact_name LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('billingAddress.contact_phone LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            })
            .orWhere('billingAddress.email LIKE :searchTerm', {
              searchTerm: `%${searchTerm}%`,
            });
        }),
      );
    }
    if (sub_admin_id) {
      query.andWhere('sub_admin.id = :sub_admin_id', { sub_admin_id });
    }
    query.distinct(true);

    query.orderBy('order.created_datetime', 'DESC');
    const orders = await query.getMany();

    if (orders.length > 0) {
      const orderIds = orders.map((o) => o.id);
      const payments = await this.paymentRepository.find({
        where: {
          data_type: DATA_TYPE.ORDER_PAYMENT,
          data_id: In(orderIds),
        },
      });
      const paymentMap = new Map<number, Payment>();
      for (const p of payments) {
        paymentMap.set(Number(p.data_id), p);
      }
      for (const o of orders) {
        const p = paymentMap.get(o.id);
        (o as any).payment_method = p?.payment_method ?? PAYMENT_METHOD.CASH;
      }
    }

    const headers = [
      { header: 'Order ID', key: 'order_id', width: 20 },
      { header: 'Order Date', key: 'created_datetime', width: 25 },
      { header: 'Customer Name', key: 'user_name', width: 25 },
      { header: 'Customer Phone', key: 'user_phone', width: 20 },
      { header: 'Total Amount', key: 'total', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Payment Status', key: 'payment_status', width: 20 },
      { header: 'Payment Method', key: 'payment_method', width: 20 },
    ];

    const data = orders.map((order) => {
      this.formatOrderUser(order);
      return {
        order_id: order.order_id,
        created_datetime: order.created_datetime
          ? new Date(order.created_datetime).toLocaleDateString('en-GB')
          : '',
        user_name: order.user?.name ?? '',
        user_phone: order.user?.phone ?? '',
        total: order.total ?? 0,
        status: order.status,
        payment_status: order.payment_status,
        payment_method: (order as any).payment_method ?? '',
      };
    });

    const fileName = `orders_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async count(createOrderDto: CreateOrderDto): Promise<number> {
    const { vendor_id, shop_id, user_id, guest_id, sub_admin_id } =
      createOrderDto;

    // Create a query builder
    const query = this.ordersRepository.createQueryBuilder('order');

    // Add necessary joins
    query
      .leftJoin('order.orderProducts', 'orderProducts')
      .leftJoin('orderProducts.product', 'products')
      .leftJoin('products.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('vendor.sub_admin', 'sub_admin')
      .leftJoin('order.user', 'user');
    query.select(orderCountColumns);

    // Add filters

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (shop_id) {
      query.andWhere('shop.id = :shop_id', { shop_id });
    }

    const effectiveUserId = Number(user_id ?? guest_id);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('user.id = :effectiveUserId', { effectiveUserId });
    }

    if (sub_admin_id) {
      query.andWhere('sub_admin.id = :sub_admin_id', { sub_admin_id });
    }

    // Return count
    return await query.getRawOne();
  }

  generateOrderNumber() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; // Uppercase letters and numbers
    let randomString = '';

    // Generate a random string of 6 characters
    for (let i = 0; i < 6; i++) {
      const randomIndex = Math.floor(Math.random() * chars.length);
      randomString += chars[randomIndex];
    }

    const timestamp = Date.now().toString(36).toUpperCase(); // Convert timestamp to base-36 and uppercase it
    // Combine timestamp and random string
    return `${timestamp}-${randomString}`;
  }

  findAll() {
    return `This action returns all orders`;
  }

  findOne(id: number) {
    return `This action returns a #${id} order`;
  }

  update(id: number, updateOrderDto: UpdateOrderDto) {
    return `This action updates a #${id} order`;
  }

  remove(id: number) {
    return `This action removes a #${id} order`;
  }

  async fulfillmentVendors(user: any) {
    if (user.roleType !== 'admin') throw new ForbiddenException();
    return this.ordersRepository
      .createQueryBuilder('o')
      .innerJoin('o.shop', 'shop')
      .innerJoin('shop.vendor', 'vendor')
      .select('vendor.id', 'id')
      .addSelect('MIN(shop.name)', 'name')
      .groupBy('vendor.id')
      .orderBy('name')
      .getRawMany();
  }

  async updateDeliveryAmounts(
    id: number,
    amounts: Record<string, number>,
    user: any,
  ) {
    if (user.roleType !== 'admin') throw new ForbiddenException();
    const fields = [
      'collected',
      'outbound_fee',
      'return_fee',
      'remitted',
      'refunded',
      'fee_offset',
    ];
    if (
      !amounts ||
      !Object.keys(amounts).length ||
      Object.entries(amounts).some(
        ([k, v]) =>
          !fields.includes(k) ||
          typeof v !== 'number' ||
          !Number.isFinite(v) ||
          v < 0 ||
          v >= 1e13 ||
          Number(v.toFixed(2)) !== v,
      )
    )
      throw new BadRequestException(
        'Provide nonnegative monetary amounts with up to two decimals',
      );
    return this.ordersRepository.manager.transaction(async (manager) => {
      const order = await manager.findOneOrFail(Orders, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      const repo = manager.getRepository(OrderDelivery);
      if (order.payment_status === PAYMENT_STATUS.PAID) {
        const delivery = await repo.findOneBy({ order_id: id });
        if (!delivery) throw new NotFoundException('Delivery not found');
        for (const field of ['collected', 'remitted', 'fee_offset'] as const) {
          const recorded = delivery[field];
          if (amounts[field] != null && recorded != null && amounts[field] !== Number(recorded))
            throw new ConflictException('Cannot overwrite confirmed cash amounts');
        }
      }
      const result = await repo.update({ order_id: id }, amounts);
      if (!result.affected) throw new NotFoundException('Delivery not found');
      await recordPosition(manager, id, 'Delivery amounts', user.id);
      return repo.findOneBy({ order_id: id });
    });
  }

  async fulfillmentQueue(
    user: any,
    vendorId?: number,
    page = 1,
    status?: string,
  ) {
    const admin = user.role === 'admin' && user.roleType === 'admin';
    if (!admin && !(user.role === 'vendor' && user.roleType === 'vendor'))
      throw new ForbiddenException();
    const query = this.ordersRepository
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .addSelect('vendor.id')
      .leftJoinAndSelect('o.shippingAddress', 'address')
      .leftJoin('o.orderProducts', 'item')
      .leftJoin('item.product', 'snapshot')
      .leftJoin('item.productAttributeCombination', 'variant');
    if (!admin || vendorId)
      query.where('vendor.id = :vendorId', {
        vendorId: admin ? vendorId : user.id,
      });
    if (status) query.andWhere('o.status = :status', { status });
    query.select([
      'o.id',
      'o.order_id',
      'o.status',
      'o.created_datetime',
      'o.total',
      'o.currency',
      'o.tracking_id',
      'o.waybill_number',
      'o.status_history',
      'shop.id',
      'shop.name',
      'address.id',
      'address.contact_name',
      'address.contact_phone',
      'address.address',
      'address.city',
      'address.zip_code',
      'item.id',
      'item.qty',
      'snapshot.id',
      'snapshot.name',
      'variant.id',
      'variant.variation',
    ]);
    const [orders, total] = await query
      .orderBy('o.id', 'DESC')
      .skip((page - 1) * 25)
      .take(25)
      .getManyAndCount();
    return { orders, total };
  }

  async statusUpdate(id: number, status: string, user: any, note?: string) {
    if (!Number.isSafeInteger(id) || id < 1)
      throw new BadRequestException('Invalid order ID');
    let statusChanged = false;
    const updatedOrder = await this.ordersRepository.manager.transaction(async (manager) => {
      const order = await manager.findOne(Orders, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Order not found');
      const details = await manager.findOneOrFail(Orders, {
        where: { id },
        relations: [
          'shop',
          'shop.vendor',
          'orderProducts',
          'orderProducts.product',
          'orderProducts.productAttributeCombination',
        ],
      });
      const ownShop =
        user.role === 'vendor' &&
        user.roleType === 'vendor' &&
        Number(user.id) === details.shop?.vendor?.id;
      const admin = user.role === 'admin' && user.roleType === 'admin';
      if (
        !(status === 'CONFIRMED'
          ? ownShop
          : status === 'CANCELED'
            ? ownShop || admin
            : admin)
      )
        throw new ForbiddenException();
      if (order.status === status) return order;
      const transitions = {
        PENDING: ['CONFIRMED', 'CANCELED'],
        CONFIRMED: ['PROCESSING', 'CANCELED'],
        PROCESSING: ['DISPATCHED'],
        DISPATCHED: ['DELIVERED', 'DELIVERY_NOT_COMPLETE', 'FAILED_TO_DELIVER'],
        DELIVERED: ['RETURNED', 'HAND_OVER'],
        FAILED_TO_DELIVER: ['RETURNED'],
        DELIVERY_NOT_COMPLETE: ['DISPATCHED', 'FAILED_TO_DELIVER'],
        HAND_OVER: ['RETURNED'],
      };
      if (!transitions[order.status]?.includes(status))
        throw new ConflictException('Invalid order transition');
      statusChanged = true;
      if (
        status === 'CANCELED' &&
        (typeof note !== 'string' || !note.trim() || note.length > 2000)
      )
        throw new BadRequestException('Cancellation note required');
      if (note != null && (typeof note !== 'string' || note.length > 2000))
        throw new BadRequestException('Invalid status note');
      for (const line of details.orderProducts) {
        if (status === 'CANCELED' && line.hold_stock) {
          const listing = await manager.findOneOrFail(Product, {
            where: { id: line.product.original_product_id },
            relations: ['combination'],
          });
          const variant =
            line.productAttributeCombination?.original_variation_id;
          if (listing.catalog_product_id)
            await changeCatalogStock(
              manager,
              listing,
              variant,
              line.hold_stock,
            );
          else {
            await manager.increment(
              Product,
              { id: listing.id },
              'current_stock',
              line.hold_stock,
            );
            if (variant)
              await manager.increment(
                ProductAttributeCombination,
                { id: variant },
                'stock',
                line.hold_stock,
              );
          }
        }
        if (status === 'CANCELED' || status === 'PROCESSING')
          line.hold_stock = 0;
        line.status = status;
        await manager.save(line);
      }
      if (status === 'PROCESSING') {
        order.waybill_number = `WB-${new Date().getUTCFullYear()}-${String(id).padStart(8, '0')}`;
        order.tracking_id =
          'TRK-' +
          crypto
            .randomBytes(6)
            .toString('hex')
            .toUpperCase()
            .match(/.{4}/g)
            .join('-');
        const delivery = await manager.findOneBy(OrderDelivery, {
          order_id: order.id,
        });
        if (!delivery) {
          await manager.insert(OrderDelivery, {
            order_id: order.id,
            cod_due: order.total,
          });
        }
      }
      order.status = status;
      order.status_history = [
        ...(order.status_history ?? []),
        {
          status,
          at: new Date().toISOString(),
          ...(note?.trim() ? { note: note.trim() } : {}),
        },
      ];
      await manager.save(order);
      await recordPosition(manager, order.id, status, user.id);
      return order;
    });
    if (statusChanged && this.mailService) {
      try {
        const orderForEmail = await this.ordersRepository.findOne({
          where: { id: updatedOrder.id },
          relations: [
            'user',
            'billingAddress',
            'shippingAddress',
            'orderProducts',
            'orderProducts.product',
          ],
        });
        const email =
          orderForEmail?.user?.email ||
          orderForEmail?.shippingAddress?.email ||
          orderForEmail?.billingAddress?.email;
        if (email) {
          const name =
            orderForEmail.user?.name ||
            orderForEmail.shippingAddress?.contact_name ||
            orderForEmail.billingAddress?.contact_name ||
            'Customer';
          await this.mailService.sendOrderStatusEmail(
            { email, name },
            {
              id: orderForEmail.id,
              status: orderForEmail.status,
              number: orderForEmail.order_id,
              placedAt: orderForEmail.created_datetime,
              currency: orderForEmail.currency,
              total: orderForEmail.total,
              shippingMethod: orderForEmail.shipping_method,
              address: [
                orderForEmail.shippingAddress?.address,
                orderForEmail.shippingAddress?.city,
                orderForEmail.shippingAddress?.zip_code,
                orderForEmail.shippingAddress?.country,
              ]
                .filter(Boolean)
                .join(', ') || undefined,
              trackingId: orderForEmail.tracking_id,
              waybillNumber: orderForEmail.waybill_number,
              note: note?.trim() || undefined,
              items: (orderForEmail.orderProducts || []).map((line) => {
                const unitPrice = Number(line.purchase_price);
                const lineTotal =
                  unitPrice * Number(line.qty) +
                  Number(line.tax_amount || 0) +
                  Number(line.shipping_cost || 0) +
                  Number(line.processing_fee || 0) -
                  Number(line.discount_amount || 0) -
                  Number(line.order_discount_amount || 0);

                return {
                  name: line.product?.name || 'Product',
                  quantity: line.qty,
                  ...(Number.isFinite(unitPrice) ? { unitPrice } : {}),
                  ...(Number.isFinite(lineTotal) ? { lineTotal } : {}),
                };
              }),
            },
          );
        }
      } catch (error) {
        this.logger.error(
          `Order status email failed for order ${updatedOrder.id}`,
          error?.stack,
        );
      }
    }
    return updatedOrder;
  }

  async paymentStatusUpdate(
    id: number,
    vendor_id: number,
    status: string,
    user: any,
  ) {
    if (user.role !== 'admin' || user.roleType !== 'admin')
      throw new ForbiddenException();
    if (!Number.isSafeInteger(id) || id < 1)
      throw new BadRequestException('Invalid order ID');
    if (!Object.values(PAYMENT_STATUS).includes(status as PAYMENT_STATUS))
      throw new BadRequestException('Invalid payment status');

    await this.ordersRepository.manager.transaction(async (manager) => {
      const order = await manager.findOne(Orders, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.payment_status === status) return;
      if (order.payment_status === PAYMENT_STATUS.PAID)
        throw new ConflictException('Confirmed cash cannot be undone by changing payment status');

      const paid = status === PAYMENT_STATUS.PAID;
      if (paid && order.status !== ORDER_STATUS.HAND_OVER)
        throw new ConflictException('Record cash handover before confirming payment');
      const payment = await manager.findOne(Payment, {
        where: { data_type: DATA_TYPE.ORDER_PAYMENT, data_id: id },
        order: { id: 'DESC' },
        lock: { mode: 'pessimistic_write' },
      });
      if (payment && payment.payment_method !== PAYMENT_METHOD.CASH)
        throw new ConflictException('This action is for cash orders only');
      if (paid) {
        const delivery = await manager.findOneBy(OrderDelivery, { order_id: id });
        if (!delivery) throw new ConflictException('Delivery record missing');
        const due = Number(delivery.cod_due);
        if (
          due !== Number(order.total) ||
          (payment && Number(payment.amount) !== due) ||
          (delivery.collected != null && Number(delivery.collected) !== due) ||
          (delivery.remitted != null && Number(delivery.remitted) !== due) ||
          Number(delivery.fee_offset) > 0 ||
          Number(delivery.refunded) > 0
        ) throw new ConflictException('Reconcile delivery amounts before confirming full COD');
        await manager.update(OrderDelivery, { order_id: id }, { collected: due, remitted: due, fee_offset: 0 });
      }
      if (payment) {
        payment.payment_status = paid
          ? PAYMENT_STATUS_METHOD.SUCCESS
          : status === PAYMENT_STATUS.UNPAID
            ? PAYMENT_STATUS_METHOD.FAILED
            : PAYMENT_STATUS_METHOD.PENDING;
        payment.is_checked = status === PAYMENT_STATUS.PENDING ? 'N' : 'Y';
        payment.is_processed = paid ? 'Y' : 'N';
        await manager.save(payment);
      }
      await manager.update(Orders, id, { payment_status: status });
      await recordPosition(manager, id, 'Payment ' + status, user.id);
    });

    let createOrderDto = new CreateOrderDto();
    createOrderDto.vendor_id = vendor_id;
    createOrderDto.order_id = id;
    return this.view(createOrderDto);
  }

  groupId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; // Uppercase letters and numbers
    let randomString = '';

    // Generate a random string of 6 characters
    for (let i = 0; i < 3; i++) {
      const randomIndex = Math.floor(Math.random() * chars.length);
      randomString += chars[randomIndex];
    }

    const timestamp = Date.now().toString(36).toUpperCase(); // Convert timestamp to base-36 and uppercase it
    // Combine timestamp and random string
    return `${timestamp}${randomString}`;
  }

  /**
   * Send order confirmation emails to all vendors involved in the order
   */
  public async sendOrderConfirmationEmailsToVendors(
    order: Orders,
  ): Promise<void> {
    if (!order.orderProducts || order.orderProducts.length === 0) return;

    const notified = new Set<number>();

    for (const op of order.orderProducts) {
      const vendor = op.product?.shop?.vendor;
      if (vendor?.id && vendor.email && !notified.has(vendor.id)) {
        notified.add(vendor.id);

        const vendorProducts = order.orderProducts
          .filter((p) => p.product?.shop?.vendor?.id === vendor.id)
          .map((p) => `${p.product?.name || 'Product'} (Qty: ${p.qty})`)
          .join('\n           ');

        const emailBody = `Dear ${vendor.shop?.name ?? 'Vendor'},

          A new order has been placed by a customer on shop.bizbuddy.lk

          ORDER DETAILS
          ═══════════════════════════════════════════════
          Order ID: ${order.order_id}
          Order Date: ${new Date(order.created_datetime).toLocaleDateString(
            'en-US',
            {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            },
          )}
          YOUR PRODUCTS IN THIS ORDER
          ═══════════════════════════════════════════════
                    ${vendorProducts}

          Please review the order details and proceed with processing promptly. You can manage this order from your vendor dashboard on shop.bizbuddy.lk

          Timely delivery ensures a great customer experience and helps build your reputation on our platform.

          Best regards,
          The shop.bizbuddy.lk Team`;

        await this.mailService.sendSystemEmail(
          {
            email: vendor.email,
            name: vendor.shop?.name ?? 'Vendor',
          },
          `New Order Received - ${order.order_id}`,
          emailBody,
        );
      }
    }
  }

  private validateCheckoutAddresses(
    dto: CreateOrderDto,
    isDeliver: boolean,
  ): void {
    const requiredAddressFields = [
      'email',
      'contact_name',
      'contact_phone',
      'address_type',
      'country',
      'city',
      'zip_code',
      'address',
    ];

    validateParams(dto, ['billing']);
    validateParams(dto.billing, requiredAddressFields, 'billing');

    if (isDeliver) {
      validateParams(dto, ['shipping']);
      validateParams(
        dto.shipping,
        [...requiredAddressFields, 'district_id', 'city_id'],
        'shipping',
      );
      if (
        districtByCity[Number(dto.shipping.city_id)] !==
          Number(dto.shipping.district_id) ||
        !districtByCity[Number(dto.shipping.city_id)]
      ) {
        throw new BadRequestException(
          'Select a city within the delivery district',
        );
      }
    }
  }

  private async resolveProductsToOrder(
    dto: CreateOrderDto,
  ): Promise<
    Array<{ product_id: string; variation_id: number | null; qty: number }>
  > {
    if (!dto.product || dto.product.length === 0) {
      throw new BadRequestException('product[] is required for checkout');
    }

    for (const item of dto.product) {
      validateParams(item, ['qty', 'product_id']);
    }

    return dto.product.map((p) => ({
      product_id: p.product_id,
      variation_id: p.variation_id ?? null,
      qty: p.qty,
    }));
  }

  // ─── Process Order Items: Stock decrement, pricing, history, cart removal ───
  private async processOrderItems(
    items: Array<{
      product_id: string;
      variation_id: number | null;
      qty: number;
    }>,
    order: Orders,
    userId: number | null,
    checkoutSource: CHECKOUT_SOURCE,
    isDeliver: boolean,
    actor: any,
    manager: EntityManager,
    quote: any,
  ): Promise<void> {
    for (const item of items) {
      const product = await manager.findOne(Product, {
        where: { id: item.product_id },
        relations: [
          'shop',
          'shop.vendor',
          'brand',
          'category',
          'sub_category',
          'sub_sub_category',
          'sub_sub_sub_category',
          'combination',
          'combination.attributeValues',
        ],
      });
      const line = quote.lines.find(
        (row) =>
          row.product_id === item.product_id &&
          (row.variation_id || 0) === (item.variation_id || 0),
      );
      product.order_count = (product.order_count || 0) + item.qty;
      if (product.catalog_product_id) {
        await changeCatalogStock(
          manager,
          product,
          item.variation_id,
          -item.qty,
        );
        await manager.increment(
          Product,
          { id: product.id },
          'order_count',
          item.qty,
        );
      } else {
        const reserved = await manager
          .createQueryBuilder()
          .update(Product)
          .set({
            current_stock: () => 'current_stock - :qty',
            order_count: () => 'order_count + :qty',
          })
          .where('id = :id AND current_stock >= :qty', {
            id: product.id,
            qty: item.qty,
          })
          .execute();
        if (!reserved.affected)
          throw new ConflictException('Insufficient stock');
      }
      if (product.shop?.vendor?.id)
        await manager.increment(
          Vendor,
          { id: product.shop.vendor.id },
          'order_count',
          1,
        );
      if (!product.catalog_product_id && item.variation_id) {
        const reserved = await manager
          .createQueryBuilder()
          .update(ProductAttributeCombination)
          .set({ stock: () => 'stock - :qty' })
          .where('id = :id AND productId = :product AND stock >= :qty', {
            id: item.variation_id,
            product: product.id,
            qty: item.qty,
          })
          .execute();
        if (!reserved.affected)
          throw new ConflictException('Insufficient variant stock');
      }
      const history = await this.productHistoryService.cloneProductToHistory(
        product,
        manager,
      );
      const ordered = manager.create(OrderProduct, {
        orders: order,
        product: history,
        qty: item.qty,
        hold_stock: item.qty,
        wholesale_unit_charge: Number(
          roundMoney(
            new D(product.purchase_price || 0).mul(line.rate),
            quote.currency,
          ),
        ),
        purchase_price: Number(line.purchase_price),
        discount_amount: Number(line.discount_amount),
        tax_amount: Number(line.tax_amount),
        shipping_cost: Number(line.shipping_cost),
        processing_fee: Number(line.processing_fee),
        order_discount_amount: Number(line.order_discount_amount),
        is_shipping_multiply_qty: line.is_shipping_multiply_qty,
        productAttributeCombination: item.variation_id
          ? history.combination.find(
              (comb) => comb.original_variation_id === item.variation_id,
            )
          : null,
      });
      const savedLine = await manager.save(OrderProduct, ordered);
      const cost = product.catalog_product_id
        ? await manager.findOneBy(CatalogCost, {
            catalogId: product.catalog_product_id,
          })
        : null;
      const fx =
        cost && quote.currency !== 'LKR'
          ? await manager.findOneBy(ExchangeRateSet, { id: 1 })
          : null;
      const costRate =
        quote.currency === 'LKR'
          ? '1'
          : fx?.rates?.[quote.currency]
            ? rateFor('LKR', quote.currency, { ...fx.rates, LKR: '1' })
            : null;
      await event(
        manager,
        'LINE',
        {
          lineId: savedLine.id,
          catalogId: product.catalog_product_id,
          productId: product.id,
          variantId: item.variation_id,
          variant:
            product.combination.find((v) => v.id === item.variation_id)
              ?.variation ?? null,
          sku: product.sku,
          qty: item.qty,
          unitCost:
            cost && costRate
              ? Number(
                  roundMoney(
                    new D(cost.unitCost).mul(costRate),
                    quote.currency,
                  ),
                )
              : null,
        },
        order,
      );
      if (checkoutSource === CHECKOUT_SOURCE.CART && userId) {
        const cartItems = await manager.find(CartProduct, {
          where: {
            product: { id: item.product_id },
            cart: { user: { id: userId } },
          },
          relations: ['productAttributeCombination'],
        });
        const matching = cartItems.filter(
          (row) =>
            (row.productAttributeCombination?.id || 0) ===
            (item.variation_id || 0),
        );
        if (matching.length) await manager.remove(CartProduct, matching);
      }
    }
  }

  private async handleGuestCustomer(
    guestUser: User,
    createAccount: boolean,
    manager: EntityManager,
  ): Promise<{ linkedUser: User | null; accountStatus: string; password?: string }> {
    const shouldCreateAccount =
      createAccount === true || String(createAccount).toLowerCase() === 'true';

    if (!shouldCreateAccount) {
      return { linkedUser: guestUser, accountStatus: ACCOUNT_STATUS.NONE };
    }

    const accountEmail = this.normalizeEmail(guestUser.email);
    const accountName = guestUser.name || 'Customer';

    if (!accountEmail) {
      throw new BadRequestException(
        'Customer email is required to create an account',
      );
    }

    if (guestUser.user_type !== USER_TYPE.GUEST) {
      return { linkedUser: guestUser, accountStatus: ACCOUNT_STATUS.ACTIVE };
    }

    const tempPassword = crypto.randomBytes(12).toString('hex');
    const hashedPassword = await bcrypt.hash(tempPassword, 10);
    const nameParts = accountName.trim().split(' ').filter(Boolean);
    const firstName = nameParts[0] ?? accountName;
    const lastName = nameParts.slice(1).join(' ') || firstName;

    guestUser.user_type = USER_TYPE.NON_CORPORATE;
    guestUser.f_name = firstName;
    guestUser.l_name = lastName;
    guestUser.password = hashedPassword;
    guestUser.status = STATUS.ACTIVE;
    guestUser.is_active = true;
    const savedUser = await manager.save(User, guestUser);

    return { linkedUser: savedUser, accountStatus: ACCOUNT_STATUS.ACTIVE, password: tempPassword };
  }

  // ─── Post-order confirmation and COD payment ───────────────
  private async notifyOrderPlaced(
    finalOrder: Orders,
    dto: CreateOrderDto,
  ): Promise<void> {
    // 2. Customer Confirmation Email (for CASH orders)
    const recipient = dto.shipping?.email ? dto.shipping : dto.billing;
    if (recipient?.email && dto.payment_method === PAYMENT_METHOD.CASH) {
      const freshForEmail = await this.ordersRepository.findOne({
        where: { id: finalOrder.id },
        relations: [
          'orderProducts',
          'orderProducts.product',
          'orderProducts.productAttributeCombination',
          'shippingAddress',
          'billingAddress',
          'user',
        ],
      });
      if (freshForEmail) {
        try {
          await this.mailService.sendOrderStatusEmail(
            {
              email: recipient.email,
              name:
                recipient.contact_name ??
                'Customer',
            },
            {
              id: freshForEmail.id,
              number: freshForEmail.order_id,
              placedAt: freshForEmail.created_datetime,
              status: freshForEmail.status,
              currency: freshForEmail.currency,
              total: freshForEmail.total,
              shippingMethod: freshForEmail.shipping_method,
              address: [
                freshForEmail.shippingAddress?.address,
                freshForEmail.shippingAddress?.city,
                freshForEmail.shippingAddress?.zip_code,
                freshForEmail.shippingAddress?.country,
              ]
                .filter(Boolean)
                .join(', ') || undefined,
              items: (freshForEmail.orderProducts || []).map((line) => ({
                name: line.product?.name || 'Product',
                quantity: line.qty,
                unitPrice: Number(line.purchase_price),
                lineTotal:
                  Number(line.purchase_price) * Number(line.qty) +
                  Number(line.tax_amount || 0) +
                  Number(line.shipping_cost || 0) +
                  Number(line.processing_fee || 0) -
                  Number(line.discount_amount || 0) -
                  Number(line.order_discount_amount || 0),
              })),
            },
          );
        } catch (err) {
          this.logger.error('Customer confirmation email failed', err);
        }
      }
    }

    // 3. Vendor Notification Emails (for CASH orders)
    if (dto.payment_method === PAYMENT_METHOD.CASH) {
      const freshOrder = await this.ordersRepository.findOne({
        where: { id: finalOrder.id },
        relations: [
          'orderProducts',
          'orderProducts.product',
          'orderProducts.product.shop',
          'orderProducts.product.shop.vendor',
        ],
      });
      if (freshOrder) {
        const notified = new Set<number>();
        for (const op of freshOrder.orderProducts ?? []) {
          const vendor = op.product?.shop?.vendor;
          if (vendor?.id && vendor.email && !notified.has(vendor.id)) {
            notified.add(vendor.id);
            try {
              await this.sendOrderConfirmationEmailsToVendors(freshOrder);
            } catch (err) {
              this.logger.error('Vendor email send failed', err);
            }
          }
        }
      }
    }
  }

  private formatOrderUser(order: Orders): any {
    if (!order) return order;

    if (order.user) {
      const isGuest =
        order.user.user_type === USER_TYPE.GUEST ||
        order.checkout_type === CHECKOUT_TYPE.GUEST;
      (order.user as any).is_guest = isGuest;
      if (isGuest && !(order.user as any).guest_id) {
        (order.user as any).guest_id = order.user.id;
      }
    } else if (order.shippingAddress || order.billingAddress) {
      const guestName =
        order.shippingAddress?.contact_name ||
        order.billingAddress?.contact_name ||
        '';
      const guestPhone =
        order.shippingAddress?.contact_phone ||
        order.billingAddress?.contact_phone ||
        '';
      const guestEmail = order.billingAddress?.email || '';

      order.user = {
        id: null,
        guest_id: null,
        f_name: guestName,
        l_name: null,
        name: guestName,
        phone: guestPhone,
        email: guestEmail,
        image: null,
        status: 'ACTIVE',
        is_guest: true,
      } as any;
    }

    return order.user;
  }
}
