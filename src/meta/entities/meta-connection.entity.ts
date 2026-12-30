import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Vendor } from '../../vendor/entities/vendor.entity';

@Entity('meta_connections')
@Unique('UQ_meta_connections_vendor_id', ['vendorId'])
export class MetaConnection {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'vendor_id', type: 'int' })
  vendorId: number;

  @OneToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendor_id' })
  vendor: Vendor;

  @Column({ name: 'meta_user_id', type: 'varchar', length: 64, nullable: true })
  metaUserId: string | null;

  @Column({
    name: 'meta_user_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  metaUserName: string | null;

  @Exclude()
  @Column({ name: 'encrypted_user_token', type: 'text' })
  encryptedUserToken: string;

  @Column({
    name: 'token_expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  tokenExpiresAt: Date | null;

  @Column({ name: 'granted_permissions', type: 'json' })
  grantedPermissions: string[];

  @Column({ name: 'connected_at', type: 'datetime', precision: 6 })
  connectedAt: Date;

  @CreateDateColumn({ name: 'created_at', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', precision: 6 })
  updatedAt: Date;
}
