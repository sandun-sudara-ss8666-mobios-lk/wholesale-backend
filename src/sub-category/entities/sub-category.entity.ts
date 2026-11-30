import { Auditable } from '../../common/base-entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Category } from '../../category/entities/category.entity';
import { SubSubCategory } from '../../sub-sub-category/entities/sub-sub-category.entity';
import { Product } from '../../product/entities/product.entity';
import { Exclude } from 'class-transformer';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';
@Entity('sub_category')
export class SubCategory extends Auditable {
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

  @ManyToOne(() => Category, (obj) => obj.subCategories)
  category: Category;

  @OneToMany(
    () => SubSubCategory,
    (subSubCategory) => subSubCategory.subCategory,
  )
  subSubCategories: SubSubCategory[];

  @OneToMany(() => Product, (product) => product.sub_category)
  products: Product[];

  @OneToMany(() => CategoryBanner, (category_banner) => category_banner.subCategory)
  banners: CategoryBanner[];
}
