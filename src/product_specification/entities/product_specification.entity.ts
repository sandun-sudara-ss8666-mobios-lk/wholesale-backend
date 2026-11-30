import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
  } from 'typeorm';
  import { Product } from '../../product/entities/product.entity';
  
  @Entity('product_specifications')
  export class ProductSpecification {
    @PrimaryGeneratedColumn()
    id: number;
  
    @Column({ type: 'varchar', length: 255 })
    name: string;
  
    @Column({ type: 'text' })
    value: string;
  
    @ManyToOne(() => Product, (product) => product.specifications, { onDelete: 'CASCADE' })
    product: Product;
  }
  
