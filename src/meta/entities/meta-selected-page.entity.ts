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
import { MetaConnection } from './meta-connection.entity';

@Entity('meta_selected_pages')
@Unique('UQ_meta_selected_pages_vendor_id', ['vendorId'])
@Unique('UQ_meta_selected_pages_page_id', ['pageId'])
export class MetaSelectedPage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'vendor_id', type: 'int' })
  vendorId: number;

  @OneToOne(() => Vendor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendor_id' })
  vendor: Vendor;

  @Column({ name: 'connection_id', type: 'int' })
  connectionId: number;

  @OneToOne(() => MetaConnection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'connection_id' })
  connection: MetaConnection;

  @Column({ name: 'page_id', type: 'varchar', length: 64 })
  pageId: string;

  @Column({ name: 'page_name', type: 'varchar', length: 255 })
  pageName: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  category: string | null;

  @Column({ type: 'json' })
  tasks: string[];

  @Exclude()
  @Column({ name: 'encrypted_page_token', type: 'text' })
  encryptedPageToken: string;

  @Column({ name: 'selected_at', type: 'datetime', precision: 6 })
  selectedAt: Date;

  @CreateDateColumn({ name: 'created_at', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', precision: 6 })
  updatedAt: Date;
}
