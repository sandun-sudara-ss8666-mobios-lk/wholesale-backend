import { Auditable } from '../../common/base-entity';
import {
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SubSubCategory } from '../../sub-sub-category/entities/sub-sub-category.entity';
import { Exclude } from 'class-transformer';
import {Product} from "../../product/entities/product.entity";
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';

@Entity('sub_sub_sub_category')
export class SubSubSubCategory extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  name: string;

  @Column({ length: 100 })
  slug: string;

  @Column({ length: 250, nullable: true })
  icon: string;

  @Exclude()
  @Column({ default: false })
  is_deleted: boolean;

  @Column({ nullable: true })
  priority: number;

  @Column({ default: true })
  homeStatus: boolean;

  @ManyToOne(() => SubSubCategory, (subSubCategory) => subSubCategory.subSubSubCategories)
  subSubCategory: SubSubCategory;

  @OneToMany(() => Product, (product) => product.sub_sub_sub_category)
  products: Product[];

  @OneToMany(() => CategoryBanner, (category_banner) => category_banner.subSubSubCategory)
  banners: CategoryBanner[];
}
