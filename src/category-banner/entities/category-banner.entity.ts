import { Category } from 'src/category/entities/category.entity';
import { Auditable } from 'src/common/base-entity';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { SubSubCategory } from 'src/sub-sub-category/entities/sub-sub-category.entity';
import { SubSubSubCategory } from 'src/sub-sub-sub-category/entities/sub-sub-sub-category.entity';
import { CATEGORY_BANNER_TYPE, CLICKACTION } from 'src/utils/types';
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';

@Entity('category_banners')
export class CategoryBanner extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  url: string;

  @Column()
  image: string;

  @Column({ type: 'enum', enum: CATEGORY_BANNER_TYPE })
  type: string;

  @Column({ type: 'enum', enum: CLICKACTION, default: CLICKACTION.NEW_TAB })
  click_action: CLICKACTION;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ManyToOne(() => Category, (category) => category.banners, { nullable: true })
  category: Category;

  @ManyToOne(() => SubCategory, (subCategory) => subCategory.banners, {
    nullable: true,
  })
  subCategory: SubCategory;

  @ManyToOne(() => SubSubCategory, (subSubCategory) => subSubCategory.banners, {
    nullable: true,
  })
  subSubCategory: SubSubCategory;

  @ManyToOne(
    () => SubSubSubCategory,
    (subSubSubCategory) => subSubSubCategory.banners,
    { nullable: true },
  )
  subSubSubCategory: SubSubSubCategory;
}
