import {Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn} from "typeorm";
import {Auditable} from "../../common/base-entity";
import {Orders} from "../../orders/entities/order.entity";
import {Product} from "../../product/entities/product.entity";
import {BundlePackage} from "../../bundle-package/entities/bundle-package.entity";
import {Vendor} from "../../vendor/entities/vendor.entity";
import { BundleProduct } from "src/bundle-product/entities/bundle-product.entity";
import * as moment from 'moment';

@Entity('bundle_package_vendor') // Table name in the database
export class BundlePackageVendor extends Auditable {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Vendor, (obj) => obj.bundlePackageVendor)
    vendor: Vendor;

    @ManyToOne(() => BundlePackage, (obj) => obj.bundlePackageVendor)
    bundlePackage: BundlePackage;

    @OneToMany(() => BundleProduct, (o) => o.bundle)
    bundleProducts: BundleProduct[];

    @Column({ name: 'expire_date', type: 'timestamp', nullable: true })
    expire_date: Date;

    get isExpired(): boolean {
        return this.expire_date
          ? moment(this.expire_date).isBefore(moment().startOf('day'))
          : false;
    }

}
