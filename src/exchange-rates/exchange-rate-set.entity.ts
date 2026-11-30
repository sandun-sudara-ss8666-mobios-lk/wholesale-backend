import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity('exchange_rate_sets')
export class ExchangeRateSet {
  @PrimaryColumn() id: number;
  @Column({ default: 0 }) version: number;
  @Column({ type: 'json' }) rates: Record<string, string>;
  @Column({ nullable: true }) updated_by: number;
  @Column({ type: 'datetime', nullable: true }) updated_at: Date;
}
@Entity('exchange_rate_changes')
export class ExchangeRateChange {
  @PrimaryGeneratedColumn() id: number;
  @Column() version: number;
  @Column({ type: 'json' }) rates: Record<string, string>;
  @Column() updated_by: number;
  @Column({ type: 'datetime' }) updated_at: Date;
}
