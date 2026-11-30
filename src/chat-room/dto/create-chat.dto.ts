import {
  IsNumber,
  IsString,
  IsNotEmpty,
  IsIn,
  IsOptional,
  IsUUID,
  IsEnum,
} from 'class-validator';
import { ChatType } from '../entities/chat-room.entity';

export class CreateChatDto {
  @IsNumber()
  @IsNotEmpty()
  userId: number;

  @IsOptional()
  @IsNumber()
  vendorId: number;

  @IsString()
  @IsNotEmpty()
  @IsIn(['USER', 'VENDOR', 'ADMIN'], {
    message: 'senderType must be either USER, VENDOR, or ADMIN',
  })
  senderType: 'USER' | 'VENDOR' | 'ADMIN';

  @IsString()
  @IsOptional()
  message: string;

  @IsString()
  @IsOptional()
  document: string;

  @IsOptional()
  documents: string[];

  @IsEnum(ChatType, { message: 'chatType must be either GENERAL or PRODUCT' })
  chatType: ChatType;

  // @IsOptional()
  // @IsString()
  // productId?: string; // Optional for GENERAL chats

  @IsOptional()
  @IsNumber()
  orderProductId?: number; // Optional for all chats

  @IsOptional()
  @IsNumber()
  quotationProductId?: number; // Optional for all chats

  @IsOptional()
  wishListProductId?: string; // Optional for all chats
}
