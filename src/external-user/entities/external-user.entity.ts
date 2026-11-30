import { Exclude } from 'class-transformer';
import { BOOLEAN_TYPE } from 'src/utils/types';
import {
    Column,
    Entity,
    PrimaryGeneratedColumn
} from 'typeorm';
import { Auditable } from '../../common/base-entity';

@Entity('external_users')
export class ExternalUser extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Exclude()
  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'enum', enum: BOOLEAN_TYPE, default: BOOLEAN_TYPE.N })
  is_deleted: string;

  @Column({ type: 'text', nullable: true })
  refresh_token: string;

  @Column({ type: 'int', default: 0 })
  login_hit_count: number;

}
