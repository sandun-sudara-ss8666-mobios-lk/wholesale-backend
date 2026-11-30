import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { ChatType } from '../entities/chat-room.entity';

export class GetChatMessagesDto {
  @IsNumber()
  @IsNotEmpty()
  userId: number;

  @IsOptional()
  @IsNumber()
  vendorId: number;

  @IsEnum(ChatType, { message: 'chatType must be either GENERAL or PRODUCT' })
  chatType: ChatType;

  @IsOptional()
  @IsNumber()
  orderProductId?: number; // Optional for GENERAL chats

  @IsOptional()
  @IsNumber()
  quotationProductId?: number; // Optional for GENERAL chats

  @IsOptional()
  wishListProductId?: string; // Optional for GENERAL chats

  @IsString()
  @IsNotEmpty()
  @IsIn(['USER', 'VENDOR', 'ADMIN'], {
    message: 'senderType must be either USER, VENDOR, or ADMIN',
  })
  senderType: 'USER' | 'VENDOR' | 'ADMIN';

  @IsNumber()
  @IsOptional()
  page: number;

  @IsNumber()
  @IsOptional()
  limit: number;
}
