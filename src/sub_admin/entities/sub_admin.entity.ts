import { Auditable } from 'src/common/base-entity';
import { Admin } from 'src/admin/entities/admin.entity';
import { Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { BOOLEAN_TYPE, ROLE_TYPE, STATUS } from 'src/utils/types';
import { Exclude } from 'class-transformer';
import { Vendor } from 'src/vendor/entities/vendor.entity';

@Entity('sub_admins')
export class SubAdmin extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 20, unique: true })
  phone: string;

  @Exclude()
  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'enum', enum: STATUS, default: STATUS.ACTIVE })
  status: string;

  @Column({ type: 'enum', enum: ROLE_TYPE })
  role_name: string;

  @Exclude()
  @Column({ type: 'text', nullable: true })
  refresh_token: string;

  @Exclude()
  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_deleted: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_dashboard: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_order_management: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_product_management: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_quotation_management: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_promotion_management: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_help_and_support: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_reports_and_analysis: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_user_management: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_system_settings: string;

  @OneToMany(() => Vendor, (vendor) => vendor.sub_admin)
  vendors: Vendor[];
}
