import {Column, Entity, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {Product} from "../../product/entities/product.entity";
import {Auditable} from "../../common/base-entity";
import { ProductHistory } from "./product-history.entity";

@Entity('product_image_history')
export class ProductImageHistory extends Auditable {

    @PrimaryGeneratedColumn('increment')
    id: number;

    @Column({ length: 255 })
    name: string;

    @ManyToOne(() => ProductHistory, (product) => product.image)
    product: ProductHistory;
}
