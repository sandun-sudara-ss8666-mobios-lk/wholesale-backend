import {Column, Entity, Index, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {ShippingAddress} from "../../shipping-address/entities/shipping-address.entity";
import {Orders} from "../../orders/entities/order.entity";
import {Product} from "../../product/entities/product.entity";
import {ProductAttributeCombination} from "../../product-attribute-combination/entities/product-attribute-combination.entity";
import {ORDER_STATUS} from "../../utils/types";
import { RefundRequest } from "src/refund_request/entities/refund_request.entity";
import { ProductHistory } from "src/product-history/entities/product-history.entity";
import { ProductAttributeCombinationHistory } from "src/product-history/entities/product-attribute-combination-history.entity";

@Entity('orders_product')
export class OrderProduct {


    @Column('decimal', {precision: 15, scale: 2})
    wholesale_unit_charge: number;

    @Column({default: 0})
    hold_stock: number;

    @PrimaryGeneratedColumn()
    id: number;

    @Index()
    @Column({ type: 'enum', enum: ORDER_STATUS, default: ORDER_STATUS.PENDING })
    status: string;

    @ManyToOne(() => Orders, (obj) => obj.orderProducts)
    orders: Orders;

    @ManyToOne(() => ProductHistory, (obj) => obj.orderProducts)
    product: ProductHistory;

    @ManyToOne(() => ProductAttributeCombinationHistory, (obj) => obj.orderProducts)
    productAttributeCombination : ProductAttributeCombinationHistory;

    @Column()
    qty: number;

    @Column({ type: 'double' })
    purchase_price: number;

    @Column({ type: 'double', default: 0 })
    processing_fee: number;

    @Column({ type: 'double', default: 0 })
    order_discount_amount: number;

    @Column({ type: 'double' })
    shipping_cost: number;

    @Column({ type: 'double' })
    discount_amount: number;

    @Column({ type: 'double' })
    tax_amount: number;

    @Column({ type: 'boolean', default: false })
    is_shipping_multiply_qty: boolean;

    @OneToMany(() => RefundRequest, (refundRequest) => refundRequest.order_product)
    refund_requests: RefundRequest[];
}
