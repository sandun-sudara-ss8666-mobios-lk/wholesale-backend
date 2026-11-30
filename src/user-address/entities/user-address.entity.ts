import {Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn} from "typeorm";
import {Orders} from "../../orders/entities/order.entity";
import {User} from "../../user/entities/user.entity";
import {ADDRESS_TYPE, PAYMENT_STATUS} from "../../utils/types";

@Entity('user_address')
export class UserAddress {

    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', length: 255 })
    contact_name: string;

    @Column({ type: 'varchar', length: 255 })
    email: string;

    @Column({ type: 'varchar', length: 2 })
    is_default: string;

    @Column({ type: 'varchar', length: 20 })
    group_id: string;

    @Column({ type: 'varchar', length: 255 })
    contact_phone: string;

    @Column({ type: 'varchar', length: 255 })
    address_type: string;

    @Column({ type: 'varchar', length: 255 })
    country: string;

    @Column({ type: 'varchar', length: 255 })
    city: string;

    @Index()
    @Column({ type: 'enum', enum: ADDRESS_TYPE, default: ADDRESS_TYPE.SHIPPING })
    type: string;

    @Column({ type: 'varchar' })
    zip_code: string;

    @Column({ type: 'varchar', length: 255 })
    address: string;

    @ManyToOne(() => User, (user) => user.address)
    user: User;
}
