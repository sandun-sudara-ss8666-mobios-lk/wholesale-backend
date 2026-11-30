import {Column, Entity, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {Auditable} from "../../common/base-entity";
import {BundlePackageVendor} from "../../bundle-package-vendor/entities/bundle-package-vendor.entity";
import { BundleProduct } from "src/bundle-product/entities/bundle-product.entity";
import { BOOLEAN_TYPE } from "src/utils/types";
import { BundleBanner } from "src/bundle-banner/entities/bundle-banner.entity";

@Entity('bundle_package') // Table name in the database
export class BundlePackage extends Auditable {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'int', default: 0 })
    product_count : number;

    @Column({ type: 'int', default: 0 })
    service_count : number;

    @Column({ type: 'varchar', length: 150 })
    bundle_package_name : string;

    @Column({ type: 'int', default: 0 })
    feature_product_count : number;

    @Column({ type: 'int', default: 0 })
    banner_count : number;

    // @Column({ type: 'boolean', default: false })
    // is_quotation_enabled : boolean;

    // @Column({ type: 'boolean', default: false })
    // is_store_enabled : boolean;

    @Column({ type: 'double' })
    price: number;

    @Column({ type: 'varchar', length: 50, nullable: true })
    package_color : string;

    @Column({ type: 'int', default: 0 })
    bundle_package_days : number;

    @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
    is_hidden: string;

    @OneToMany(() => BundlePackageVendor, (o) => o.bundlePackage)
    bundlePackageVendor: BundlePackageVendor[];

    @OneToMany(() => BundleProduct, (o) => o.bundle)
    bundleProducts: BundleProduct[];

}
