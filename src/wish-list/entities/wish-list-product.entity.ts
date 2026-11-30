import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Product } from '../../product/entities/product.entity';
import { Auditable } from 'src/common/base-entity';
import { WishList } from './wish-list.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';

@Entity('wish_list_products')
export class WishListProduct extends Auditable {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => WishList, (wish_list) => wish_list.wish_list_product)
  @JoinColumn({ name: 'wish_list_id' })
  wish_list: WishList;

  @ManyToOne(() => Product)
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @ManyToOne(() => ProductAttributeCombination, (obj) => obj.wishlistProducts)
  productAttributeCombination : ProductAttributeCombination;

  @Column({ type: 'varchar', nullable: true })
  variation_id: string;

  // @Column({ type: 'int', default: 1 })
  // quantity: number;

  // @Column({ type: 'boolean', default: false })
  // is_deleted: boolean;
}
