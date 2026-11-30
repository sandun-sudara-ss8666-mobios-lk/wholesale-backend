import { Module } from '@nestjs/common';
import { QuotationRequestsService } from './quotation-requests.service';
import { QuotationRequestsController } from './quotation-requests.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuotationRequestsProduct } from 'src/quotation-requests-product/entities/quotation-requests-product.entity';
import { QuotationRequest } from './entities/quotation-request.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { User } from 'src/user/entities/user.entity';
import { Product } from 'src/product/entities/product.entity';
import {Vendor} from "../vendor/entities/vendor.entity";
import {QuotationCartService} from "../quotation-cart/quotation-cart.service";
import {QuotationCart} from "../quotation-cart/entities/quotation-cart.entity";
import {QuotationItem} from "../quotation-cart/entities/quotation-item.entity";
import {ChatRoomModule} from "../chat-room/chat-room.module";
import {ChatRoom} from "../chat-room/entities/chat-room.entity";
import {ChatMessage} from "../chat-room/entities/chat-messages.entity";
import {OrderProduct} from "../order-product/entities/order-product.entity";
import {Attribute} from "../attribute/entities/attribute.entity";
import {QuotationRequestDocument} from "../chat-room/entities/quotation-request-file.entity";
import {WishListProduct} from "../wish-list/entities/wish-list-product.entity";
import { MailService } from 'src/mail/mail.service';

@Module({
  imports: [
    ChatRoomModule,
    TypeOrmModule.forFeature([
      QuotationRequest,
      ProductAttributeCombination,
      QuotationRequestsProduct,
      WishListProduct,
      User,
      ChatRoom,
      ChatMessage,
      OrderProduct,
      Product,
      Vendor,
      QuotationCart,
      QuotationItem,
        Attribute,
        QuotationRequestDocument
    ]),
  ],
  controllers: [QuotationRequestsController],
  providers: [QuotationRequestsService, QuotationCartService, MailService],
})
export class QuotationRequestsModule {}
