import { Auditable } from 'src/common/base-entity';
import { OrderProduct } from 'src/order-product/entities/order-product.entity';
import { REFUND_REQUEST_STATUS } from 'src/utils/types';
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

@Entity('refund_requests')
export class RefundRequest extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({type: 'enum',enum: REFUND_REQUEST_STATUS,default: REFUND_REQUEST_STATUS.PENDING})
  status: string;

  @Column({type: 'text', nullable: true})
  comment: string;

  @Column({type: 'text', nullable: true})
  vendor_remark: string;

  @ManyToOne(() => OrderProduct,(orderProduct) => orderProduct.refund_requests,{ nullable: false })
  order_product: OrderProduct;
}
