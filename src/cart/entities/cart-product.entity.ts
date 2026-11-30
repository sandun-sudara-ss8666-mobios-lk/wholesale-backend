import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Cart } from './cart.entity';
import { Product } from '../../product/entities/product.entity';
import { Auditable } from 'src/common/base-entity';
import {ProductAttributeCombination} from "../../product-attribute-combination/entities/product-attribute-combination.entity";

@Entity('cart_product')
export class CartProduct extends Auditable {
  @PrimaryGeneratedColumn('uuid')
  cart_product_id: string;

  @ManyToOne(() => Cart, (cart) => cart.cart_product)
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;

  @ManyToOne(() => Product,(obj)=>obj.cartProducts)
  product: Product;

  @ManyToOne(() => ProductAttributeCombination, (obj) => obj.cartProducts)
  productAttributeCombination : ProductAttributeCombination;

  @Column({ type: 'int', default: 1 })
  quantity: number;

  // @Column({ type: 'boolean', default: false })
  // is_deleted: boolean;
}
