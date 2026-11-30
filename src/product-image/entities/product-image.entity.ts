import {Column, Entity, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {Product} from "../../product/entities/product.entity";
import {Auditable} from "../../common/base-entity";

@Entity('product_image')
export class ProductImage extends Auditable {

    @PrimaryGeneratedColumn('increment')
    id: number;

    @Column({ length: 255 })
    name: string;

    @ManyToOne(() => Product, (product) => product.image)
    product: Product;
}
