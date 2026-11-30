import { Controller, Post, Body, HttpStatus, UseGuards, ValidationPipe } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { SubmitContactMessageDto } from './dto/submit-contact-message.dto';
import { ContactSubmissionGuard } from './contact-submission.guard';
import { CreateChatDto } from './dto/create-chat.dto';
import { handleApiResponse } from '../common/helpers/response.helper';
import { ChatService } from './chat-room.service';
import { GetChatMessagesDto } from "./dto/get-chat-messages.dto";
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { ChatType } from './entities/chat-room.entity';

@Controller('chats')
@UseGuards(UnifiedRolesGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('contact')
  @Public()
  @UseGuards(ContactSubmissionGuard)
  async submitContactMessage(
    @Body(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
    input: SubmitContactMessageDto,
  ) {
    try {
      const payload = await this.chatService.submitContactMessage(input);
      return handleApiResponse('Message submitted successfully', HttpStatus.CREATED, payload, null);
    } catch (error) {
      return handleApiResponse('Failed to submit message', HttpStatus.INTERNAL_SERVER_ERROR, null, error);
    }
  }

  @Post('send')
  @Roles('admin', 'vendor', 'user')
  async sendMessage(@Body() createChatDto: CreateChatDto) {
    try {
      const payload = await this.chatService.sendMessage(createChatDto);
      return handleApiResponse(
        'Message sent successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error sending message:', error);
      return handleApiResponse(
        'Failed to send message',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('read')
  @Roles('admin', 'vendor', 'user')
  async markMessagesAsRead(
    @Body()
    filterParams: {
      userId: number;
      vendorId: number;
      senderType: 'USER' | 'VENDOR' | 'ADMIN';
      chatType: ChatType;
    },
  ) {
    try {
      const result = await this.chatService.markMessagesAsRead(filterParams);

      return handleApiResponse(
        result.message,
        HttpStatus.OK,
        { affected: result.affected },
        null,
      );
    } catch (error) {
      console.error('Error marking messages as read:', error.message || error);
      return handleApiResponse(
        error.message || 'Failed to mark messages as read',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('messages')
  @Roles('admin', 'vendor', 'user')
  async getPaginatedMessages(
    @Body()
    filterParams: GetChatMessagesDto,
  ) {
    try {
      const payload = await this.chatService.getPaginatedMessages(filterParams);
      return handleApiResponse(
        'Messages retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error fetching messages:', error);
      return handleApiResponse(
        'Failed to fetch messages',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('user-rooms')
  @Roles('admin', 'vendor', 'user')
  async getUserRooms(
    @Body() filterParams: { userId: number; chatType: string; page: number; limit: number },
  ) {
    try {
      const payload = await this.chatService.getUserRooms(filterParams);
      return handleApiResponse(
        'User chat rooms retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error fetching user chat rooms:', error);
      return handleApiResponse(
        'Failed to fetch user chat rooms',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('vendor-rooms')
  @Roles('admin', 'vendor', 'user')
  async getVendorRooms(
    @Body() filterParams: { vendorId: number;chatType: string; page: number; limit: number },
  ) {
    try {
      const payload = await this.chatService.getVendorRooms(filterParams);
      return handleApiResponse(
        'Vendor chat rooms retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error fetching vendor chat rooms:', error);
      return handleApiResponse(
        'Failed to fetch vendor chat rooms',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('admin-rooms')
  @Roles('admin', 'vendor', 'user')
  async getAdminRooms(
    @Body() filterParams: { page: number; limit: number },
  ) {
    try {
      const payload = await this.chatService.getAdminRooms(filterParams);
      return handleApiResponse(
        'Admin chat rooms retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error fetching admin chat rooms:', error);
      return handleApiResponse(
        'Failed to fetch admin chat rooms',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('unread/count')
  @Roles('admin', 'vendor', 'user')
  async getUnreadMessageCount(
    @Body()
    filterParams: {
      userId: number;
      vendorId: number;
      senderType: 'USER' | 'VENDOR' | 'ADMIN';
      chatType: ChatType;
    },
  ) {
    try {
      const payload = await this.chatService.getUnreadMessageCount(filterParams);
      return handleApiResponse(
        'Unread message count retrieved successfully',
        HttpStatus.OK,
        { count: payload },
        null,
      );
    } catch (error) {
      console.error('Error fetching unread message count:', error);
      return handleApiResponse(
        'Failed to fetch unread message count',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
