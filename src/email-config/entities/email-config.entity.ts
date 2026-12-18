import { EMAIL_CONFIG_TYPE } from 'src/utils/types';
import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('email_configs')
export class EmailConfig {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  smtp_host: string;

  @Column()
  smtp_port: number;

  @Column({ type: 'enum', enum: EMAIL_CONFIG_TYPE, default: EMAIL_CONFIG_TYPE.DEFAULT })
  type: string;

  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'varchar', length: 255, default: 'BizBuddy' })
  from_name: string;

  @Column({ type: 'boolean', default: false })
  secure: boolean;
}
