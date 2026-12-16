import { Shop } from '../../shop/entities/shop.entity';
/* eslint-disable prettier/prettier */
import {Column, Entity, Index, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {Auditable} from "../../common/base-entity";
import {ShippingAddress} from "../../shipping-address/entities/shipping-address.entity";
import {BillingAddress} from "../../billing-address/entities/billing-address.entity";
import {User} from "../../user/entities/user.entity";
import {OrderProduct} from "../../order-product/entities/order-product.entity";
import {ACCOUNT_STATUS, CHECKOUT_TYPE, ORDER_STATUS, PAYMENT_STATUS, SHIPPING_METHOD} from "../../utils/types";

@Entity('orders')
export class Orders extends Auditable{

    @PrimaryGeneratedColumn()
    id: number;

    @Index()
    @Column({ type: 'enum', enum: ORDER_STATUS, default: ORDER_STATUS.PENDING })
    status: string;

    @Index()
    @Column({ type: 'enum', enum: SHIPPING_METHOD, default: SHIPPING_METHOD.DELIVERY })
    shipping_method: string;

    @Index()
    @Column({ type: 'enum', enum: PAYMENT_STATUS, default: PAYMENT_STATUS.PENDING })
    payment_status: string;

    @Column({ type: 'varchar', length: 100, unique: true, nullable: true })
    tracking_id: string;

    @Column({ type: 'varchar', length: 50, unique: true })
    order_id: string;

    @Column({type: 'varchar', length: 3})
    currency: string;

    @Column({ type: 'double', precision: 15, scale: 2 })
    total: number;

    @ManyToOne(() => Shop, { nullable: true })
    shop: Shop;

    @Column({ type: 'varchar', length: 50, nullable: true })
    offer_code: string | null;

    @Column({ type: 'double', precision: 15, scale: 2, default: 0 })
    offer_discount_amount: number;

    @Column({ type: 'varchar', length: 50, nullable: true, unique: true })
    waybill_number: string;

    @Column({ type: 'json' })
    status_history: {status: string; at: string; note?: string}[];

    // ── Guest Checkout Columns ─────────────────────────────────────────────
    @Column({ type: 'enum', enum: CHECKOUT_TYPE, default: CHECKOUT_TYPE.USER })
    checkout_type: string;

    /** Token returned to guest to access their order confirmation without login */
    @Column({ type: 'varchar', length: 255, nullable: true })
    confirmation_token: string | null;

    @ManyToOne(() => ShippingAddress, (obj) => obj.orders)
    shippingAddress: ShippingAddress;

    @ManyToOne(() => BillingAddress, (obj) => obj.orders)
    billingAddress: BillingAddress;

    @ManyToOne(() => User, (obj) => obj.orders)
    user: User;

    @OneToMany(() => OrderProduct, (o) => o.orders)
    orderProducts: OrderProduct[];
}
