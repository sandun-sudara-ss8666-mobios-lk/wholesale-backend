import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  Index,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { ChatMessage } from './chat-messages.entity';
import { Product } from '../../product/entities/product.entity';
import { Attribute } from '../../attribute/entities/attribute.entity';
import { Auditable } from '../../common/base-entity';
import {CartProduct} from "../../cart/entities/cart-product.entity";
import {OrderProduct} from "../../order-product/entities/order-product.entity";
import {QuotationRequestsProduct} from "../../quotation-requests-product/entities/quotation-requests-product.entity";
import {WishListProduct} from "../../wish-list/entities/wish-list-product.entity";

export enum ChatType {
  GENERAL = 'GENERAL',
  PRODUCT = 'PRODUCT',
  QUOTATION = 'QUOTATION',
  WISH_LIST = 'WISH_LIST',
  ADMIN = 'ADMIN',
}

@Entity('chat_rooms') // Table for chat rooms
export class ChatRoom extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'enum', enum: ChatType, default: ChatType.GENERAL })
  chat_type: ChatType; // To define the type of chat (e.g., 'GENERAL', 'PRODUCT', etc.)

  @ManyToOne(() => User, (user) => user.id, { nullable: false })
  @Index()
  user: User;

  @ManyToOne(() => Vendor, (vendor) => vendor.id, { nullable: true })
  @Index()
  vendor: Vendor;

  @OneToMany(() => ChatMessage, (message) => message.room)
  messages: ChatMessage[];

  // Add Product and Attribute Relationships

  // @ManyToOne(() => Product, { nullable: true })
  // product: Product;

  @ManyToOne(() => OrderProduct, { nullable: true })
  orderProduct: OrderProduct;

  @ManyToOne(() => QuotationRequestsProduct, { nullable: true })
  quotationRequestsProduct: QuotationRequestsProduct;

  @ManyToOne(() => WishListProduct, { nullable: true })
  wishListProduct: WishListProduct;

  //
  // @ManyToOne(() => Attribute, { nullable: true })
  // attribute: Attribute;

  // @CreateDateColumn()
  // created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
