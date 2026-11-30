import {Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {ProductType} from "../../product-type/entities/product-type.entity";
import {Auditable} from "../../common/base-entity";
import {ShippingAddress} from "../../shipping-address/entities/shipping-address.entity";
import {BillingAddress} from "../../billing-address/entities/billing-address.entity";
import {User} from "../../user/entities/user.entity";
import {OrderProduct} from "../../order-product/entities/order-product.entity";
import { QuotationRequestsProduct } from "src/quotation-requests-product/entities/quotation-requests-product.entity";

@Entity('quotation_requests')
export class QuotationRequest extends Auditable{

    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', length: 50 })
    status: string;

    @Column({ type: 'varchar', length: 50 })
    payment_status: string;

    @Column({ type: 'varchar', length: 2 })
    is_approved: string;

    @Column({ type: 'varchar', length: 100 })
    order_id: string;

    @Column({ type: 'double', precision: 8, scale: 2 })
    total: number;

    @Column({ type: 'timestamp', nullable: true })
    end_date: Date;

    @ManyToOne(() => User, (obj) => obj.quotationRequests)
    user: User;

    @OneToMany(() => QuotationRequestsProduct, (o) => o.quotationRequest)
    quotationRequestsProducts: QuotationRequestsProduct[];

}
