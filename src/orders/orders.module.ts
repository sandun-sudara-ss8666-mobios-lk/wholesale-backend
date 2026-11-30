/* eslint-disable prettier/prettier */
import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import {TypeOrmModule} from "@nestjs/typeorm";
import {Orders} from "./entities/order.entity";
import {OrderProduct} from "../order-product/entities/order-product.entity";
import {Product} from "../product/entities/product.entity";
import {ProductAttributeCombination} from "../product-attribute-combination/entities/product-attribute-combination.entity";
import {ShippingAddressService} from "../shipping-address/shipping-address.service";
import {BillingAddressService} from "../billing-address/billing-address.service";
import {User} from "../user/entities/user.entity";
import {ShippingAddress} from "../shipping-address/entities/shipping-address.entity";
import {BillingAddress} from "../billing-address/entities/billing-address.entity";
import { VendorModule } from 'src/vendor/vendor.module';
import {UserAddressService} from "../user-address/user-address.service";
import {UserAddress} from "../user-address/entities/user-address.entity";
import {CartService} from "../cart/cart.service";
import {Cart} from "../cart/entities/cart.entity";
import {CartProduct} from "../cart/entities/cart-product.entity";
import { PaymentsModule } from 'src/payments/payments.module';
import { ProductHistoryModule } from 'src/product-history/product-history.module';
import { IntegrationsModule } from 'src/integrations/integrations.module';
import { MailModule } from 'src/mail/mail.module';
import { UserModule } from 'src/user/user.module';

import { Payment } from 'src/payments/entities/payment.entity';
import { Admin } from 'src/admin/entities/admin.entity';
import { MediaModule } from 'src/media/media.module';
import { ConfigurationModule } from 'src/configuration/configuration.module';
import { OfferModule } from 'src/offer/offer.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Orders,
      ProductAttributeCombination,
      UserAddress,
      OrderProduct,
      CartProduct,
      Cart,
      User,
      ShippingAddress,
      BillingAddress,
      Product,
      Payment,
      Admin,
    ]),
    VendorModule,
    PaymentsModule,
    ProductHistoryModule,
    IntegrationsModule,
    MailModule,
    UserModule,
    MediaModule,
    ConfigurationModule,
    OfferModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService, CartService, ShippingAddressService, UserAddressService, BillingAddressService],
})
export class OrdersModule {}
