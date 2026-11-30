import {Column, Entity, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {Vendor} from "../../vendor/entities/vendor.entity";
import {Auditable} from "../../common/base-entity";
import {User} from "../../user/entities/user.entity";

@Entity('transaction') // Table name in the database
export class Transaction extends Auditable {

    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'double', default: 0 })
    amount : number;

    // @ManyToOne(() => Vendor, (obj) => obj.transactions)
    // vendor: Vendor;
    //
    // @ManyToOne(() => User, (obj) => obj.transactions)
    // user: User;

}
