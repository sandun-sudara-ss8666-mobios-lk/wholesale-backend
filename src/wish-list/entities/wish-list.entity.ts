import { CartProduct } from 'src/cart/entities/cart-product.entity';
import {
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { WishListProduct } from './wish-list-product.entity';
import { User } from 'src/user/entities/user.entity';
import { Auditable } from 'src/common/base-entity';

@Entity('wish_lists')
export class WishList extends Auditable {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => User, (user) => user.wish_list)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'status', nullable: false, default: 'PENDING' })
  status: string;

  @OneToMany(
    () => WishListProduct,
    (wish_list_product) => wish_list_product.wish_list,
  )
  wish_list_product: WishListProduct[];

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;
}
