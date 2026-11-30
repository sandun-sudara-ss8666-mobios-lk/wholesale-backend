import { Auditable } from '../../common/base-entity';
import {
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SubCategory } from '../../sub-category/entities/sub-category.entity';
import { Product } from '../../product/entities/product.entity';
import { Exclude } from 'class-transformer';
import { SubSubSubCategory } from 'src/sub-sub-sub-category/entities/sub-sub-sub-category.entity';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';

@Entity('sub_sub_category')
export class SubSubCategory extends Auditable {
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

  @ManyToOne(() => SubCategory, (subCategory) => subCategory.subSubCategories)
  subCategory: SubCategory;

  @OneToMany(
    () => SubSubSubCategory,
    (subSubSubCategory) => subSubSubCategory.subSubCategory,
  )
  subSubSubCategories: SubSubSubCategory[];

  @OneToMany(() => Product, (product) => product.sub_sub_category)
  products: Product[];

  @OneToMany(() => CategoryBanner, (category_banner) => category_banner.subSubCategory)
  banners: CategoryBanner[];
}
