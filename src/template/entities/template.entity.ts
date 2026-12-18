import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { TemplatePage } from 'src/template-page/entities/template-page.entity';
import { Auditable } from 'src/common/base-entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';

@Entity('templates')
export class Template extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100, unique: true, nullable: true })
  template_code: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  demo_template_url: string | null;

  @Column({ type: 'boolean', default: false })
  isActive: boolean;

  @OneToMany(() => TemplatePage, (page) => page.template)
  pages: TemplatePage[];

  @OneToMany(() => Vendor, (o) => o.template)
  vendor: Vendor[];
}
