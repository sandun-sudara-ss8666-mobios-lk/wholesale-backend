import { Auditable } from '../../common/base-entity';
import { Entity, Column, PrimaryGeneratedColumn, Index } from 'typeorm';

export type SmsCreditSource = 'SUBSCRIPTION' | 'BUNDLE' | 'ADMIN' | 'REFUND';
export type SmsCreditTransactionType = 'ALLOCATION' | 'DEDUCTION' | 'REFUND' | 'EXPIRATION' | 'ADJUSTMENT';

@Entity('sms_credit_allocation')
@Index(['vendorId', 'expiresAt'])
export class SmsCreditAllocation extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  vendorId: number;

  @Column({ type: 'enum', enum: ['SUBSCRIPTION', 'BUNDLE', 'ADMIN', 'REFUND'] })
  source: SmsCreditSource;

  @Column({ type: 'varchar', length: 120 })
  purchaseReference: string;

  @Column({ type: 'int', unsigned: true })
  allocatedCredits: number;

  @Column({ type: 'int', unsigned: true })
  remainingCredits: number;

  @Column({ type: 'datetime' })
  allocatedAt: Date;

  @Column({ type: 'datetime' })
  expiresAt: Date;
}

@Entity('sms_credit_transaction')
@Index(['vendorId', 'eventReference'], { unique: true })
export class SmsCreditTransaction extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  vendorId: number;

  @Column({ type: 'int', nullable: true })
  allocationId: number | null;

  @Column({ type: 'enum', enum: ['ALLOCATION', 'DEDUCTION', 'REFUND', 'EXPIRATION', 'ADJUSTMENT'] })
  type: SmsCreditTransactionType;

  @Column({ type: 'int' })
  credits: number;

  @Column({ type: 'varchar', length: 120 })
  eventReference: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason: string | null;
}
