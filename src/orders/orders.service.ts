import { PricingService } from '../exchange-rates/pricing.service';
import { D, roundMoney, allocateMoney } from '../exchange-rates/money';
import { Shop } from '../shop/entities/shop.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { ConflictException } from '@nestjs/common';
/* eslint-disable prettier/prettier */
/* eslint-disable prefer-const */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, UnauthorizedException} from '@nestjs/common';
import {CreateOrderDto} from './dto/create-order.dto';
import {UpdateOrderDto} from './dto/update-order.dto';
import {UploadBankSlipDto} from './dto/upload-bank-slip.dto';
import {InjectRepository} from "@nestjs/typeorm";
import {Brackets, EntityManager, In, Repository} from "typeorm";
import {CartProduct} from "../cart/entities/cart-product.entity";
import {ShippingAddressService} from "../shipping-address/shipping-address.service";
import {BillingAddressService} from "../billing-address/billing-address.service";
import {CreateShippingAddressDto} from "../shipping-address/dto/create-shipping-address.dto";
import {CreateBillingAddressDto} from "../billing-address/dto/create-billing-address.dto";
import {Orders} from "./entities/order.entity";
import {Product} from "../product/entities/product.entity";
import {OrderProduct} from "../order-product/entities/order-product.entity";
import {ProductAttributeCombination} from "../product-attribute-combination/entities/product-attribute-combination.entity";
import {User} from "../user/entities/user.entity";
import {Payment} from "../payments/entities/payment.entity";
import {Admin} from "../admin/entities/admin.entity";
import {validateParams} from "../common/helpers/validator.helper";
import {IsInt, IsOptional, Min} from "class-validator";
import {applyAudit, ExcelExportHelper, paginate} from "../common/helpers/common.helper";
import { VendorService } from 'src/vendor/vendor.service';
import {
  ACCOUNT_STATUS,
  ADDRESS_TYPE,
  CHECKOUT_SOURCE,
  CHECKOUT_TYPE,
  DATA_TYPE,
  DISCOUNTMETHOD,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PAYMENT_STATUS_METHOD,
  STATUS,
  TAXMODEL,
  TXN_TYPE,
  USER_TYPE,
} from "../utils/types";
import {plainToInstance} from "class-transformer";
import {UserAddressService} from "../user-address/user-address.service";
import {CreateUserAddressDto} from "../user-address/dto/create-user-address.dto";
import {CartService} from "../cart/cart.service";
import { CreatePaymentDto } from 'src/payments/dto/create-payment.dto';
import { PaymentsService } from 'src/payments/payments.service';
import { ProductHistoryService } from 'src/product-history/product-history.service';
import { KoombiyoService } from 'src/integrations/koombiyo.service';
import { MailService } from 'src/mail/mail.service';
import { UserGuestService } from 'src/user/user-guest.service';
import { MediaService } from 'src/media/media.service';
import { ConfigurationService } from 'src/configuration/configuration.service';
import { OfferService } from 'src/offer/offer.service';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class OrdersService {

  private readonly logger = new Logger(OrdersService.name);

  constructor(
      @InjectRepository(Orders)
      private readonly ordersRepository: Repository<Orders>,
      @InjectRepository(OrderProduct)
      private readonly ordersProductRepository: Repository<OrderProduct>,
      @InjectRepository(Product)
      private readonly productRepository: Repository<Product>,
      @InjectRepository(ProductAttributeCombination)
      private productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
      @InjectRepository(CartProduct)
      private readonly cartProductRepository: Repository<CartProduct>,
      private readonly shippingService: ShippingAddressService,
      private readonly userAddressService: UserAddressService,
      private readonly billingService: BillingAddressService,
      @InjectRepository(User)
      private readonly userRepository: Repository<User>,
      @InjectRepository(Payment)
      private readonly paymentRepository: Repository<Payment>,
      @InjectRepository(Admin)
      private readonly adminRepository: Repository<Admin>,
      private readonly vendorService: VendorService,
      private readonly cartService: CartService,
      private readonly userGuestService: UserGuestService,
      private readonly paymentService: PaymentsService,
      private readonly productHistoryService: ProductHistoryService,
      private readonly koombiyoService: KoombiyoService,
      private readonly mailService: MailService,
      private readonly mediaService: MediaService,
      private readonly configurationService: ConfigurationService,
      private readonly offerService: OfferService,
      private readonly pricingService: PricingService,
  ) {}

  // async create(createOrderDto: CreateOrderDto, user:any) {

  //   validateParams(createOrderDto,['billing','product','payment_method'])
  //   // validateParams(createOrderDto,['shipping'])

  //   for (const productDataDto of createOrderDto.product) {
  //     validateParams(productDataDto,['qty','product_id'])
  //   }
  //   let billingAddress = null;
  //   let isDeliver = false;
  //   let shippingAddress = null;
  //   if (createOrderDto.shipping_method == "DELIVERY") {
  //     isDeliver = true;
  //   }


  //   if (isDeliver) {

  //     billingAddress = await this.billingService.addBilling(createOrderDto.billing);
  //     shippingAddress = await this.shippingService.addShipping(createOrderDto.shipping);

  //     if (createOrderDto?.is_address_save == "Y") {

  //       const userAddress = {...createOrderDto.shipping} as CreateUserAddressDto;

  //       const id = this.groupId();
  //       userAddress.group_id = id
  //       userAddress.is_default = createOrderDto?.is_default_address == 'Y' ? 'Y' : 'N'
  //       userAddress.user_id = createOrderDto.user_id;
  //       userAddress.type = ADDRESS_TYPE.SHIPPING
  //       await this.userAddressService.addShipping(userAddress);
  //       userAddress.type = ADDRESS_TYPE.BILLING
  //       await this.userAddressService.addShipping(userAddress);

  //     }
  //   }



  //   const orders = new Orders();
  //   orders.shippingAddress = shippingAddress;
  //   orders.billingAddress = billingAddress;
  //   orders.shipping_method = createOrderDto.shipping_method;
  //   orders.status = ORDER_STATUS.PENDING;
  //   orders.payment_status = PAYMENT_STATUS.PENDING;
  //   orders.tracking_id = this.generateTrackingId();
  //   orders.order_id = this.generateTrackingId();
  //   orders.user = await this.userRepository.findOneBy({id:createOrderDto.user_id});
  //   orders.guest = await this.guestRepository.findOneBy({guest_id:createOrderDto.guest_id});

  //   let totalPrice = 0;
  //   let totalTax = 0;
  //   let totalDiscount = 0;
  //   let totalShipping = 0;

  //   const orderProducts: OrderProduct[] = [];
  //   orders.total= totalPrice;
  //   applyAudit(orders, user, true);
  //   const ordersSaved = await this.ordersRepository.save(orders);
  //   for (const productDataDto of createOrderDto.product) {

  //     //remove from the cart
  //     await this.cartService.removeProductFromCartForOrder(createOrderDto.user_id || null,null, productDataDto.product_id,productDataDto.variation_id);

  //     //update order count and current stock
  //     let productFetched = await this.productRepository.findOne({
  //       where: { id: productDataDto.product_id },
  //       relations: [
  //         'shop', 'shop.vendor',
  //         'brand', 'category', 'sub_category',
  //         'sub_sub_category', 'sub_sub_sub_category', 'product_type',
  //         'combination', 'combination.attributeValues',
  //       ],
  //     });
  //     if(productFetched?.order_count){
  //       productFetched.order_count = productFetched.order_count+productDataDto.qty;
  //     }else {
  //       productFetched.order_count = productDataDto.qty
  //     }
  //     productFetched.current_stock = productFetched.current_stock-productDataDto.qty;
  //     productFetched = await this.productRepository.save(productFetched);

  //     //update vendor order count
  //     if(productFetched?.shop?.vendor?.id){
  //       await this.vendorService.updateVendorOrderCount(
  //           productFetched.shop.vendor.id,
  //           true,
  //       );
  //     }

  //     const productHistory = await this.productHistoryService.cloneProductToHistory(productFetched);

  //     const orderProduct = new OrderProduct();
  //     orderProduct.purchase_price = 0;
  //     orderProduct.tax_amount = 0;
  //     orderProduct.shipping_cost = 0;
  //     orderProduct.discount_amount = 0;
  //     orderProduct.is_shipping_multiply_qty = productFetched.is_multiply_qty;
  //     orderProduct.shipping_cost = productFetched.shipping_cost;
  //     orderProduct.qty = productDataDto.qty;


  //     orderProduct.product = productHistory;


  //     let pCombAttribute = null;
  //     if(productDataDto.variation_id){
  //       pCombAttribute = await this.productAttributeCombinationRepository.findOneBy({id: productDataDto.variation_id});
  //     }
  //     if(pCombAttribute){

  //       //update variation stock
  //       pCombAttribute.stock = pCombAttribute.stock - productDataDto.qty;
  //       pCombAttribute = await this.productAttributeCombinationRepository.save(pCombAttribute);

  //       const matchingHistoryComb = productHistory.combination.find(
  //         (c) => c.variation === pCombAttribute.variation,
  //       );
  //       if (matchingHistoryComb) {
  //         orderProduct.productAttributeCombination = matchingHistoryComb;
  //       }

  //       if (productFetched.discount_type == DISCOUNTMETHOD.FLAT) {
  //         orderProduct.purchase_price = pCombAttribute.price;
  //         orderProduct.discount_amount = productFetched.discount;
  //       } else if (productFetched.discount_type == DISCOUNTMETHOD.PERCENT) {
  //         const discountAmount = (pCombAttribute.price * productFetched.discount) / 100;
  //         orderProduct.purchase_price = pCombAttribute.price;
  //         orderProduct.discount_amount = discountAmount;
  //       } else {
  //         orderProduct.purchase_price = pCombAttribute.price;
  //       }

  //       if (productFetched.tax_model == TAXMODEL.EXCLUDE) {
  //         if(productFetched.tax_type=='FLAT'){
  //           orderProduct.tax_amount = productFetched.tax;
  //         }else if(productFetched.tax_type=='PERCENT'){
  //           const taxAmount = (pCombAttribute.price * productFetched.tax) / 100;
  //           orderProduct.tax_amount = taxAmount;
  //         }else {
  //           orderProduct.tax_amount = 0;
  //         }
  //       }


  //     }else {

  //       if (productFetched.discount_type == DISCOUNTMETHOD.FLAT) {
  //         orderProduct.purchase_price = productFetched.unit_price;
  //         orderProduct.discount_amount = productFetched.discount;
  //       } else if (productFetched.discount_type == DISCOUNTMETHOD.PERCENT) {
  //         const discountAmount = (productFetched.unit_price * productFetched.discount) / 100;
  //         orderProduct.purchase_price = productFetched.unit_price;
  //         orderProduct.discount_amount = discountAmount;
  //       } else {
  //         orderProduct.purchase_price = productFetched.unit_price;
  //       }

  //       if (productFetched.tax_model == TAXMODEL.EXCLUDE) {
  //         if(productFetched.tax_type=='FLAT'){
  //           orderProduct.tax_amount = productFetched.tax;
  //         }else if(productFetched.tax_type=='PERCENT'){
  //           const taxAmount = (productFetched.unit_price * productFetched.tax) / 100;
  //           orderProduct.tax_amount = taxAmount;
  //         }else {
  //           orderProduct.tax_amount = 0;
  //         }
  //       }



  //     }
  //     const subTax = productDataDto.qty*orderProduct.tax_amount;
  //     totalTax +=subTax;
  //     const subDiscount = productDataDto.qty*orderProduct.discount_amount;
  //     totalDiscount +=subDiscount;


  //     if(isDeliver){
  //       if(productFetched.is_multiply_qty){
  //         totalShipping +=(productFetched.shipping_cost*orderProduct.qty);
  //       }else {
  //         totalShipping +=productFetched.shipping_cost;
  //       }
  //     }


  //     const subtotal = productDataDto.qty * orderProduct.purchase_price;
  //     totalPrice += subtotal;

  //     orderProduct.orders = ordersSaved;
  //     orderProduct.qty = productDataDto.qty;

  //     orderProducts.push(orderProduct);
  //   }

  //   applyAudit(orderProducts, user, true);
  //   await this.ordersProductRepository.save(orderProducts);
  //   orders.total = (totalPrice+totalTax+totalShipping)-totalDiscount;
  //   const ordersSaveds = await this.ordersRepository.save(orders);

  //   let payment_id = null;
  //   let gatewayUrl = null;

  //   if (createOrderDto.payment_method === PAYMENT_METHOD.CARD) {
  //     // CARD: Create payment request
  //     const paymentDto: CreatePaymentDto = {
  //       user_id: createOrderDto.user_id,
  //       data_id: ordersSaveds.id,
  //       data_type: DATA_TYPE.ORDER_PAYMENT,
  //       payment_method: createOrderDto.payment_method,
  //       return_url_base: createOrderDto.return_url_base,
  //     };

  //     const { payment, gatewayUrl: url  } = await this.paymentService.createPayment(paymentDto);
  //     payment_id = payment.id;
  //     gatewayUrl = url;
  //   }
  //   return {
  //     order_id: orders.order_id,
  //     payment_id,
  //     gatewayUrl,
  //   };
  // }

  //koombiyo integration version
  // async create(createOrderDto: CreateOrderDto, user: any) {

  //   validateParams(createOrderDto, ['billing', 'product', 'payment_method']);

  //   for (const productDataDto of createOrderDto.product) {
  //     validateParams(productDataDto, ['qty', 'product_id']);
  //   }

  //   let billingAddress = null;
  //   let shippingAddress = null;
  //   let isDeliver = createOrderDto.shipping_method === 'DELIVERY';

  //   if (isDeliver) {
  //     billingAddress = await this.billingService.addBilling(createOrderDto.billing);
  //     shippingAddress = await this.shippingService.addShipping(createOrderDto.shipping);

  //     if (createOrderDto?.is_address_save === 'Y') {
  //       const userAddress = { ...createOrderDto.shipping } as CreateUserAddressDto;

  //       const id = this.groupId();
  //       userAddress.group_id = id;
  //       userAddress.is_default = createOrderDto?.is_default_address === 'Y' ? 'Y' : 'N';
  //       userAddress.user_id = createOrderDto.user_id;
  //       userAddress.type = ADDRESS_TYPE.SHIPPING;

  //       await this.userAddressService.addShipping(userAddress);
  //       userAddress.type = ADDRESS_TYPE.BILLING;
  //       await this.userAddressService.addShipping(userAddress);
  //     }
  //   }

  //   const orders = new Orders();
  //   orders.shippingAddress = shippingAddress;
  //   orders.billingAddress = billingAddress;
  //   orders.shipping_method = createOrderDto.shipping_method;
  //   orders.status = ORDER_STATUS.PENDING;
  //   orders.payment_status = PAYMENT_STATUS.PENDING;
  //   orders.tracking_id = this.generateTrackingId();
  //   orders.order_id = this.generateTrackingId();
  //   orders.user = await this.userRepository.findOneBy({ id: createOrderDto.user_id });
  //   orders.guest = await this.guestRepository.findOneBy({ guest_id: createOrderDto.guest_id });

  //   let totalPrice = 0;
  //   let totalTax = 0;
  //   let totalDiscount = 0;
  //   let totalShipping = 0;

  //   const orderProducts: OrderProduct[] = [];
  //   applyAudit(orders, user, true);
  //   orders.total = 0;
  //   const ordersSaved = await this.ordersRepository.save(orders);

  //   for (const productDataDto of createOrderDto.product) {

  //     await this.cartService.removeProductFromCartForOrder(
  //       createOrderDto.user_id || null,
  //       null,
  //       productDataDto.product_id,
  //       productDataDto.variation_id,
  //     );

  //     let productFetched = await this.productRepository.findOne({
  //       where: { id: productDataDto.product_id },
  //       relations: [
  //         'shop', 'shop.vendor',
  //         'brand', 'category', 'sub_category',
  //         'sub_sub_category', 'sub_sub_sub_category',
  //         'product_type',
  //         'combination', 'combination.attributeValues',
  //       ],
  //     });

  //     productFetched.order_count =
  //       (productFetched.order_count || 0) + productDataDto.qty;

  //     productFetched.current_stock -= productDataDto.qty;
  //     productFetched = await this.productRepository.save(productFetched);

  //     if (productFetched?.shop?.vendor?.id) {
  //       await this.vendorService.updateVendorOrderCount(
  //         productFetched.shop.vendor.id,
  //         true,
  //       );
  //     }

  //     const productHistory =
  //       await this.productHistoryService.cloneProductToHistory(productFetched);

  //     const orderProduct = new OrderProduct();
  //     orderProduct.purchase_price = 0;
  //     orderProduct.tax_amount = 0;
  //     orderProduct.shipping_cost = productFetched.shipping_cost;
  //     orderProduct.discount_amount = 0;
  //     orderProduct.qty = productDataDto.qty;
  //     orderProduct.product = productHistory;

  //     let pCombAttribute = null;

  //     if (productDataDto.variation_id) {
  //       pCombAttribute =
  //         await this.productAttributeCombinationRepository.findOneBy({
  //           id: productDataDto.variation_id,
  //         });
  //     }

  //     const priceBase = pCombAttribute?.price || productFetched.unit_price;

  //     // Discount
  //     if (productFetched.discount_type === DISCOUNTMETHOD.FLAT) {
  //       orderProduct.purchase_price = priceBase;
  //       orderProduct.discount_amount = productFetched.discount;
  //     } else if (productFetched.discount_type === DISCOUNTMETHOD.PERCENT) {
  //       orderProduct.purchase_price = priceBase;
  //       orderProduct.discount_amount = (priceBase * productFetched.discount) / 100;
  //     } else {
  //       orderProduct.purchase_price = priceBase;
  //     }

  //     // Tax
  //     if (productFetched.tax_model === TAXMODEL.EXCLUDE) {
  //       if (productFetched.tax_type === 'FLAT') {
  //         orderProduct.tax_amount = productFetched.tax;
  //       } else if (productFetched.tax_type === 'PERCENT') {
  //         orderProduct.tax_amount = (priceBase * productFetched.tax) / 100;
  //       }
  //     }

  //     const subTax = orderProduct.tax_amount * productDataDto.qty;
  //     const subDiscount = orderProduct.discount_amount * productDataDto.qty;

  //     totalTax += subTax;
  //     totalDiscount += subDiscount;

  //     if (isDeliver) {
  //       totalShipping += productFetched.is_multiply_qty
  //         ? productFetched.shipping_cost * orderProduct.qty
  //         : productFetched.shipping_cost;
  //     }

  //     totalPrice += orderProduct.purchase_price * productDataDto.qty;

  //     orderProduct.orders = ordersSaved;
  //     orderProducts.push(orderProduct);
  //   }

  //   applyAudit(orderProducts, user, true);
  //   await this.ordersProductRepository.save(orderProducts);

  //   orders.total = (totalPrice + totalTax + totalShipping) - totalDiscount;
  //   const finalOrder = await this.ordersRepository.save(orders);

  //   // KOOMBIYO DELIVERY INTEGRATION
  //   let koombiyoWaybill = null;

  //   if (isDeliver) {
  //     try {
  //       // const waybill = await this.koombiyoService.getWaybill();

  //       // await this.koombiyoService.createDeliveryOrder({
  //       //   waybill,
  //       //   orderNo: orders.order_id,
  //       //   name: shippingAddress.full_name,
  //       //   address: shippingAddress.address_line_1,
  //       //   districtId: shippingAddress.district_id,
  //       //   cityId: shippingAddress.city_id,
  //       //   phone: shippingAddress.phone,
  //       //   codAmount: orders.total,
  //       // });

  //       // orders.tracking_id = waybill;
  //       // await this.ordersRepository.save(orders);
  //       const waybill = await this.koombiyoService.getWaybill();

  //       await this.koombiyoService.createDeliveryOrder({
  //         waybill,
  //         orderNo: orders.order_id,
  //         name: shippingAddress.full_name,
  //         address: shippingAddress.address_line_1,
  //         districtId: shippingAddress.district_id,
  //         cityId: shippingAddress.city_id,
  //         phone: shippingAddress.phone,
  //         codAmount: orders.total,
  //       });

  //       koombiyoWaybill = waybill;
  //       orders.tracking_id = waybill;
  //       orders.koombiyo_waybill = waybill;
  //       orders.delivery_provider = 'KOOMBIYO';

  //       await this.ordersRepository.save(orders);

  //     } catch (err) {
  //       this.logger.error('Koombiyo integration failed', err);
  //       // Order still exists even if delivery fails
  //     }
  //   }


  //   // PAYMENT
  //   let payment_id = null;
  //   let gatewayUrl = null;

  //   if (createOrderDto.payment_method === PAYMENT_METHOD.CARD) {
  //     const paymentDto: CreatePaymentDto = {
  //       user_id: createOrderDto.user_id,
  //       data_id: finalOrder.id,
  //       data_type: DATA_TYPE.ORDER_PAYMENT,
  //       payment_method: createOrderDto.payment_method,
  //       return_url_base: createOrderDto.return_url_base,
  //     };

  //     const { payment, gatewayUrl: url } =
  //       await this.paymentService.createPayment(paymentDto);

  //     payment_id = payment.id;
  //     gatewayUrl = url;
  //   }

  //   return {
  //     order_id: orders.order_id,
  //     tracking_id: koombiyoWaybill,
  //     payment_id,
  //     gatewayUrl,
  //   };
  // }
  //koombiyo integration version

  async create(createOrderDto: CreateOrderDto, user: any) {
    // ── 1. Determine Actor (User vs Guest) ──────────────────────────────────
    const isGuest = user?.role === 'guest_user';
    const effectiveUserId = Number(user?.id ?? user?.user_id ?? user?.guest_id ?? createOrderDto.user_id ?? createOrderDto.guest_id);

    // ── 2. Validate Essential Params ────────────────────────────────────────
    validateParams(createOrderDto, ['billing', 'product', 'payment_method', 'shop_slug', 'quote_token']);

    const isDeliver = (createOrderDto.shipping_method ?? 'DELIVERY') === 'DELIVERY';

    // ── 3. Fetch or Provision User Entity ───────────────────────────────────
    let userEntity: User | null = null;
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      userEntity = await this.userRepository.findOne({ where: { id: effectiveUserId } });
    }

    if (!userEntity && isGuest) {
      const guestEmail = this.normalizeEmail(createOrderDto.billing?.email);
      if (guestEmail) {
        userEntity = await this.userRepository.findOne({ where: { email: guestEmail, user_type: USER_TYPE.GUEST } });
      }
      if (!userEntity) {
        userEntity = await this.userRepository.save(
          this.userRepository.create({
            user_type: USER_TYPE.GUEST,
            email: guestEmail ?? null,
            name: createOrderDto.billing?.contact_name ?? null,
            phone: createOrderDto.billing?.contact_phone ?? null,
            status: STATUS.ACTIVE,
            is_active: true,
          }),
        );
      }
    }

    if (isGuest && !userEntity) {
      throw new BadRequestException('Guest user not found for checkout');
    }

    // ── 5. Address Creation & Address Saving ────────────────────────────────
    let shippingAddress = null;
    let billingAddress = null;

    if (isDeliver) {
      this.validateCheckoutAddresses(
        createOrderDto,
        isDeliver,
      );
      shippingAddress = await this.shippingService.addShipping(createOrderDto.shipping);
      billingAddress = await this.billingService.addBilling(createOrderDto.billing);
    }

    if (isDeliver && (createOrderDto.is_address_save === 'Y' || createOrderDto.is_address_save === 'true')) {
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
    let accountStatus: string = isGuest ? ACCOUNT_STATUS.NONE : ACCOUNT_STATUS.ACTIVE;

    if (isGuest && userEntity) {
      const guestCustomerResult = await this.handleGuestCustomer(
        userEntity,
        createOrderDto.create_account,
      );
      linkedUser = guestCustomerResult.linkedUser;
      accountStatus = guestCustomerResult.accountStatus;
    }

    // ── 7. Initialize Order Entity ──────────────────────────────────────────
    const confirmationToken = isGuest ? crypto.randomUUID() : null;
    const auditActor = isGuest
      ? { id: userEntity?.id ?? null, role: 'guest_user', roleType: 'guest_user' }
      : (user ?? { id: userEntity?.id ?? null, role: 'user', roleType: 'user' });

    const orders = new Orders();
    orders.shippingAddress = shippingAddress;
    orders.billingAddress = billingAddress;
    orders.shipping_method = createOrderDto.shipping_method ?? 'DELIVERY';
    orders.status = ORDER_STATUS.PENDING;
    orders.payment_status = PAYMENT_STATUS.PENDING;
    orders.tracking_id = this.generateTrackingId();
    orders.order_id = this.generateTrackingId();
    orders.checkout_type = isGuest ? CHECKOUT_TYPE.GUEST : CHECKOUT_TYPE.USER;
    orders.confirmation_token = confirmationToken;
    orders.user = linkedUser;
    orders.total = 0;

    applyAudit(orders, auditActor, true);
    const finalOrder = await this.ordersRepository.manager.transaction(async manager => {
      const quote = await this.quote(createOrderDto, manager);
      if (quote.quote_token !== createOrderDto.quote_token) {
        throw new ConflictException({ message: 'Prices or exchange rates changed. Review the updated checkout total.', quote });
      }
      orders.shop = { id: quote.shop_id } as Shop;
      const ordersSaved = await manager.save(Orders, orders);
      await this.processOrderItems(
        await this.resolveProductsToOrder(createOrderDto), ordersSaved,
        linkedUser?.id ?? null, createOrderDto.checkout_source ?? CHECKOUT_SOURCE.BUY_NOW,
        isDeliver, auditActor, manager, quote,
      );
      ordersSaved.total = Number(quote.total);
      ordersSaved.offer_code = createOrderDto.offer_code?.trim().toUpperCase() || null;
      ordersSaved.offer_discount_amount = Number(quote.order_discount);
      await manager.update(Shop, quote.shop_id, { currency_locked: true });
      if (ordersSaved.offer_code) await this.offerService.markCodeAsUsed(ordersSaved.offer_code, ordersSaved.id, manager);
      return manager.save(Orders, ordersSaved);
    });

    // ── 10. Post-Order Integrations (Koombiyo, Emails, Payments) ──────────────
    const { koombiyoWaybill, payment_id, gatewayUrl } =
      await this.handlePostOrderIntegrations(
        finalOrder,
        createOrderDto,
        shippingAddress,
        linkedUser?.id ?? null,
      );

    return {
      order_id: finalOrder.order_id,
      order_number: finalOrder.order_id,
      checkout_type: finalOrder.checkout_type,
      payment_method: createOrderDto.payment_method ?? PAYMENT_METHOD.CASH,
      tracking_id: koombiyoWaybill,
      confirmation_token: confirmationToken,
      account: {
        status: accountStatus,
      },
      payment_id,
      gatewayUrl,
      payment: {
        required: createOrderDto.payment_method === PAYMENT_METHOD.CARD,
        gateway_url: gatewayUrl,
      },
    };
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
    }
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

  private async resolveProductsToOrder(
    dto: CreateOrderDto,
  ): Promise<Array<{ product_id: string; variation_id: number | null; qty: number }>> {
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
    items: Array<{ product_id: string; variation_id: number | null; qty: number }>,
    order: Orders, userId: number | null, checkoutSource: CHECKOUT_SOURCE,
    isDeliver: boolean, actor: any, manager: EntityManager, quote: any,
  ): Promise<void> {
    const shop = await manager.findOneOrFail(Shop, { where: { id: quote.shop_id }, relations: ['vendor'] });
    for (const item of items) {
      const product = await manager.findOne(Product, {
        where: { id: item.product_id },
        relations: ['shop', 'shop.vendor', 'brand', 'category', 'sub_category', 'sub_sub_category', 'sub_sub_sub_category', 'product_type', 'combination', 'combination.attributeValues'],
      });
      const line = quote.lines.find(row => row.product_id === item.product_id && (row.variation_id || 0) === (item.variation_id || 0));
      product.order_count = (product.order_count || 0) + item.qty;
      product.current_stock -= item.qty;
      await manager.save(Product, product);
      if (shop.vendor?.id) await manager.increment(Vendor, { id: shop.vendor.id }, 'order_count', 1);
      if (item.variation_id) await manager.decrement(ProductAttributeCombination, { id: item.variation_id }, 'stock', item.qty);
      const history = await this.productHistoryService.cloneProductToHistory({
        ...product, shop, name: line.name, description: line.description, thumbnail: line.thumbnail,
        price_currency: 'LKR', unit_price: Number(line.source_unit_price),
        combination: product.combination.filter(comb => comb.id === item.variation_id)
          .map(comb => ({ ...comb, price: Number(line.source_unit_price) })),
      }, manager);
      const ordered = manager.create(OrderProduct, {
        orders: order, product: history, qty: item.qty,
        purchase_price: Number(line.purchase_price), discount_amount: Number(line.discount_amount),
        tax_amount: Number(line.tax_amount), shipping_cost: Number(line.shipping_cost),
        processing_fee: Number(line.processing_fee), order_discount_amount: Number(line.order_discount_amount), is_shipping_multiply_qty: line.is_shipping_multiply_qty,
        productAttributeCombination: item.variation_id ? history.combination.find(comb => comb.original_variation_id === item.variation_id) : null,
      });
      await manager.save(OrderProduct, ordered);
      if (checkoutSource === CHECKOUT_SOURCE.CART && userId) {
        const cartItems = await manager.find(CartProduct, { where: { product: { id: item.product_id }, cart: { user: { id: userId } } }, relations: ['productAttributeCombination'] });
        const matching = cartItems.filter(row => (row.productAttributeCombination?.id || 0) === (item.variation_id || 0));
        if (matching.length) await manager.remove(CartProduct, matching);
      }
    }
  }

  async quote(dto: CreateOrderDto, manager?: EntityManager) {
    const { minimumTotals, ...quote } = await this.pricingService.quote({ shop_slug: dto.shop_slug, product: await this.resolveProductsToOrder(dto), shipping_method: dto.shipping_method }, manager);
    const code = dto.offer_code?.trim().toUpperCase();
    const offer = code ? await this.offerService.validateOfferCode({ code, items: dto.product } as any, Number(quote.subtotal), manager) : null;
    const orderDiscount = roundMoney(D.min(offer?.discount_amount || 0, new D(quote.subtotal).minus(quote.discount)), quote.currency);
    const allocations = allocateMoney(orderDiscount, quote.lines.map(line => new D(line.subtotal).minus(line.discount).toString()), quote.currency);
    if (quote.lines.some((line, i) => new D(line.subtotal).minus(line.discount).minus(allocations[i]).lt(minimumTotals[i])))
      throw new BadRequestException('The offer exceeds the available price reduction.');
    const lines = quote.lines.map((line, index) => ({ ...line, order_discount_amount: allocations[index] }));
    const result = { ...quote, lines, offer_code: code || null, order_discount: orderDiscount, total: roundMoney(D.max(0, new D(quote.total).minus(orderDiscount)), quote.currency) };
    return { ...result, quote_token: this.pricingService.token(result) };
  }

  // ─── Handle guest customer: find/create user if needed ─────────────────────
  private normalizeEmail(email?: string | null): string | null {
    const normalizedEmail = email?.trim().toLowerCase();
    return normalizedEmail || null;
  }

  private async handleGuestCustomer(
    guestUser: User,
    createAccount?: boolean,
  ): Promise<{ linkedUser: User | null; accountStatus: string }> {
    const shouldCreateAccount =
      createAccount === true || String(createAccount).toLowerCase() === 'true';

    if (!shouldCreateAccount) {
      return { linkedUser: guestUser, accountStatus: ACCOUNT_STATUS.NONE };
    }

    const accountEmail = this.normalizeEmail(guestUser.email);
    const accountName = guestUser.name || 'Customer';
    const accountPhone = guestUser.phone || '';

    if (!accountEmail) {
      throw new BadRequestException('Customer email is required to create an account');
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
    const savedUser = await this.userRepository.save(guestUser);

    try {
      await this.mailService.sendSystemEmail(
        { email: accountEmail, name: accountName },
        'Activate Your Account',
        `Hi ${accountName},\n\nYour order was placed successfully. Click the link below to activate your account.\n\nPlease contact support to set your password.\n\nThank you!`,
      );
    } catch (err) {
      this.logger.error('Account activation email failed', err);
    }

    return { linkedUser: savedUser, accountStatus: ACCOUNT_STATUS.ACTIVE };
  }

  // ─── Post-order integrations: Koombiyo, emails, and payments ───────────────
  private async handlePostOrderIntegrations(
    finalOrder: Orders,
    dto: CreateOrderDto,
    shippingAddress: any,
    effectiveUserId: number | null,
  ): Promise<{ koombiyoWaybill: string | null; payment_id: any; gatewayUrl: string | null }> {
    const isDeliver = (finalOrder.shipping_method === 'DELIVERY');
    let koombiyoWaybill: string | null = null;

    // 1. Koombiyo Logistics
    if (isDeliver && shippingAddress) {
      try {
        const rawDistrictId = (shippingAddress as any)?.district_id ?? (dto.shipping as any)?.district_id ?? (dto.billing as any)?.district_id;
        const rawCityId = (shippingAddress as any)?.city_id ?? (dto.shipping as any)?.city_id ?? (dto.billing as any)?.city_id;

        const districtId = rawDistrictId ? Number(rawDistrictId) : 0;
        const cityId = rawCityId ? Number(rawCityId) : 0;

        const waybill = await this.koombiyoService.getWaybill();
        await this.koombiyoService.createDeliveryOrder({
          waybill,
          orderNo: finalOrder.order_id,
          name: shippingAddress.contact_name ?? dto.shipping?.contact_name ?? dto.billing?.contact_name ?? 'Customer',
          address: shippingAddress.address ?? shippingAddress.address_line_1,
          districtId,
          cityId,
          phone: shippingAddress.contact_phone ?? shippingAddress.phone,
          codAmount: finalOrder.total,
        });
        koombiyoWaybill = waybill;
        finalOrder.tracking_id = waybill;
        finalOrder.koombiyo_waybill = waybill;
        finalOrder.delivery_provider = 'KOOMBIYO';
        await this.ordersRepository.save(finalOrder);
      } catch (err) {
        this.logger.error('Koombiyo integration failed', err);
      }
    }

    // 2. Customer Confirmation Email (for CASH orders)
    if (dto.billing?.email && dto.payment_method === PAYMENT_METHOD.CASH) {
      const freshForEmail = await this.ordersRepository.findOne({
        where: { id: finalOrder.id },
        relations: [
          'orderProducts', 'orderProducts.product',
          'orderProducts.productAttributeCombination',
          'shippingAddress', 'billingAddress', 'user',
        ],
      });
      if (freshForEmail) {
        try {
          await this.mailService.sendSystemEmail(
            {
              email: dto.billing.email,
              name: dto.billing.contact_name ?? dto.shipping?.contact_name ?? 'Customer',
            },
            "Order Confirmation – We've Received Your Order",
            this.buildCustomerOrderEmail(freshForEmail),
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
          'orderProducts', 'orderProducts.product',
          'orderProducts.product.shop', 'orderProducts.product.shop.vendor',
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

    // 4. Payment Gateway Integration & Payment Record Creation
    let payment_id = null;
    let gatewayUrl: string | null = null;
    const paymentMethod = dto.payment_method ?? PAYMENT_METHOD.CASH;

    if (paymentMethod === PAYMENT_METHOD.CARD) {
      const paymentDto: CreatePaymentDto = {
        user_id: effectiveUserId ?? null,
        data_id: finalOrder.id,
        data_type: DATA_TYPE.ORDER_PAYMENT,
        payment_method: paymentMethod,
        return_url_base: dto.return_url_base,
      };
      const { payment, gatewayUrl: url } = await this.paymentService.createPayment(paymentDto);
      payment_id = payment.id;
      gatewayUrl = url;
    } else {
      // Automatically create a payment record in payments table for CASH and BANK_TRANSFER
      const payment = this.paymentRepository.create({
        user: effectiveUserId ? ({ id: effectiveUserId } as any) : null,
        data_id: finalOrder.id,
        data_type: DATA_TYPE.ORDER_PAYMENT,
        payment_method: paymentMethod,
        amount: finalOrder.total,
        payment_status: PAYMENT_STATUS_METHOD.PENDING,
        txn_type: TXN_TYPE.CUSTOMER,
        reference_number: `REF-${Date.now()}`,
        is_checked: 'N',
        is_processed: 'N',
        country: 'LK',
      });
      const savedPayment = await this.paymentRepository.save(payment);
      payment_id = savedPayment.id;
    }

    return { koombiyoWaybill, payment_id, gatewayUrl };
  }

  // ─── GET /orders/:orderNumber/confirmation ──────────────────────────────────
  async getOrderConfirmation(orderNumber: string, confirmationToken: string) {
    const order = await this.ordersRepository.findOne({
      where: { order_id: orderNumber },
      relations: [
        'orderProducts', 'orderProducts.product',
        'orderProducts.productAttributeCombination',
        'shippingAddress', 'billingAddress', 'user',
      ],
    });

    if (!order) throw new NotFoundException('Order not found');
    if (!order.confirmation_token || order.confirmation_token !== confirmationToken) {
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
      status: order.status,
      payment_status: order.payment_status,
      payment_method: payment?.payment_method ?? PAYMENT_METHOD.CASH,
      checkout_type: order.checkout_type,
      customer_name: order.user?.name || order.shippingAddress?.contact_name || 'Customer',
      customer_email: order.user?.email || order.billingAddress?.email || null,
      customer_phone: order.user?.phone || order.shippingAddress?.contact_phone || null,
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

  private formatOrderUser(order: Orders): any {
    if (!order) return order;

    if (order.user) {
      const isGuest = order.user.user_type === USER_TYPE.GUEST || (order.checkout_type === CHECKOUT_TYPE.GUEST);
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

  async view(createOrderDto: CreateOrderDto) {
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
    const {user_id,order_type,vendor_id,shop_id,date_from,date_to, guest_id, status, name, search_term, sub_admin_id, page, limit} = createOrderDto;
    const effectiveUserId = Number(user_id || guest_id);

    validateParams(createOrderDto,['page','limit'])
    const query = this.ordersRepository.createQueryBuilder('order');

    // Add relations
    query.leftJoinAndSelect('order.orderProducts', 'orderProducts')
        .leftJoinAndSelect('orderProducts.product', 'products')
        .leftJoin('products.shop', 'shop')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoin('vendor.sub_admin', 'sub_admin')
        .leftJoinAndSelect('orderProducts.productAttributeCombination', 'productAttributeCombination')
        .leftJoinAndSelect('order.shippingAddress', 'shippingAddress')
        .leftJoinAndSelect('order.billingAddress', 'billingAddress')
        .leftJoinAndSelect('order.user', 'user');

    // Filter by status
    if (status) {
      query.andWhere('order.status = :status', {status});
    }
    if (shop_id) {
      query.andWhere('shop.id = :shop_id', {shop_id});
    }
    if (order_type=='VENDOR') {
      query.andWhere('vendor.id = :vendor_id', {vendor_id});
    }
    if (order_type=='IN_HOUSE') {
      query.andWhere('products.shop is null');
    }

    if (date_from && date_to) {

      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);

      query.andWhere('order.created_datetime BETWEEN :adjustedDateFrom AND :adjustedDateTo', {
        adjustedDateFrom,
        adjustedDateTo
      });
    } else if (date_from) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);
      query.andWhere('order.created_datetime >= :adjustedDateFrom', { adjustedDateFrom });
    } else if (date_to) {
      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime <= :adjustedDateTo', { adjustedDateTo });
    }

    // Filter by customer_id
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('user.id = :effectiveUserId', { effectiveUserId });
    }
    const searchTerm = search_term?.trim() || (createOrderDto as any).search?.trim() || name?.trim();
    if (searchTerm) {
      query.andWhere(new Brackets(qb => {
        qb.where('order.order_id LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('order.tracking_id LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('user.name LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('user.phone LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('user.email LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('shippingAddress.contact_name LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('shippingAddress.contact_phone LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('billingAddress.contact_name LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('billingAddress.contact_phone LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('billingAddress.email LIKE :searchTerm', { searchTerm: `%${searchTerm}%` });
      }));
    }
    if (sub_admin_id) {
      query.andWhere('sub_admin.id = :sub_admin_id', { sub_admin_id });
    }
    query.distinct(true);

    query.orderBy('order.created_datetime', 'DESC');

    // Pagination
    const result = await paginate(query, page, limit);
    if (result && Array.isArray(result.data) && result.data.length > 0) {
      const orderIds = result.data.map(o => o.id);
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
        (order as any).payment_method = payment?.payment_method ?? PAYMENT_METHOD.CASH;
        (order as any).payment_image = payment?.ref_image ?? null;
        (order as any).payment_slip = payment?.ref_image ?? null;
        this.formatOrderUser(order);
      });
    }
    return result;
  }

  async exportOrdersToExcel(createOrderDto: CreateOrderDto, res: any) {
    const {user_id,order_type,vendor_id,shop_id,date_from,date_to, guest_id, status, name, search_term, sub_admin_id} = createOrderDto;

    const query = this.ordersRepository.createQueryBuilder('order');

    // Add relations
    query.leftJoinAndSelect('order.orderProducts', 'orderProducts')
        .leftJoinAndSelect('orderProducts.product', 'products')
        .leftJoin('products.shop', 'shop')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoin('vendor.sub_admin', 'sub_admin')
        .leftJoinAndSelect('orderProducts.productAttributeCombination', 'productAttributeCombination')
        .leftJoinAndSelect('order.shippingAddress', 'shippingAddress')
        .leftJoinAndSelect('order.billingAddress', 'billingAddress')
        .leftJoinAndSelect('order.user', 'user');

    // Filter by status
    if (status) {
      query.andWhere('order.status = :status', {status});
    }
    if (shop_id) {
      query.andWhere('shop.id = :shop_id', {shop_id});
    }
    if (order_type=='VENDOR') {
      query.andWhere('vendor.id = :vendor_id', {vendor_id});
    }
    if (order_type=='IN_HOUSE') {
      query.andWhere('products.shop is null');
    }

    if (date_from && date_to) {

      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);

      query.andWhere('order.created_datetime BETWEEN :adjustedDateFrom AND :adjustedDateTo', {
        adjustedDateFrom,
        adjustedDateTo
      });
    } else if (date_from) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);
      query.andWhere('order.created_datetime >= :adjustedDateFrom', { adjustedDateFrom });
    } else if (date_to) {
      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime <= :adjustedDateTo', { adjustedDateTo });
    }

    // Filter by customer_id
    const effectiveUserId = Number(user_id ?? guest_id);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('user.id = :effectiveUserId', { effectiveUserId });
    }
    const searchTerm = search_term?.trim() || (createOrderDto as any).search?.trim() || name?.trim();
    if (searchTerm) {
      query.andWhere(new Brackets(qb => {
        qb.where('order.order_id LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('order.tracking_id LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('user.name LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('user.phone LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('user.email LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('shippingAddress.contact_name LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('shippingAddress.contact_phone LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('billingAddress.contact_name LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('billingAddress.contact_phone LIKE :searchTerm', { searchTerm: `%${searchTerm}%` })
          .orWhere('billingAddress.email LIKE :searchTerm', { searchTerm: `%${searchTerm}%` });
      }));
    }
    if (sub_admin_id) {
      query.andWhere('sub_admin.id = :sub_admin_id', { sub_admin_id });
    }
    query.distinct(true);

    query.orderBy('order.created_datetime', 'DESC');
    const orders = await query.getMany();

    if (orders.length > 0) {
      const orderIds = orders.map(o => o.id);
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
        created_datetime: order.created_datetime ? new Date(order.created_datetime).toLocaleDateString('en-GB') : '',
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
    const { vendor_id, shop_id, user_id, guest_id, sub_admin_id } = createOrderDto;

    // Create a query builder
    const query = this.ordersRepository.createQueryBuilder('order');

    // Add necessary joins
    query.leftJoin('order.orderProducts', 'orderProducts')
         .leftJoin('orderProducts.product', 'products')
         .leftJoin('products.shop', 'shop')
         .leftJoin('shop.vendor', 'vendor')
         .leftJoin('vendor.sub_admin', 'sub_admin')
         .leftJoin('order.user', 'user');
    query.select([
      `COUNT(DISTINCT CASE WHEN order.status = 'PENDING' THEN order.id END) AS pendingCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'PACKAGING' THEN order.id END) AS packagingCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'OUT_OF_DELIVERY' THEN order.id END) AS outOfDeliveryCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'FAILED_TO_DELIVER' THEN order.id END) AS failedToDeliverCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'RETURNED' THEN order.id END) AS returnCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'CANCELED' THEN order.id END) AS canceledCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'DELIVERED' THEN order.id END) AS deliveredCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'COMPLETED' THEN order.id END) AS completedCount`,
      `COUNT(DISTINCT order.id) AS totalOrderCount`
    ]);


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

  generateTrackingId() {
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

  async statusUpdate(id: number, vendor_id: number, order_product_id: number, status: string, user: any) {
  let order: Orders = null;
  let orderProduct: OrderProduct = null;

  if (order_product_id) {
    orderProduct = await this.ordersProductRepository.findOne({
      where: { id: order_product_id },
      relations: ['orders'], // Needed to get the parent order
    });

    if (orderProduct) {
      orderProduct.status = status;
      applyAudit(orderProduct, user);
      await this.ordersProductRepository.save(orderProduct);
      order = orderProduct.orders;
    }
  } else {
    order = await this.ordersRepository.findOne({
      where: { id },
      relations: ['orderProducts'],
    });

    if (order) {
      order.status = status;
      applyAudit(order, user);
      await this.ordersRepository.save(order);
    }
  }

  // Check if all order products are COMPLETED or RETURNED
  if (order) {
    const orderWithProducts = await this.ordersRepository.findOne({
      where: { id: order.id },
      relations: ['orderProducts'],
    });

    const allCompletedOrReturned = orderWithProducts.orderProducts.every((product) =>
      ['COMPLETED', 'RETURNED'].includes(product.status)
    );

    if (allCompletedOrReturned) {
      orderWithProducts.status = 'COMPLETED';
      applyAudit(orderWithProducts, user);
      await this.ordersRepository.save(orderWithProducts);
    }
  }

  const createOrderDto = new CreateOrderDto();
  createOrderDto.vendor_id = vendor_id;
  createOrderDto.order_id = id;
  return this.view(createOrderDto);
}


  async paymentStatusUpdate(id: number,vendor_id:number, status: string, user: any) {

    const order :Orders= await this.ordersRepository.findOne({
      where: {id: id},
    });
    order.payment_status = status;
    applyAudit(order, user);
    await this.ordersRepository.save(order);

    let createOrderDto = new CreateOrderDto();
    createOrderDto.vendor_id = vendor_id;
    createOrderDto.order_id = id;
    return this.view(createOrderDto);
  }

  public buildCustomerOrderEmail(
    order: Orders,
  ): string {
    const currency = order.orderProducts?.[0]?.product?.shop?.display_currency || 'LKR';
    const customerName = order.user?.f_name ?? order.user?.name ?? 'Customer';
    const orderId = order.order_id;
    const orderDate = new Date(order.created_datetime).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    // Calculate totals from order products
    let subtotal = 0;
    let totalTax = 0;
    let totalShipping = 0;
    let totalDiscount = 0;
    let totalProcessing = 0;

    // Build product rows
    let productRows = '';
    if (order.orderProducts && order.orderProducts.length > 0) {
      productRows = order.orderProducts.map((op) => {
        const productName = op.product?.name || 'Product';
        const productImage = op.product?.thumbnail || '';
        const variation = op.productAttributeCombination?.variation || '';
        const quantity = op.qty;
        const price = op.purchase_price;
        
        // Calculate line totals
        const lineTax = (op.tax_amount || 0) * quantity;
        const lineDiscount = (op.discount_amount || 0) * quantity + (op.order_discount_amount || 0);
        const lineShipping = op.is_shipping_multiply_qty === true 
          ? (op.shipping_cost || 0) * quantity 
          : (op.shipping_cost || 0);
        
        subtotal += price * quantity;
        totalTax += lineTax;
        totalDiscount += lineDiscount;
        totalShipping += lineShipping;
        totalProcessing += Number(op.processing_fee || 0);

        const itemTotal = (price * quantity) + lineTax - lineDiscount;

        return `
        • ${productName}${variation ? ` (${variation})` : ''}
          Quantity: ${quantity} × ${currency} ${price.toFixed(2)}
          Subtotal: ${currency} ${itemTotal.toFixed(2)}
        `;
      }).join('\n');
    }

    // Shipping address
    let shippingInfo = '';
    if (order.shippingAddress) {
      const addr = order.shippingAddress;
      shippingInfo = `
        Shipping Address:
        ${addr.contact_name || ''}
        ${addr.address || ''}
        ${addr.city || ''}, ${addr.zip_code || ''}
        ${addr.country || ''}
        Phone: ${addr.contact_phone || ''}`;
            }

            const emailBody = `Dear ${customerName},

        Thank you for placing your order with shop.bizbuddy.lk!

        Your order has been successfully received and is currently being processed. We will notify you as your order progresses through each stage.

        ORDER DETAILS
        ═══════════════════════════════════════════════
        Order ID: ${orderId}
        Order Date: ${orderDate}
        Payment Status: ${order.payment_status}
        Shipping Method: ${order.shipping_method || 'Standard'}

        PRODUCTS ORDERED
        ═══════════════════════════════════════════════
        ${productRows}

        ORDER SUMMARY
        ═══════════════════════════════════════════════
        Subtotal:           ${currency} ${subtotal.toFixed(2)}
        Tax:                ${currency} ${totalTax.toFixed(2)}
        Shipping:           ${currency} ${totalShipping.toFixed(2)}
        Processing fees:    ${currency} ${totalProcessing.toFixed(2)}
        Discount:          -${currency} ${totalDiscount.toFixed(2)}
        ─────────────────────────────────────────────────
        Total:              ${currency} ${order.total.toFixed(2)}
        ${shippingInfo}

        You can track your order status by logging into your account on shop.bizbuddy.lk

        If you have any questions about your order, please don't hesitate to contact our customer support team.

        Thank you for shopping with us!

        Best regards,
        The shop.bizbuddy.lk Team`;

    return emailBody;
  }

   /**
   * Send order confirmation emails to all vendors involved in the order
   */
  public async sendOrderConfirmationEmailsToVendors(order: Orders): Promise<void> {
    if (!order.orderProducts || order.orderProducts.length === 0) return;

    const notified = new Set<number>();
    
    for (const op of order.orderProducts) {
      const vendor = op.product?.shop?.vendor;
      if (vendor?.id && vendor.email && !notified.has(vendor.id)) {
        notified.add(vendor.id);

        const vendorProducts = order.orderProducts
          .filter(p => p.product?.shop?.vendor?.id === vendor.id)
          .map(p => `${p.product?.name || 'Product'} (Qty: ${p.qty})`)
          .join('\n           ');

        const emailBody = `Dear ${vendor.shop?.name ?? 'Vendor'},

          A new paid order has been placed by a customer on shop.bizbuddy.lk

          ORDER DETAILS
          ═══════════════════════════════════════════════
          Order ID: ${order.order_id}
          Order Date: ${new Date(order.created_datetime).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
          Payment Status: ${order.payment_status}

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

  async uploadBankSlip(
    dto: UploadBankSlipDto,
    file: Express.Multer.File,
    user: any,
    req: any,
  ) {
    if (!file) {
      throw new BadRequestException('Deposit slip file (slip_image) is required');
    }

    const orderIdStr = String(dto.order_id || '').trim();
    if (!orderIdStr) {
      throw new BadRequestException('order_id is required');
    }

    let order = await this.ordersRepository.findOne({
      where: { order_id: orderIdStr },
      relations: ['user'],
    });

    if (!order && !isNaN(Number(orderIdStr))) {
      order = await this.ordersRepository.findOne({
        where: { id: Number(orderIdStr) },
        relations: ['user'],
      });
    }

    if (!order) {
      throw new NotFoundException(`Order with id ${orderIdStr} not found`);
    }

    // Verify order ownership
    const effectiveUserId = Number(user?.id ?? user?.user_id ?? user?.guest_id);
    if (user?.role === 'user' || user?.role === 'guest_user') {
      if (!order.user || order.user.id !== effectiveUserId) {
        throw new ForbiddenException('You are not authorized to upload a slip for this order');
      }
    } else if (user?.role !== 'admin') {
      throw new ForbiddenException('You are not authorized to upload a slip for this order');
    }

    // Check if deposit slip already uploaded (re-upload not allowed)
    let payment = await this.paymentRepository.findOne({
      where: {
        data_type: DATA_TYPE.ORDER_PAYMENT,
        data_id: order.id,
      },
    });

    if (payment && payment.ref_image) {
      throw new BadRequestException('A deposit slip has already been uploaded for this order');
    }

    // Upload file via MediaService
    const fileName = await this.mediaService.uploadImage(file, order.order_id, 'payment');

    // Build full slip URL
    let baseUrl: string;
    try {
      baseUrl = this.configurationService.apiBaseUrl;
    } catch {
      baseUrl = `${req.protocol}://${req.get('host')}`;
    }
    if (!baseUrl) {
      baseUrl = `${req.protocol}://${req.get('host')}`;
    }
    baseUrl = baseUrl.replace(/\/$/, '');
    const slipUrl = `${baseUrl}/api/v1/media/${fileName}?type=payment`;

    const uploadedAt = new Date();

    if (!payment) {
      payment = new Payment();
      payment.payment_status = PAYMENT_STATUS_METHOD.PENDING;
      payment.payment_method = PAYMENT_METHOD.BANK_TRANSFER;
      payment.data_type = DATA_TYPE.ORDER_PAYMENT;
      payment.data_id = order.id;
      payment.amount = order.total;
      payment.ref_image = fileName;
      payment.bank_ref_id = dto.transaction_reference ?? null;
      payment.remark = dto.notes ?? null;
      payment.txn_type = TXN_TYPE.CUSTOMER;
      payment.user = order.user ?? null;
      payment.reference_number = `REF-${Date.now()}`;
      payment.is_checked = 'N';
      payment.is_processed = 'N';
      payment.country = 'LK';
    } else {
      payment.payment_status = PAYMENT_STATUS_METHOD.PENDING;
      payment.payment_method = PAYMENT_METHOD.BANK_TRANSFER;
      payment.ref_image = fileName;
      if (dto.transaction_reference) {
        payment.bank_ref_id = dto.transaction_reference;
      }
      if (dto.notes) {
        payment.remark = dto.notes;
      }
    }

    await this.paymentRepository.save(payment);

    // Keep order payment_status as PENDING
    order.payment_status = PAYMENT_STATUS.PENDING;
    await this.ordersRepository.save(order);

    // Send email notification to active admins
    try {
      const admins = await this.adminRepository.find({
        where: { status: true, is_deleted: false },
      });
      for (const admin of admins) {
        if (admin.email) {
          const emailBody = `A customer has uploaded a bank deposit slip for verification.

Order Details:
------------------------------------------
Order ID: #${order.id}
Order Number: ${order.order_id}
Total Amount: LKR ${order.total}
Transaction Reference: ${dto.transaction_reference || 'N/A'}
Notes: ${dto.notes || 'N/A'}
Slip URL: ${slipUrl}
Uploaded At: ${uploadedAt.toISOString()}

Please log in to the admin panel to review and verify this payment.`;

          await this.mailService.sendSystemEmail(
            { email: admin.email, name: admin.name || 'Admin' },
            `Bank Deposit Slip Uploaded - Order #${order.id}`,
            emailBody,
          );
        }
      }
    } catch (err) {
      this.logger.error('Failed to send admin notification email for bank slip upload', err);
    }

    return {
      order_id: order.order_id,
      slip_url: fileName,
      payment_status: PAYMENT_STATUS.PENDING,
      uploaded_at: uploadedAt.toISOString(),
    };
  }
}
