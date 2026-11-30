import { Auditable } from 'src/common/base-entity';
import {Column, Entity, OneToMany, PrimaryGeneratedColumn} from 'typeorm';
import {Orders} from "../../orders/entities/order.entity";

@Entity('billing_address')
export class BillingAddress extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  contact_name: string;

  @Column({ type: 'varchar', length: 255 })
  contact_phone: string;

  @Column({ type: 'varchar', length: 255 })
  address_type: string;

  @Column({ type: 'varchar', length: 255 })
  country: string;

  @Column({ type: 'varchar', length: 255 })
  city: string;

  @Column({ type: 'varchar' })
  zip_code: string;

  @Column({ type: 'varchar', length: 255 })
  address: string;

  @OneToMany(() => Orders, (o) => o.billingAddress)
  orders: Orders[];

}
