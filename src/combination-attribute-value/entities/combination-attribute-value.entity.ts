import {ProductAttributeValue} from "../../product-attribute-value/entities/product-attribute-value.entity";
import {ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {ProductAttributeCombination} from "../../product-attribute-combination/entities/product-attribute-combination.entity";

export class CombinationAttributeValue {

    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => ProductAttributeCombination, (combination) => combination.attributeValues)
    combination: ProductAttributeCombination;

    @ManyToOne(() => ProductAttributeValue, (attributeValue) => attributeValue)
    attributeValue: ProductAttributeValue;
}
