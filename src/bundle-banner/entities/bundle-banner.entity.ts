import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { Auditable } from 'src/common/base-entity';
import { Product } from 'src/product/entities/product.entity';
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { BOOLEAN_TYPE } from 'src/utils/types';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

@Entity('bundle_banners')
export class BundleBanner extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => ShopBanner, (obj) => obj.bundleBanner)
  banner: ShopBanner;

  @ManyToOne(() => BundlePackage, (obj) => obj.bundleProducts)
  bundle: BundlePackage;

  @ManyToOne(() => Vendor, (obj) => obj.bundleProducts)
  vendor: Vendor;

  @ManyToOne( () => BundlePackageVendor, (obj) => obj.bundleProducts)
  bundle_package_vendor: BundlePackageVendor;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_expired: string;
}
