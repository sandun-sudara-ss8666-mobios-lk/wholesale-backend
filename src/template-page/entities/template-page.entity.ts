/* eslint-disable prettier/prettier */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  ManyToOne,
} from 'typeorm';
import { Auditable } from 'src/common/base-entity';
import { BOOLEAN_TYPE } from 'src/utils/types';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Template } from 'src/template/entities/template.entity';

@Entity('template_pages')
export class TemplatePage extends Auditable {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 100, nullable: true })
  name: string;

  @Index()
  @Column({ type: 'varchar', length: 255, nullable: true })
  path: string;

  @Column({ type: 'json', nullable: false })
  components: Record<string, any>[];

  @Column({ type: 'varchar', length: 255, nullable: true })
  preview_image: string;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.Y })
  is_active: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_deleted: string;

  @ManyToOne(() => Vendor, (obj) => obj.template_pages)
  vendor: Vendor;

  @ManyToOne(() => Template, (template) => template.pages, { nullable: true })
  template: Template;
}
