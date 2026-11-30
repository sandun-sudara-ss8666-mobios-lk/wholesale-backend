import {Column, Entity, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {Product} from "../../product/entities/product.entity";
import {Attribute} from "../../attribute/entities/attribute.entity";
import { ProductHistory } from "./product-history.entity";


@Entity('attribute_value_history')
export class AttributeValueHistory {

    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => ProductHistory, (product) => product.attributeValue)
    product: ProductHistory;

    @ManyToOne(() => Attribute, (attribute) => attribute.attributeValues)
    attribute: Attribute;

    @Column()
    value: string;
}
