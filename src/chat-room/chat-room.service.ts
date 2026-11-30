import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatRoom, ChatType } from './entities/chat-room.entity';
import { ChatMessage } from './entities/chat-messages.entity';
import { User } from '../user/entities/user.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { CreateChatDto } from './dto/create-chat.dto';
import {paginate, paginateDynamicField} from '../common/helpers/common.helper';
import { Product } from '../product/entities/product.entity';
import { Attribute } from '../attribute/entities/attribute.entity';
import { GetChatMessagesDto } from './dto/get-chat-messages.dto';
import {OrderProduct} from "../order-product/entities/order-product.entity";
import {QuotationRequestDocument} from "./entities/quotation-request-file.entity";
import {QuotationRequestsProduct} from "../quotation-requests-product/entities/quotation-requests-product.entity";
import {WishListProduct} from "../wish-list/entities/wish-list-product.entity";
import { UserGuestService } from '../user/user-guest.service';
import { SubmitContactMessageDto } from './dto/submit-contact-message.dto';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatRoom)
    private readonly chatRoomRepository: Repository<ChatRoom>,
    @InjectRepository(ChatMessage)
    private readonly chatMessageRepository: Repository<ChatMessage>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(OrderProduct)
    private readonly orderProductRepository: Repository<OrderProduct>,
    @InjectRepository(QuotationRequestsProduct)
    private readonly quotationRequestsProductRepository: Repository<QuotationRequestsProduct>,
    @InjectRepository(WishListProduct)
    private readonly wishListProductRepository: Repository<WishListProduct>,
    @InjectRepository(Attribute)
    private readonly attributeRepository: Repository<Attribute>,
    @InjectRepository(QuotationRequestDocument)
    private readonly quotationRequestDocumentRepository: Repository<QuotationRequestDocument>,
    private readonly userGuestService: UserGuestService,
  ) {}

  async submitContactMessage(input: SubmitContactMessageDto): Promise<{ submitted: true }> {
    const vendor = await this.vendorRepository.findOne({ where: { id: input.vendorId } });
    if (!vendor) throw new BadRequestException('Vendor not found');
    const user = await this.userGuestService.findOrCreateContactUser({
      email: input.email, name: input.name, phone: input.phone,
    });
    await this.sendMessage({
      userId: user.id, vendorId: vendor.id, senderType: 'USER', chatType: ChatType.GENERAL,
      message: input.message,
      document: '', documents: [],
    });
    return { submitted: true };
  }

  async sendMessage(createChatDto: CreateChatDto): Promise<ChatMessage> {
    const {
      userId,
      vendorId,
      chatType,
      document,
      documents,
      orderProductId,
      quotationProductId,
      wishListProductId,
      // attributeId,
      senderType,
      message,
    } = createChatDto;

    // Validation: Product ID must be provided for PRODUCT chats
    if (chatType === ChatType.PRODUCT && !orderProductId) {
      throw new BadRequestException(
        'Product ID is required for PRODUCT chat type.',
      );
    }

    if (chatType === ChatType.QUOTATION && !quotationProductId) {
      throw new BadRequestException(
          'quotationProductId is required for QUOTATION chat type.',
      );
    }

    if (chatType === ChatType.WISH_LIST && !wishListProductId) {
      throw new BadRequestException(
          'wishListProductId is required for WISH_LIST chat type.',
      );
    }

    // Fetch the Product entity if productId is provided
    let orderProduct = null;
    if (orderProductId) {
      orderProduct = await this.orderProductRepository.findOne({
        where: { id: orderProductId },
      });
      if (!orderProduct) {
        throw new BadRequestException('The specified orderProductId does not exist.');
      }
    }

    let quotationRequestsProduct = null;
    if (quotationProductId) {
      quotationRequestsProduct = await this.quotationRequestsProductRepository.findOne({
        where: { id: quotationProductId },
      });
      if (!quotationRequestsProduct) {
        throw new BadRequestException('The specified quotationProductId does not exist.');
      }
    }

    let wishListProduct = null;
    if (wishListProductId) {
      wishListProduct = await this.wishListProductRepository.findOne({
        where: { id: wishListProductId },
      });
      if (!wishListProduct) {
        throw new BadRequestException('The specified wishListProductId does not exist.');
      }
    }

    // Fetch the Attribute entity if attributeId is provided
    // let attribute = null;
    // if (attributeId) {
    //   attribute = await this.attributeRepository.findOne({
    //     where: { id: attributeId },
    //   });
    //   if (!attribute) {
    //     throw new BadRequestException(
    //       'The specified attribute does not exist.',
    //     );
    //   }
    // }

    let user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('User not found');
    }

    let vendor = null;
    if (chatType !== ChatType.ADMIN) {
      if (!vendorId) {
        throw new BadRequestException('Vendor ID is required for non-ADMIN chat types.');
      }
      vendor = await this.vendorRepository.findOne({ where: { id: vendorId } });
      if (!vendor) {
        throw new BadRequestException('Vendor not found');
      }
    }

    // Find or create the chat room
    let chatRoom = await this.chatRoomRepository.findOne({
      where: {
        user: { id: userId },
        vendor: vendor ? { id: vendorId } : null,
        orderProduct: orderProductId ? { id: orderProductId } : null,
        quotationRequestsProduct: quotationProductId ? { id: quotationProductId } : null,
        wishListProduct: wishListProductId ? { id: wishListProductId } : null,
        chat_type: chatType,
      },
    });

    if (!chatRoom) {
      // const user = await this.userRepository.findOne({ where: { id: userId } });
      // const vendor = await this.vendorRepository.findOne({
      //   where: { id: vendorId },
      // });

      // if (!user || !vendor) {
      //   throw new BadRequestException('User or Vendor not found');
      // }

      chatRoom = this.chatRoomRepository.create({
        user,
        vendor,
        orderProduct,
        quotationRequestsProduct,
        wishListProduct,
        // product, // Corrected: Pass the Product entity instance
        // attribute, // Corrected: Pass the Attribute entity instance
        chat_type: chatType,
      });
      await this.chatRoomRepository.save(chatRoom);
    }

    // Save the message
    const chatMessage = this.chatMessageRepository.create({
      room: chatRoom,
      sender_type: senderType,
      message,
      document:document??"",
    });

    const savedChatMessage = await this.chatMessageRepository.save(chatMessage)

    if(documents){
      for (const document1 of documents) {
        let quotationRequestDocument = new QuotationRequestDocument();
        quotationRequestDocument.chatMessage=savedChatMessage;
        quotationRequestDocument.fileName =document1;
        await this.quotationRequestDocumentRepository.save(quotationRequestDocument);
      }
    }


    return await this.chatMessageRepository.save(chatMessage);
  }

  async getPaginatedMessages(filterParams: GetChatMessagesDto) {
    const { userId, vendorId, chatType,senderType, quotationProductId, orderProductId,wishListProductId, page, limit } =
      filterParams;

      await this.markMessagesAsRead({
        userId,
        vendorId,
        chatType,
        senderType,
        quotationProductId,
      });

    // Validation: Ensure productId is provided for PRODUCT chat type
    if (chatType === ChatType.PRODUCT && !orderProductId) {
      throw new BadRequestException(
        'orderProductId is required for PRODUCT chat type.',
      );
    }
    if (chatType === ChatType.QUOTATION && !quotationProductId) {
      throw new BadRequestException(
        'quotationProductId is required for PRODUCT chat type.',
      );
    }
    if (chatType === ChatType.WISH_LIST && !wishListProductId) {
      throw new BadRequestException(
        'wishListProductId is required for PRODUCT chat type.',
      );
    }

    // Find the chat room with the provided filters
    const chatRoom = await this.chatRoomRepository.findOne({
      where: {
        user: { id: userId },
        vendor: vendorId ? { id: vendorId } : null,
        chat_type: chatType,
        // product: productId ? { id: productId } : null,
        orderProduct: orderProductId ? { id: orderProductId } : null,
        quotationRequestsProduct: quotationProductId ? { id: quotationProductId } : null,
        wishListProduct: wishListProductId ? { id: wishListProductId } : null,
        // attribute: attributeId ? { id: attributeId } : null,
      },
    });

    // If no chat room exists, return an error
    if (!chatRoom) {
      throw new BadRequestException('Chat room not found');
    }

    // Query messages for the identified chat room
    const query = this.chatMessageRepository
      .createQueryBuilder('message')
      .leftJoinAndSelect('message.quotationRequestDocuments', 'quotationRequestDocuments')
      .where('message.roomId = :roomId', { roomId: chatRoom.id })
      .orderBy('message.created_datetime', 'DESC');

    // Use paginate utility to apply pagination
    return paginate(query, page, limit);
  }

  async getUserRooms(filterParams: {
    userId: number;
    chatType: string;
    page: number;
    limit: number;
    name?: string;
  }) {
    const { userId,chatType, page, limit, name } = filterParams;

    const query = this.chatRoomRepository
        .createQueryBuilder('room')
        .leftJoin('room.messages', 'messages') // Just join without selecting
        .addSelect('MAX(messages.created_datetime)', 'messageCreatedDatetime')
        .where('room.userId = :userId', {userId})
        .andWhere('room.chat_type = :chatType', {chatType})
        .leftJoin('room.vendor', 'vendor')
        .leftJoin('vendor.shop', 'shop')
        .addSelect([
          'vendor.id',   // Select only required fields from shop
          'shop.name', // Add other required fields
          'shop.image', // Add other required fields
        ])
        .addSelect(
            `COALESCE(SUM(CASE WHEN messages.is_read = 'N' and messages.sender_type='VENDOR' THEN 1 ELSE 0 END), 0)`,
            'unread_msg_count'
        )
        .groupBy('room.id')
        .orderBy('messageCreatedDatetime', 'DESC');
    query.distinct(true);

    if (name) {
      query.andWhere('LOWER(shop.name) LIKE :name', {
        name: `%${name.toLowerCase()}%`,
      });
    }

    return paginateDynamicField(query, page, limit, {unread_msg_count:"number"});
  }

  async getVendorRooms(filterParams: {
    vendorId: number;
    chatType: string;
    page: number;
    limit: number;
    name?: string;
  }) {
    const { vendorId,chatType, page, limit, name } = filterParams;

    const query = this.chatRoomRepository
        .createQueryBuilder('room')
        .leftJoin('room.messages', 'messages') // Just join without selecting
        .addSelect('MAX(messages.created_datetime)', 'messageCreatedDatetime')
        .where('room.vendorId = :vendorId', {vendorId})
        .andWhere('room.chat_type = :chatType', {chatType})
        .leftJoinAndSelect('room.user', 'user')
        .leftJoinAndSelect('room.orderProduct', 'orderProduct')
        .leftJoinAndSelect('orderProduct.product', 'product')
        .leftJoinAndSelect('orderProduct.productAttributeCombination', 'productAttributeCombination')
        .addSelect(
            `COALESCE(SUM(CASE WHEN messages.is_read = 'N'  and messages.sender_type='USER' THEN 1 ELSE 0 END), 0)`,
            'unread_msg_count'
        )
        .groupBy('room.id')
        .orderBy('messageCreatedDatetime', 'DESC');

        if (name) {
          query.andWhere('LOWER(user.name) LIKE :name', {
            name: `%${name.toLowerCase()}%`,
          });
        }

    return paginateDynamicField(query, page, limit, {unread_msg_count:"number"});
  }

  async getAdminRooms(filterParams: {
    page: number;
    limit: number;
    name?: string;
  }) {
    const { page, limit, name } = filterParams;

    const query = this.chatRoomRepository
      .createQueryBuilder('room')
      .leftJoin('room.messages', 'messages') // Just join without selecting
      .addSelect('MAX(messages.created_datetime)', 'messageCreatedDatetime')
      .where('room.chat_type = :chatType', { chatType: ChatType.ADMIN })
      .leftJoinAndSelect('room.user', 'user')
      .addSelect(
        `COALESCE(SUM(CASE WHEN messages.is_read = 'N' AND messages.sender_type != 'ADMIN' THEN 1 ELSE 0 END), 0)`,
        'unread_msg_count'
      )
      .groupBy('room.id')
      .orderBy('messageCreatedDatetime', 'DESC');

      if (name) {
        query.andWhere('LOWER(user.name) LIKE :name', {
          name: `%${name.toLowerCase()}%`,
        });
      }

    return paginateDynamicField(query, page, limit, { unread_msg_count: "number" });
  }

  async getUnreadMessageCount(filterParams: {
    userId?: number;
    vendorId?: number;
    chatType: ChatType;
    senderType: 'USER' | 'VENDOR' | 'ADMIN';
    quotationProductId?: number;
  }): Promise<number> {
    const { userId, vendorId, chatType, senderType, quotationProductId } = filterParams;
  
    const query = this.chatMessageRepository
      .createQueryBuilder('message')
      .leftJoin('message.room', 'room')
      .where('room.chat_type = :chatType', { chatType })
      .andWhere('message.sender_type = :senderType', { senderType })
      .andWhere('message.is_read = :isRead', { isRead: 'N' });
  
    if (userId) {
      query.andWhere('room.userId = :userId', { userId });
    }
  
    if (vendorId) {
      query.andWhere('room.vendorId = :vendorId', { vendorId });
    }

    if (quotationProductId) {
      query.andWhere('room.quotationRequestsProduct = :quotationProductId', { quotationProductId });
    }
  
    const count = await query.getCount();
    console.log('Unread count:', count);
    return count;
  }
  

  async markMessagesAsRead(filterParams: {
    userId: number;
    vendorId?: number;
    senderType: 'USER' | 'VENDOR' | 'ADMIN';
    chatType: ChatType;
    quotationProductId?: number;
  }): Promise<{
    affected: number;
    message: string;
  }> {
    const { userId, vendorId, senderType, chatType, quotationProductId } = filterParams;

    // Find the chat room
    const chatRoom = await this.chatRoomRepository.findOne({
      where: { user: { id: userId }, vendor: { id: vendorId }, chat_type: chatType as ChatType, quotationRequestsProduct: { id: quotationProductId } },
    });
    console.log(chatRoom);

    if (!chatRoom) {
      throw new BadRequestException('Chat room not found');
    }

    // Update the is_read status
    const result = await this.chatMessageRepository
      .createQueryBuilder()
      .update(ChatMessage)
      .set({ is_read: 'Y' })
      .where('roomId = :roomId', { roomId: chatRoom.id })
      .andWhere('is_read = :isRead', { isRead: 'N' })
      .andWhere('sender_type = :senderType', { senderType })
      .execute();

    // Return structured response
    const affected = result.affected || 0;

    return {
      affected,
      message:
        affected > 0
          ? `${affected} messages marked as read.`
          : 'No unread messages to mark as read.',
    };
  }
}
