import { OrderProduct } from '../order-product/entities/order-product.entity';
import { changeCatalogStock } from '../wholesale/catalog-stock';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DATA_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PAYMENT_STATUS_METHOD,
} from 'src/utils/types';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Between, Repository } from 'typeorm';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { Payment } from './entities/payment.entity';
import { Subscription } from 'rxjs';
import { SubscriptionPlan } from 'src/subscription-plan/entities/subscription-plan.entity';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { validateParams } from 'src/common/helpers/validator.helper';
import { ExcelExportHelper, paginate } from 'src/common/helpers/common.helper';
import { VendorService } from 'src/vendor/vendor.service';
import { User } from 'src/user/entities/user.entity';
import { Shop } from 'src/shop/entities/shop.entity';
import { Orders } from 'src/orders/entities/order.entity';
import { ConfigurationService } from 'src/configuration/configuration.service';
import { AddCartDto } from 'src/cart/dto/add-cart.dto';
import { CartService } from 'src/cart/cart.service';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { Product } from 'src/product/entities/product.entity';
import { VendorBankDetails } from 'src/vendor/entities/vendor-bank-details.entity';
import * as dayjs from 'dayjs';
import { randomBytes } from 'crypto';
import axios from 'axios';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
    @InjectRepository(SubscriptionPlan)
    private subscriptionPlanRepository: Repository<SubscriptionPlan>,
    @InjectRepository(BundlePackage)
    private bundlePackageRepository: Repository<BundlePackage>,
    @InjectRepository(BundlePackageVendor)
    private bundlePackageVendorRepository: Repository<BundlePackageVendor>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Orders)
    private orderRepository: Repository<Orders>,
    @InjectRepository(ProductAttributeCombination)
    private productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    private readonly vendorService: VendorService,
    private readonly configService: ConfigurationService,
    private readonly cartService: CartService,
  ) {}

  // async createPayment(createPaymentDto: CreatePaymentDto): Promise<{ payment: Payment, gatewayUrl?: string }> {
  //   const { vendor_id, user_id, data_id, data_type, payment_method, remark, ref_image, return_url_base } = createPaymentDto;

  //   validateParams(createPaymentDto, ['data_id', 'data_type', 'payment_method']);
  //   const isUserContext = data_type === DATA_TYPE.ORDER_PAYMENT;
  //   const isVendorContext = !isUserContext;

  //   if (isUserContext && !user_id) throw new BadRequestException('User ID required for ORDER_PAYMENT');
  //   if (isVendorContext && !vendor_id) throw new BadRequestException('Vendor ID required for this data_type');

  //   let city = null;
  //   let surname = null;
  //   let forename = null;
  //   let address = null;
  //   let email = null;

  //   let vendor = null;
  //   let user = null;

  //   if (vendor_id) {
  //     vendor = await this.vendorRepository.findOne({
  //       where: { id: vendor_id },
  //       relations: ['subscriptionPlan'],
  //     });
  //     if (!vendor) throw new NotFoundException('Vendor not found');

  //     const shop = await this.shopRepository.findOne({
  //       where: { vendor: { id: vendor_id } },
  //       relations: ['vendor'],
  //     });
  //     if (!shop) throw new NotFoundException('Shop not found');

  //     if (isVendorContext) {
  //       city = shop.city;
  //       surname = shop.vendor.l_name;
  //       forename = shop.vendor.f_name;
  //       address = shop.address_line1;
  //       email = shop.vendor.email;
  //     }
  //   }

  //   if (user_id) {
  //     user = await this.userRepository.findOne({
  //       where: { id: user_id },
  //       relations: ['address'],
  //     });
  //     if (!user) throw new NotFoundException('User not found');

  //     if (isUserContext) {
  //       surname = user.l_name;
  //       forename = user.f_name;
  //       email = user.email;

  //       const defaultAddress = user.address.find(addr => addr.is_default === 'Y');
  //       address = defaultAddress?.address ?? null;
  //       city = defaultAddress?.city ?? null;
  //     }
  //   }

  //   const payment = new Payment();
  //   payment.payment_status = PAYMENT_STATUS_METHOD.PENDING;
  //   payment.payment_method = payment_method;
  //   payment.data_type = data_type;
  //   payment.data_id = data_id;
  //   payment.remark = remark ?? null;
  //   payment.ref_image = ref_image ?? null;
  //   payment.is_checked = 'N';
  //   payment.is_processed = 'N';
  //   payment.country = 'LK';

  //   if (vendor) payment.vendor = vendor;
  //   if (user) payment.user = user;

  //   // Set amount
  //   if (
  //     data_type === DATA_TYPE.SUBSCRIPTION_PAYMENT ||
  //     data_type === DATA_TYPE.SUBSCRIPTION_UPGRADE
  //   ) {
  //     const subscription = await this.subscriptionPlanRepository.findOne({ where: { id: data_id } });
  //     if (!subscription) throw new NotFoundException('Subscription plan not found');
  //     if (data_type === DATA_TYPE.SUBSCRIPTION_PAYMENT && (!vendor?.subscriptionPlan || vendor.subscriptionPlan.id !== data_id)) {
  //       throw new BadRequestException('Vendor does not belong to this subscription plan.');
  //     }
  //     payment.amount = subscription.price;
  //   } else if (data_type === DATA_TYPE.BUNDLE_BUY) {
  //     const bundle = await this.bundlePackageRepository.findOne({ where: { id: data_id } });
  //     if (!bundle) throw new NotFoundException('Bundle not found');
  //     payment.amount = bundle.price;
  //   } else if (data_type === DATA_TYPE.ORDER_PAYMENT) {
  //     const order = await this.orderRepository.findOne({ where: { id: data_id } });
  //     if (!order) throw new NotFoundException('Order not found');
  //     payment.amount = order.total;
  //   } else {
  //     throw new BadRequestException('Invalid data_type provided.');
  //   }

  //   let gatewayUrl: string | undefined = undefined;
  //   // CARD payment extras
  //   if (payment_method === PAYMENT_METHOD.CARD) {
  //     payment.city = city ?? '';
  //     payment.address = address ?? '';
  //     payment.surname = surname ?? '';
  //     payment.forename = forename ?? '';
  //     payment.email = email ?? '';
  //     payment.reference_number = `REF-${Date.now()}`;
  //     payment.return_url = `${return_url_base}`;

  //     gatewayUrl = `${this.configService.apiBaseUrl}/payments/${payment.reference_number}`;
  //   }
  //   payment.txn_type = data_type === DATA_TYPE.ORDER_PAYMENT ? 'CUSTOMER' : 'ADMIN';

  //   const savedPayment = await this.paymentRepository.save(payment);

  //   return { payment: savedPayment, ...(gatewayUrl ? { gatewayUrl } : {}) };
  // }

  async createPayment(
    dto: CreatePaymentDto,
  ): Promise<{ payment: Payment; gatewayUrl?: string }> {
    const {
      vendor_id,
      user_id,
      data_id,
      data_type,
      payment_method,
      remark,
      ref_image,
      return_url_base,
      is_foreign,
    } = dto;

    // Basic required fields
    if (!data_id || !data_type || !payment_method) {
      throw new BadRequestException('data_id, data_type, payment_method are required');
    }

    const isOrder = data_type === DATA_TYPE.ORDER_PAYMENT;
    if (isOrder && !user_id) throw new BadRequestException('User ID required for ORDER_PAYMENT');
    if (!isOrder && !vendor_id) throw new BadRequestException('Vendor ID required for this data_type');

    // Resolve vendor/user + address/email (only what we need)
    let vendor: Vendor | null = null;
    let user: User | null = null;

    let city: string | null = null;
    let surname: string | null = null;
    let forename: string | null = null;
    let address: string | null = null;
    let email: string | null = null;
    let mobile: string | null = null;

    if (vendor_id) {
      vendor = await this.vendorRepository.findOne({
        where: { id: vendor_id },
        relations: ['subscriptionPlan'],
      });
      if (!vendor) throw new NotFoundException('Vendor not found');

      const shop = await this.shopRepository.findOne({
        where: { vendor: { id: vendor_id } },
        relations: ['vendor'],
      });
      if (!shop) throw new NotFoundException('Shop not found');

      if (!isOrder) {
        city = shop.city ?? null;
        surname = shop.vendor.l_name ?? null;
        forename = shop.vendor.f_name ?? null;
        address = shop.address_line1 ?? null;
        email = shop.vendor.email ?? null;
        mobile = shop.vendor.phone ?? null;
      }
    }

    if (user_id) {
      user = await this.userRepository.findOne({
        where: { id: user_id },
        relations: ['address'],
      });
      if (!user) throw new NotFoundException('User not found');

      if (isOrder) {
        surname = user.l_name ?? null;
        forename = user.f_name ?? null;
        email = user.email ?? null;
        mobile = user.phone ?? null;

        const defaultAddr = user.address?.find(a => a.is_default === 'Y');
        address = defaultAddr?.address ?? null;
        city = defaultAddr?.city ?? null;
      }
    }

    // Instantiate payment
    const payment = new Payment();
    payment.payment_status = PAYMENT_STATUS_METHOD.PENDING;
    payment.payment_method = payment_method;
    payment.data_type = data_type;
    payment.data_id = data_id;
    payment.remark = remark ?? null;
    payment.ref_image = ref_image ?? null;
    payment.is_checked = 'N';
    payment.is_processed = 'N';
    payment.country = 'LK';
    if (vendor) payment.vendor = vendor;
    if (user) payment.user = user;

    // Amount by data_type
    if (data_type === DATA_TYPE.SUBSCRIPTION_PAYMENT || data_type === DATA_TYPE.SUBSCRIPTION_UPGRADE) {
      const sub = await this.subscriptionPlanRepository.findOne({ where: { id: data_id } });
      if (!sub) throw new NotFoundException('Subscription plan not found');
      if (data_type === DATA_TYPE.SUBSCRIPTION_PAYMENT && (!vendor?.subscriptionPlan || vendor.subscriptionPlan.id !== data_id)) {
        throw new BadRequestException('Vendor does not belong to this subscription plan');
      }
      payment.amount = sub.price;
    } else if (data_type === DATA_TYPE.BUNDLE_BUY) {
      const bundle = await this.bundlePackageRepository.findOne({ where: { id: data_id } });
      if (!bundle) throw new NotFoundException('Bundle not found');
      payment.amount = bundle.price;
    } else if (data_type === DATA_TYPE.ORDER_PAYMENT) {
      const order = await this.orderRepository.findOne({ where: { id: data_id } });
      if (!order) throw new NotFoundException('Order not found');
      payment.amount = order.total;
    } else {
      throw new BadRequestException('Invalid data_type');
    }

    // Common fields
    payment.reference_number = `REF-${Date.now()}`;
    payment.return_url = return_url_base ?? null;
    payment.txn_type = isOrder ? 'CUSTOMER' : 'ADMIN';

    // For CARD: populate payer fields (optional but nice to have)
    if (payment_method === PAYMENT_METHOD.CARD) {
      payment.city = city ?? '';
      payment.address = address ?? '';
      payment.surname = surname ?? '';
      payment.forename = forename ?? '';
      payment.email = email ?? '';
    }

    // Save first to get an ID
    let saved = await this.paymentRepository.save(payment);

    // Non-card: we’re done
    if (payment_method !== PAYMENT_METHOD.CARD) {
      return { payment: saved };
    }

    // === MarksPay: add/order ===
    const extRefId = '1';
    const isForeign = (is_foreign || 'N');
    const customerMail = payment.email || 'info@example.com';
    const customerMobile = payment.mobile || '94770000000';

    // Backend callback—MarksPay will hit this with ?trId&merchantRID
    const returnUrl = `${this.configService.apiBaseUrl}/payments/callback`;

    const payload = {
      extRefId,
      amount: saved.amount,
      returnUrl,
      customerMobile,
      customerMail,
      orderSummary: 'Order Payment',
      customerReference: saved.reference_number,
      isAppend: 'N',
      isForeign,
    };

    const orderRes = await axios.post(`https://ipg.mobios.lk/ipg/v1/payment/add/order`, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15000,
    });

    const orderData = orderRes?.data?.data?.data;
    if (!orderData?.trId || !orderData?.merchantRID || !orderData?.payUrl) {
      throw new BadRequestException('MarksPay: Failed to get payment URL');
    }

    // Persist gateway refs
    saved.tr_id = orderData.trId;
    saved.merchant_rid = orderData.merchantRID;
    await this.paymentRepository.save(saved);

    return { payment: saved, gatewayUrl: orderData.payUrl };
  }

  async findAllPaginated(createPaymentDto: CreatePaymentDto) {
    const { vendor_id, name, data_type, payment_status, sub_admin_id, page, limit } = createPaymentDto;

    const query = this.paymentRepository
      .createQueryBuilder('payment')
      .leftJoin('payment.vendor', 'vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndMapOne(
        'payment.subscription',
        SubscriptionPlan,
        'subscription',
        `payment.data_type IN (:...subsTypes) AND subscription.id = payment.data_id`,
        { subsTypes: [DATA_TYPE.SUBSCRIPTION_PAYMENT, DATA_TYPE.SUBSCRIPTION_UPGRADE] }
      )
      .leftJoinAndMapOne(
        'payment.bundle',
        BundlePackage,
        'bundle',
        `payment.data_type = :bundleType AND bundle.id = payment.data_id`,
        { bundleType: DATA_TYPE.BUNDLE_BUY }
      )
      .where('1=1')
      .orderBy('payment.created_datetime', 'DESC')
      .select([
        'payment',
        'vendor.id',
        'vendor.f_name',
        'vendor.l_name',
        'vendor.email',
        'vendor.image',
        'vendor.phone',
        'shop',
        'subscription',
        'bundle',
      ]);

    if (vendor_id) {
      query.andWhere('vendor.id = :vendorId', { vendorId: vendor_id });
    }

    if (name) {
      query.andWhere('LOWER(shop.name) LIKE :name', {
        name: `%${name.toLowerCase()}%`,
      });
    }

    if (data_type) {
      if (data_type === 'SUBSCRIPTION') {
        query.andWhere('payment.data_type IN (:...subscriptionTypes)', {
          subscriptionTypes: [DATA_TYPE.SUBSCRIPTION_PAYMENT, DATA_TYPE.SUBSCRIPTION_UPGRADE],
        });
      } else {
        query.andWhere('payment.data_type = :data_type', { data_type });
      }
    }

    if (payment_status) {
      query.andWhere('payment.payment_status = :payment_status', { payment_status });
    }

    if (sub_admin_id) {
    query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    return await paginate(query, page, limit);
  }

  async view(id: number): Promise<any> {
    const payment = await this.paymentRepository.findOne({
      where: { id },
      relations: ['vendor', 'user'],
    });
  
    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }
  
    const result: any = { ...payment };
  
    // Load vendor + shop info if vendor exists
    if (payment.vendor) {
      const vendor = await this.vendorRepository.findOne({
        where: { id: payment.vendor.id },
        relations: ['shop'],
      });
  
      if (vendor) {
        result.vendor = {
          id: vendor.id,
          f_name: vendor.f_name,
          l_name: vendor.l_name,
          email: vendor.email,
          image: vendor.image,
          phone: vendor.phone,
          shop: vendor.shop,
        };
      }
    }
  
    // Load user info if user exists
    if (payment.user) {
      const user = await this.userRepository.findOne({
        where: { id: payment.user.id },
      });
  
      if (user) {
        result.user = {
          id: user.id,
          f_name: user.f_name,
          l_name: user.l_name,
          email: user.email,
          image: user.image,
          phone: user.phone,
        };
      }
    }
  
    // Load relevant data depending on data_type
    switch (payment.data_type) {
      case DATA_TYPE.SUBSCRIPTION_PAYMENT:
      case DATA_TYPE.SUBSCRIPTION_UPGRADE: {
        const subscription = await this.subscriptionPlanRepository.findOne({
          where: { id: payment.data_id },
        });
        result.subscription = subscription;
        break;
      }
  
      case DATA_TYPE.BUNDLE_BUY: {
        const bundle = await this.bundlePackageRepository.findOne({
          where: { id: payment.data_id },
        });
        result.bundle = bundle;
        break;
      }
  
      case DATA_TYPE.ORDER_PAYMENT: {
        const order = await this.orderRepository.findOne({
          where: { id: payment.data_id },
          relations: [
            'orderProducts',
            'orderProducts.product',
            'orderProducts.productAttributeCombination',
            'shippingAddress',
            'billingAddress',
          ],
        });
        result.order = order;
        break;
      }
  
      default:
        throw new BadRequestException('Unknown data_type in payment');
    }
  
    return result;
  }
  

  async handlePaymentDecision(
    paymentId: number,
    status: PAYMENT_STATUS_METHOD,
    payment_reject_note?: string,
  ): Promise<any> {
    const payment = await this.paymentRepository.findOne({
      where: { id: paymentId },
      relations: ['vendor', 'user'],
    });

    if (!payment) throw new NotFoundException('Payment not found');

    // if (payment.payment_method === PAYMENT_METHOD.CARD) {
    //   throw new BadRequestException('Manual approval is not allowed for CARD payments');
    // }

    if (payment.payment_status !== PAYMENT_STATUS_METHOD.PENDING) {
      throw new BadRequestException('Payment is already processed');
    }

    payment.payment_status = status;
    payment.is_checked = 'Y';
    let actionMessage = '';

    if (status === PAYMENT_STATUS_METHOD.SUCCESS) {
      await this.processSuccessfulPayment(payment);

      // Set action message based on data_type
      if (payment.data_type === DATA_TYPE.BUNDLE_BUY) {
        actionMessage = 'Bundle assigned to vendor';
      } else if (payment.data_type === DATA_TYPE.SUBSCRIPTION_PAYMENT) {
        actionMessage = 'Billing date updated';
      } else if (payment.data_type === DATA_TYPE.SUBSCRIPTION_UPGRADE) {
        actionMessage = 'Subscription upgraded';
      } else if (payment.data_type === DATA_TYPE.ORDER_PAYMENT) {
        actionMessage = 'Order placed';
      } else {
        throw new BadRequestException('Invalid data_type');
      }
    } else {
      payment.is_processed = 'N';
      payment.payment_reject_note = payment_reject_note ?? null;
      actionMessage = 'Payment rejected';

      // Handle ORDER_PAYMENT rejections (restore cart + stock)
      if (payment.data_type === DATA_TYPE.ORDER_PAYMENT) {
        const order = await this.orderRepository.findOne({
          where: { id: payment.data_id },
          relations: ['orderProducts', 'orderProducts.product', 'orderProducts.productAttributeCombination'],
        });
        if (order) {
            // 1. Update order payment status
            order.payment_status = PAYMENT_STATUS.UNPAID;
            await this.orderRepository.save(order);

            // 2. Return products back to cart
            await this.restoreProductStock(order);
            if (payment.user) await this.returnProductsToCart(order.id, payment.user.id);
          }
      }
    }

    await this.paymentRepository.save(payment);

    return {
      message: `Payment has been ${status === PAYMENT_STATUS_METHOD.SUCCESS ? 'approved' : 'rejected'} successfully.`,
      payment_id: payment.id,
      status: payment.payment_status,
      data_type: payment.data_type,
      is_processed: payment.is_processed,
      payment_reject_note: payment.payment_reject_note,
      action: actionMessage,
    };
  }

  private async processSuccessfulPayment(payment: Payment) {
    if (payment.data_type === DATA_TYPE.BUNDLE_BUY) {
      await this.vendorService.addBundlePackage(payment.vendor.id, payment.data_id);
      payment.is_processed = 'Y';
    }
    else if (payment.data_type === DATA_TYPE.SUBSCRIPTION_PAYMENT) {
      await this.vendorRepository.update(payment.vendor.id, { billing_date: new Date() });
      payment.is_processed = 'Y';
    }
    else if (payment.data_type === DATA_TYPE.SUBSCRIPTION_UPGRADE) {
      await this.vendorService.changeSubscriptionPlan(payment.vendor.id, payment.data_id);
      await this.vendorRepository.update(payment.vendor.id, { billing_date: new Date() });
      payment.is_processed = 'Y';
    }
    else if (payment.data_type === DATA_TYPE.ORDER_PAYMENT) {
      const order = await this.orderRepository.findOne({ where: { id: payment.data_id } });
      if (!order) throw new NotFoundException('Order not found for payment');

      order.payment_status = PAYMENT_STATUS.PAID;
      await this.orderRepository.save(order);

      payment.is_processed = 'Y';
    }
    else {
      throw new BadRequestException('Unsupported data_type for success action');
    }
  }

  async viewPaymentByRefNumber(txnId: string) {

    return await this.paymentRepository.findOne({
      where: { reference_number: txnId },
    });

  }

  async handleMarksPayCallback(trId: string, merchantRID: string): Promise<boolean> {
    if (!trId || !merchantRID) throw new BadRequestException('Missing trId or merchantRID');

    const payment = await this.paymentRepository.findOne({
      where: { tr_id: trId, merchant_rid: merchantRID },
      relations: ['vendor', 'user'],
    });

    if (!payment) throw new NotFoundException('Payment not found for given trId/merchantRID');

    const extRefId = process.env.MARKSPAY_EXT_REF_ID || '1';

    const checkPayload = {
      extRefId,
      merchantRID,
      txnId: trId,
    };

    console.log("checkPayload", checkPayload);

    const checkRes = await axios.post(`https://ipg.mobios.lk/ipg/v1/payment/check/order`, checkPayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15000,
    });

    console.log("checkRes", checkRes);

    const status = checkRes?.data?.data?.status;
    const isSuccess = status === 0;

    payment.is_checked = 'Y';
    payment.bank_ref_id = trId;

    if (isSuccess) {
      payment.payment_status = PAYMENT_STATUS_METHOD.SUCCESS;
      await this.processSuccessfulPayment(payment);
    } else {
      payment.payment_status = PAYMENT_STATUS_METHOD.FAILED;
      payment.payment_reject_note = (checkRes?.data?.data?.message || 'Payment failed');

      if (payment.data_type === DATA_TYPE.ORDER_PAYMENT) {
        const order = await this.orderRepository.findOne({
          where: { id: payment.data_id },
          relations: ['orderProducts', 'orderProducts.product', 'orderProducts.productAttributeCombination'],
        });
        if (order) {
          order.payment_status = PAYMENT_STATUS.UNPAID;
          await this.orderRepository.save(order);
          await this.restoreProductStock(order);
          if (payment.user) await this.returnProductsToCart(order.id, payment.user.id);
        }
      }
    }

    await this.paymentRepository.save(payment);
    return isSuccess;
  }

  // async paymentUpdate(body: any) {
  //   if (body) {
  //     console.log(body.req_reference_number)
  //     const payment = await this.paymentRepository.findOne({
  //       where: {reference_number: body.req_reference_number},
  //       relations: ['vendor', 'user'],
  //     });
  //     if (!payment) {
  //       throw new NotFoundException('Payment not found for reference number');
  //     }

  //     payment.is_checked = 'Y';
  //     payment.bank_ref_id = body.transaction_id;

  //     if (body.decision && body.decision == 'ACCEPT') {
  //       payment.payment_status = PAYMENT_STATUS_METHOD.SUCCESS;
  //       await this.processSuccessfulPayment(payment);
  //     } else {
  //       payment.payment_status = PAYMENT_STATUS_METHOD.FAILED;
  //       payment.payment_reject_note = body.message;

  //       if (payment.data_type === DATA_TYPE.ORDER_PAYMENT) {
  //         const order = await this.orderRepository.findOne({
  //           where: { id: payment.data_id },
  //           relations: ['orderProducts', 'orderProducts.product', 'orderProducts.productAttributeCombination'],
  //         });
  //         if (order) {
  //           // 1. Update order payment status
  //           order.payment_status = PAYMENT_STATUS.UNPAID;
  //           await this.orderRepository.save(order);

  //           // 2. Return products back to cart
  //           await this.returnProductsToCart(order.id, payment.user.id);

  //           // 3. Restore product stock
  //           await this.restoreProductStock(order);
  //         }
  //       }
  //     }
  //     await this.paymentRepository.save(payment);


  //   }

  // }

  private async returnProductsToCart(orderId: number, userId: number) {
    console.log('returnProductsToCart called with orderId:', orderId, 'and userId:', userId);
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
      relations: ['orderProducts', 'orderProducts.product', 'orderProducts.productAttributeCombination'],
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    for (const orderProduct of order.orderProducts) {
      console.log(`Processing order product with ID: ${orderProduct.id}`);
      const product = await this.productRepository.findOne({ where: { id: orderProduct.product.original_product_id } });
      console.log(`Product found: ${product ? 'Yes' : 'No'}`);
      console.log("Product:", product);
      if (!product) {
        console.warn(`Skipping product ID ${orderProduct.product.id} because it no longer exists`);
        continue;
      }

      const addCartDto: AddCartDto = {
        user_id: userId,
        product_id: orderProduct.product.original_product_id,
        qty: orderProduct.qty,
        variation_id: orderProduct.productAttributeCombination?.original_variation_id ?? null,
      };

      await this.cartService.add(addCartDto);
    }
  }

  private async restoreProductStock(order: Orders) {
    console.log('restoreProductStock called with order:', order);
    for (const orderProduct of order.orderProducts) {
      const listing = await this.productRepository.findOne({
        where: { id: orderProduct.product.original_product_id }, relations: ['combination'],
      });
      if (listing?.catalog_product_id) {
        await this.productRepository.manager.transaction(async manager => {
          const claimed = await manager.update(OrderProduct, { id: orderProduct.id, catalog_stock_restored: false }, { catalog_stock_restored: true });
          if (claimed.affected) await changeCatalogStock(manager, listing, orderProduct.productAttributeCombination?.original_variation_id ?? null, orderProduct.qty);
        });
        continue;
      }
      if (orderProduct.productAttributeCombination) {
        // Restore variation stock
        const variation = await this.productAttributeCombinationRepository.findOne({
          where: { id: orderProduct.productAttributeCombination.original_variation_id },
        });
        if (variation) {
          variation.stock += orderProduct.qty;
          await this.productAttributeCombinationRepository.save(variation);
        }
      }

      // Restore product stock
      const product = await this.productRepository.findOne({
        where: { id: orderProduct.product.original_product_id },
      });
      if (product) {
        product.current_stock += orderProduct.qty;
        await this.productRepository.save(product);
      }
    }
  }

  async exportCardPaymentsToExcel(start_date: string, end_date: string, res: any): Promise<void> {
    const start = new Date(start_date);
    const end = new Date(end_date);

    const payments = await this.paymentRepository.find({
      where: {
        payment_method: PAYMENT_METHOD.CARD,
        payment_status: PAYMENT_STATUS_METHOD.SUCCESS,
        data_type: DATA_TYPE.ORDER_PAYMENT,
        created_datetime: Between(start, end),
      },
      relations: ['user'],
    });

    const allData = [];

    const vendorWise = new Map<string, { total: number; shop: Shop; vendor: Vendor }>();

    for (const payment of payments) {
      const order = await this.orderRepository.findOne({
        where: { id: payment.data_id },
        relations: ['orderProducts', 'orderProducts.product', 'orderProducts.product.shop'],
      });

      if (!order) continue;

      for (const op of order.orderProducts) {
        const shop = op.product.shop;

        const shopWithVendor = await this.shopRepository.findOne({
          where: { id: shop.id },
          relations: ['vendor', 'vendor.bankDetails'],
        });

        const vendor = shopWithVendor?.vendor;

        if (!vendor) continue;

        const key = vendor.id.toString();
        const earnings = op.purchase_price * op.qty;

        if (vendorWise.has(key)) {
          vendorWise.get(key)!.total += earnings;
        } else {
          vendorWise.set(key, {
            total: earnings,
            shop,
            vendor,
          });
        }
      }
    }
    for (const v of vendorWise.values()) {
      const refId = this.generateVoucherId();
      const bankDetails = v.vendor.bankDetails || {
        holder_name: 'N/A',
        account_no: 'N/A',
        bank_code: 'N/A',
        branch_code: 'N/A',
      };
      allData.push({
        'VOUCHER NO': refId,
        'DEBIT ACCOUNT NO': '1234567890',
        'BENI ACC NAME': bankDetails.holder_name || 'N/A',
        'BENI ACC NUMBER': bankDetails.account_no || 'N/A',
        'BANK CODE': bankDetails.bank_code || 'N/A',
        'BRANCH CODE': bankDetails.branch_code || 'N/A',
        'FOR SLIPS 052': '052',
        'AMOUNT': v.total || 'N/A',
        'TRANSACTION DATE': start.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
        'TRANSACTION NARRATION': `Order Payments Total`,
        'BENEFICIARY ALERTS': '',
        'E MAIL ADD': '',
        'FOR SLIPS SLIPS FOR CEFT CEFT': '',
      });
    }

    const headers = [
      { header: 'VOUCHER NO', key: 'VOUCHER NO' },
      { header: 'DEBIT ACCOUNT NO', key: 'DEBIT ACCOUNT NO' },
      { header: 'BENI ACC NAME', key: 'BENI ACC NAME' },
      { header: 'BENI ACC NUMBER', key: 'BENI ACC NUMBER' },
      { header: 'BANK CODE', key: 'BANK CODE' },
      { header: 'BRANCH CODE', key: 'BRANCH CODE' },
      { header: 'FOR SLIPS 052', key: 'FOR SLIPS 052' },
      { header: 'AMOUNT', key: 'AMOUNT' },
      { header: 'TRANSACTION DATE', key: 'TRANSACTION DATE' },
      { header: 'TRANSACTION NARRATION', key: 'TRANSACTION NARRATION' },
      { header: 'BENEFICIARY ALERTS', key: 'BENEFICIARY ALERTS' },
      { header: 'E MAIL ADD', key: 'E MAIL ADD' },
      { header: 'E MAIL ADD', key: 'E MAIL ADD' },
      { header: 'E MAIL ADD', key: 'E MAIL ADD' },
      { header: 'FOR SLIPS SLIPS FOR CEFT CEFT', key: 'FOR SLIPS SLIPS FOR CEFT CEFT' },
    ];

    const filename = `order-card-payments-${dayjs().format('YYYY-MM-DD-HH-mm-ss')}`;

    if (allData.length === 0) {
      throw new BadRequestException('No qualifying card payments found for the selected period.');
    }

    await ExcelExportHelper.exportToExcel(allData, headers, filename, res);
  }

  generateVoucherId(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let randomString = '';

    // Generate a random string of 6 characters
    for (let i = 0; i < 6; i++) {
      const randomIndex = Math.floor(Math.random() * chars.length);
      randomString += chars[randomIndex];
    }

    const timestampPart = Date.now().toString(36).toUpperCase();
    return `${timestampPart}-${randomString}`;
  }
}
