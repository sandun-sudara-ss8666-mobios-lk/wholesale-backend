import {Column, Entity, Index, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {Product} from "../../product/entities/product.entity";
import {AttributeValue} from "../../attribute-value/entities/attribute-value.entity";
import {Orders} from "../../orders/entities/order.entity";
import {OrderProduct} from "../../order-product/entities/order-product.entity";
import {CartProduct} from "../../cart/entities/cart-product.entity";
import { WishListProduct } from "src/wish-list/entities/wish-list-product.entity";
import { QuotationItem } from "src/quotation-cart/entities/quotation-item.entity";
import {QuotationRequestsProduct} from "../../quotation-requests-product/entities/quotation-requests-product.entity";
import { ProductHistory } from "./product-history.entity";

@Entity('product_attribute_combination_history')
export class ProductAttributeCombinationHistory {

    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => ProductHistory, (product) => product.combination)
    product: ProductHistory;

    @ManyToMany(() => AttributeValue)
    @JoinTable()
    attributeValues: AttributeValue[];

    @Index()
    @Column()
    variation: string;

    @Column()
    image: string;

    @Column({ type: 'double' })
    price: number;

    @Column()
    stock: number;

    @Column({ type: 'varchar', length: 150 })
    sku: string;

    @Column({ type: 'varchar', length: '2' })
    is_deleted: string;

    @Column({ nullable: true })
    original_variation_id: number;

    @OneToMany(() => OrderProduct, (o) => o.productAttributeCombination)
    orderProducts: OrderProduct[];

    @OneToMany(() => CartProduct, (o) => o.productAttributeCombination)
    cartProducts: CartProduct[];

    @OneToMany(() => WishListProduct, (o) => o.productAttributeCombination)
    wishlistProducts: WishListProduct[];

    @OneToMany(() => QuotationItem, (o) => o.productAttributeCombination)
    quotationItems: QuotationItem[];

    @OneToMany(() => QuotationRequestsProduct, (o) => o.productAttributeCombination)
    quotationRequestsProducts: QuotationRequestsProduct[];
}
