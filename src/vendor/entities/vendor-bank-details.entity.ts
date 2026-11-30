import { Exclude } from 'class-transformer';
import { Auditable } from 'src/common/base-entity';
import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Vendor } from './vendor.entity';

@Entity('vendor_bank_details')
export class VendorBankDetails extends Auditable {

  @PrimaryGeneratedColumn()
  id: number;

  @Exclude()
  @OneToOne(() => Vendor, (vendor) => vendor.bankDetails)
  @JoinColumn({ name: 'vendor_id' })
  vendor: Vendor;

  @Column({ length: 255 })
  bank_name: string;

  @Column({ length: 255, nullable: true })
  bank_code: string;

  @Column({ length: 255 })
  branch: string;

  @Column({ length: 255, nullable: true })
  branch_code: string;

  @Column({ length: 255 })
  holder_name: string;

  @Column({ length: 50 })
  account_no: string;
}
