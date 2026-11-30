import {Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, OneToMany} from 'typeorm';
import {Auditable} from "../../common/base-entity";
import {Product} from "../../product/entities/product.entity";
import { Exclude } from 'class-transformer';

@Entity('brands')
export class Brand extends Auditable{
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ length: 50, nullable: true })
  name: string;

  @Column({ length: 200, default: 'def.png' })
  image: string;

  @Column({ length: 10, default: 'public' })
  imageStorageType: string;

  @Column({ length: 255, nullable: true })
  imageAltText: string;

  @Column({ type: 'tinyint', default: 1 })
  status: number;

  @Column({ type: 'int', default: 0 })
  total_products: number;

  @Column({ type: 'int', default: 0 })
  total_orders: number;

  @Exclude()
  @Column({ default: false })
  is_deleted: boolean;

  @OneToMany(() => Product, (product) => product.brand)
  products: Product[];

}
