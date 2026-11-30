import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne, Index, OneToMany,
} from 'typeorm';
import { ChatRoom } from './chat-room.entity';
import { Auditable } from '../../common/base-entity';
import {QuotationRequestDocument} from "./quotation-request-file.entity";

@Entity('chat_messages') // Table for chat messages
export class ChatMessage extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => ChatRoom, (room) => room.messages, { nullable: false })
  room: ChatRoom;

  @Column({ type: 'varchar', length: 255 })
  sender_type: 'USER' | 'VENDOR' | 'ADMIN'; // Indicates if the sender is a user or vendor

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 255 })
  document: string;

  @Index()
  @Column({ type: 'varchar', length: 1, default: 'N' }) // Use 'Y' or 'N'
  is_read: 'Y' | 'N';

  // @CreateDateColumn({ name: 'created_datetime', type: 'timestamp' })
  // created_at: Date;

  @OneToMany(() => QuotationRequestDocument, (o) => o.chatMessage)
  quotationRequestDocuments: QuotationRequestDocument[];
}
