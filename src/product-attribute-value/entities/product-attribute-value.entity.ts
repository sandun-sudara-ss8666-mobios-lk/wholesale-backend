import {Column, Entity, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {Product} from "../../product/entities/product.entity";
import {Attribute} from "../../attribute/entities/attribute.entity";

@Entity('product_attribute_value')
export class ProductAttributeValue {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    value: string;

    @ManyToOne(() => Product, (product) => product.attributeValue)
    product: Product;

    @ManyToOne(() => Attribute, (attribute) => attribute.attributeValues)
    attribute: Attribute;
}
