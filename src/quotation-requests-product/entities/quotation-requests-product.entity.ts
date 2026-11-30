import {Column, Entity, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {ShippingAddress} from "../../shipping-address/entities/shipping-address.entity";
import {Orders} from "../../orders/entities/order.entity";
import {Product} from "../../product/entities/product.entity";
import {ProductAttributeCombination} from "../../product-attribute-combination/entities/product-attribute-combination.entity";
import { QuotationRequest } from "src/quotation-requests/entities/quotation-request.entity";
import { BOOLEAN_TYPE, PAYMENT_METHOD, QUOTATION_PRODUCT_STATUS, SHIPPING_METHOD } from "src/utils/types";

@Entity('quotation_requests_product')
export class QuotationRequestsProduct {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    qty: number;

    @Column()
    request_qty: number;

    @Column({ type: 'double' })
    purchase_price: number;

    @Column({ type: 'varchar', length: 2 })
    is_approved_user: string;

    @Column({ type: 'varchar', length: 2 })
    is_approved_vendor: string;

    @Column({ type: 'timestamp', nullable: true })
    vendor_approval_date: string;

    @Column({ type: 'enum', enum: QUOTATION_PRODUCT_STATUS, default: QUOTATION_PRODUCT_STATUS.PENDING })
    status: QUOTATION_PRODUCT_STATUS;

    @Column({ type: 'enum', enum: BOOLEAN_TYPE, nullable: true })
    is_tax_included: string;

    @Column({ type: 'timestamp', nullable: true })
    quotation_validity_period: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    payment_method: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    shipping_method: string;

    @ManyToOne(() => QuotationRequest, (obj) => obj.quotationRequestsProducts)
    quotationRequest: QuotationRequest;

    @ManyToOne(() => Product, (obj) => obj.quotationRequestsProducts)
    product: Product;

    @ManyToOne(() => ProductAttributeCombination, (obj) => obj.quotationRequestsProducts)
    productAttributeCombination : ProductAttributeCombination;

}
