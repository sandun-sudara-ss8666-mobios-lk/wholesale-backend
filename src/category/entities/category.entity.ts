import {Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, OneToMany} from 'typeorm';
import { Exclude } from 'class-transformer';
import {Product} from "../../product/entities/product.entity";
import {Auditable} from "../../common/base-entity";
import {SubCategory} from "../../sub-category/entities/sub-category.entity";
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';

@Entity('categories')
export class Category extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  name: string;

  @Column({ length: 100 })
  slug: string;

  @Column({ length: 250, nullable: true })
  icon: string;

  @Column({ nullable: true })
  priority: number;

  @Column({ default: true })
  homeStatus: boolean;

  @Exclude()
  @Column({ default: false })
  is_deleted: boolean;

  @OneToMany(() => SubCategory, (obj) => obj.category)
  subCategories: SubCategory[];

  @OneToMany(() => Product, (product) => product.category)
  products: Product[];

  @OneToMany(() => CategoryBanner, (category_banner) => category_banner.category)
  banners: CategoryBanner[];

}
