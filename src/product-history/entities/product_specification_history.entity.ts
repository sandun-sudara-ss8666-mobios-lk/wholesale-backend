import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
  } from 'typeorm';
  import { Product } from '../../product/entities/product.entity';
import { ProductHistory } from './product-history.entity';
  
  @Entity('product_specifications_history')
  export class ProductSpecificationHistory {
    @PrimaryGeneratedColumn()
    id: number;
  
    @Column({ type: 'varchar', length: 255 })
    name: string;
  
    @Column({ type: 'text' })
    value: string;
  
    @ManyToOne(() => ProductHistory, (product) => product.specifications, { onDelete: 'CASCADE' })
    product: ProductHistory;
  }
  
