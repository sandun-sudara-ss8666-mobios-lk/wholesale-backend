import {Column, Entity, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {Auditable} from "../../common/base-entity";
import {ProductAttributeValue} from "../../product-attribute-value/entities/product-attribute-value.entity";
import {AttributeValue} from "../../attribute-value/entities/attribute-value.entity";

@Entity('attribute')
export class Attribute extends Auditable{

    @PrimaryGeneratedColumn('increment')
    id: number;

    @Column()
    name: string;

    @Column({ type: 'boolean', default: false })
    is_deleted: boolean;

    @OneToMany(() => AttributeValue, (attributeValue) => attributeValue.attribute)
    attributeValues: AttributeValue[];
}
