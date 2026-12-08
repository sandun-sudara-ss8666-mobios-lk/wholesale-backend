import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  PrimaryColumn,
} from 'typeorm';

@Entity('report_event')
@Index(['shopId', 'currency', 'at'])
@Index(['orderId', 'id'])
export class ReportEvent {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn({ precision: 6 }) at: Date;
  @Column({ nullable: true }) shopId: number;
  @Column({ nullable: true }) orderId: number;
  @Column({ length: 3, nullable: true }) currency: string;
  @Column({ length: 32 }) kind: string;
  @Column({ nullable: true }) actor: number;
  @Column({ length: 120, nullable: true, unique: true }) reference: string;
  @Column('json') detail: Record<string, any>;
}

@Entity('private_catalog_cost')
export class CatalogCost {
  @PrimaryColumn({ length: 36 }) catalogId: string;
  @Column('decimal', { precision: 15, scale: 2 }) unitCost: number;
  @Column('int', { default: 0 }) reorderLevel: number;
}
