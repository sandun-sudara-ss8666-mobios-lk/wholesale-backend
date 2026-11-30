import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { ContactSubmissionGuard } from './contact-submission.guard';

import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatRoom } from './entities/chat-room.entity';
import { ChatMessage } from './entities/chat-messages.entity';
import { User } from '../user/entities/user.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { ChatController } from './chat-room.controller';
import { ChatService } from './chat-room.service';
import { Product } from '../product/entities/product.entity';
import { Attribute } from '../attribute/entities/attribute.entity';
import {OrderProduct} from "../order-product/entities/order-product.entity";
import {QuotationRequestDocument} from "./entities/quotation-request-file.entity";
import {WishListProduct} from "../wish-list/entities/wish-list-product.entity";
import {QuotationRequestsProduct} from "../quotation-requests-product/entities/quotation-requests-product.entity";

@Module({
  imports: [
    UserModule,
    TypeOrmModule.forFeature([
      ChatRoom,
      ChatMessage,
      QuotationRequestDocument,
      WishListProduct,
      QuotationRequestsProduct,
      User,
      Vendor,
      OrderProduct,
      Product,
      Attribute,
    ]), // Add the required entities
  ],
  controllers: [ChatController],
  providers: [ChatService, ContactSubmissionGuard],
  exports: [ChatService], // Export service if needed elsewhere
})
export class ChatRoomModule {}
