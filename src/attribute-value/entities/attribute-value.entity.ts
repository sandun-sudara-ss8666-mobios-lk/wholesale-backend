import {Column, Entity, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {Product} from "../../product/entities/product.entity";
import {Attribute} from "../../attribute/entities/attribute.entity";


@Entity('attribute_value')
export class AttributeValue {

    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Product, (product) => product.attributeValue)
    product: Product;

    @ManyToOne(() => Attribute, (attribute) => attribute.attributeValues)
    attribute: Attribute;

    @Column()
    value: string;
}
