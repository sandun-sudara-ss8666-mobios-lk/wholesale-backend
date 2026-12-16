import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('order_delivery')
export class OrderDelivery {
  @PrimaryColumn() order_id: number;
  @Column('decimal', { precision: 15, scale: 2 }) cod_due: number;
  @Column('decimal', { precision: 15, scale: 2, nullable: true })
  collected: number;
  @Column('decimal', { precision: 15, scale: 2, nullable: true })
  outbound_fee: number;
  @Column('decimal', { precision: 15, scale: 2, nullable: true })
  return_fee: number;
  @Column('decimal', { precision: 15, scale: 2, nullable: true })
  remitted: number;
  @Column('decimal', { precision: 15, scale: 2, nullable: true })
  refunded: number;
  @Column('decimal', {precision:15,scale:2,nullable:true}) fee_offset: number;
}
