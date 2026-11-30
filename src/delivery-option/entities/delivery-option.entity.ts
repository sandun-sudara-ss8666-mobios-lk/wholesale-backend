import { Auditable } from "src/common/base-entity";
import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('delivery_options')
export class DeliveryOption extends Auditable {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', length: 255 })
    option: string;
}
