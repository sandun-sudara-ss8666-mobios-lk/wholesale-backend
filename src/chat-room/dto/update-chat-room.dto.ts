import { PartialType } from '@nestjs/mapped-types';
import { CreateChatDto } from './create-chat.dto';

export class UpdateChatRoomDto extends PartialType(CreateChatDto) {}
