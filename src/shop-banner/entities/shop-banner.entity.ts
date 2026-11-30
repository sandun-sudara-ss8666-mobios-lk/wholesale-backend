import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, OneToMany } from 'typeorm';
import { Shop } from '../../shop/entities/shop.entity';
import { BANNER_TYPE, CLICKACTION, IS_APPROVED_METHOD } from 'src/utils/types';
import { Exclude } from 'class-transformer';
import { Auditable } from 'src/common/base-entity';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';

@Entity('shop_banner')
export class ShopBanner extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255, nullable: false })
  banner_image: string;

  @Column({ type: 'enum', enum: CLICKACTION, default: CLICKACTION.NEW_TAB })
  click_action: CLICKACTION;

  @Column({ type: 'enum', enum: BANNER_TYPE, default: BANNER_TYPE.VENDOR })
  type: string;

  @Column({ type: 'boolean', default: false })
  is_active: boolean;

  @Column({ type: 'enum', enum: IS_APPROVED_METHOD })
  is_approved: string;

  @Column({ length: 500, nullable: true })
  url: string;

  @ManyToOne(() => Shop, (shop) => shop.banners, { nullable: true })
  shop: Shop | null;

  @OneToMany(() => BundleBanner, (o) => o.banner)
  bundleBanner: BundleBanner[];
}