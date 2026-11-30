import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { QuotationCart } from './quotation-cart.entity';
import { Product } from '../../product/entities/product.entity';
import { Auditable } from 'src/common/base-entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';

@Entity('quotation_item')
export class QuotationItem extends Auditable {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => QuotationCart, (quotation) => quotation.items)
  quotation: QuotationCart;

  @ManyToOne(() => Product, (product) => product.quotationItems)
  product: Product;

  @Column({ type: 'int', default: 1 })
  quantity: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @ManyToOne(() => ProductAttributeCombination, (obj) => obj.quotationItems)
  productAttributeCombination: ProductAttributeCombination;
}
