import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Auditable } from 'src/common/base-entity';
import { User } from 'src/user/entities/user.entity';
import { CartProduct } from './cart-product.entity';

@Entity('cart')
export class Cart extends Auditable {
  @PrimaryGeneratedColumn('uuid')
  cart_id: string;

  @OneToOne(() => User, (user) => user.cart)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'status', nullable: false, default: 'PENDING' })
  status: string;

  @OneToMany(() => CartProduct, (cart_product) => cart_product.cart)
  cart_product: CartProduct[];

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;
}
