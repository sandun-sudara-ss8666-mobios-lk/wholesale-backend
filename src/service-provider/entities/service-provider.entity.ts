import { Auditable } from 'src/common/base-entity';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('service_providers')
export class ServiceProvider extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  api_key: string;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  webhook_url: string | null;

  @Column({ type: 'boolean', default: false })
  webhook_enabled: boolean;
}
