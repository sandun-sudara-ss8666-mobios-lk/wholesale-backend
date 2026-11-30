import {Auditable} from "../../common/base-entity";
import {Column, Entity, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {Product} from "../../product/entities/product.entity";

@Entity('product_type')
export class ProductType extends Auditable {

    @PrimaryGeneratedColumn('increment')
    id: number;

    @Column({ length: 50, nullable: true })
    name: string;

    @OneToMany(() => Product, (product) => product.shop)
    products: Product[];


}
