import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  AfterInsert,
  AfterUpdate,
} from 'typeorm';
import { AdminRole } from 'src/admin-role/entities/admin-role.entity';
import {Auditable} from "../../common/base-entity";
import { Exclude } from 'class-transformer';

@Entity('admins') // Table name
export class Admin extends Auditable{
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @ManyToOne(() => AdminRole, { nullable: true })
  admin_role_id: AdminRole;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image: string;

  @Column({ type: 'text', nullable: true })
  identify_image: string;

  @Column({ type: 'varchar', length: 50 })
  identify_type: string;

  @Column({ type: 'int' })
  identify_number: number;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'timestamp', nullable: true })
  email_verified_at: Date | null;

  @Exclude()
  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Exclude()
  @Column({ type: 'varchar', length: 100, nullable: true })
  remember_token: string | null;

  @Exclude()
  @Column({ type: 'text', nullable: true })
  refresh_token: string;

  @Exclude()
  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @Column({ type: 'boolean', default: true })
  status: boolean;

  // @ManyToOne(() => AdminRole, { nullable: true })
  // role: AdminRole;

  // Virtual Columns (not stored in the database)
  image_full_url: string | null | object;

  identify_images_full_url: string[];

  // Lifecycle hooks for additional logic (equivalent to Laravel model events)
  @AfterInsert()
  @AfterUpdate()
  private updateStorageMetadata(): void {
    const fileArray = ['image', 'identify_image'];
    const storage = 'public'; // Default storage, adapt to your needs
    for (const file of fileArray) {
      // Implement storage metadata update logic here
      if (this[file]) {
        console.log(
          `Update storage metadata for ${file}:`,
          this[file],
          `with storage: ${storage}`,
        );
      }
    }
  }
}
