import {
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Auditable } from '../../common/base-entity';
import { User } from '../../user/entities/user.entity';
import { QuotationRequestsProduct } from 'src/quotation-requests-product/entities/quotation-requests-product.entity';

@Entity('quotation_requests')
export class QuotationRequest extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50 })
  status: string;

  @Column({ type: 'varchar', length: 50 })
  payment_status: string;

  @Column({ type: 'varchar', length: 2 })
  is_approved: string;

  @Column({ type: 'varchar', length: 100 })
  order_id: string;

  @Column({ type: 'double', precision: 8, scale: 2 })
  total: number;

  @Column({ type: 'timestamp', nullable: true })
  end_date: Date;

  @ManyToOne(() => User, (obj) => obj.quotationRequests)
  user: User;

  @OneToMany(() => QuotationRequestsProduct, (o) => o.quotationRequest)
  quotationRequestsProducts: QuotationRequestsProduct[];
}
