import {
    Column,
    Entity,
    PrimaryGeneratedColumn,
    ManyToOne,
    OneToMany,
    JoinColumn,
  } from 'typeorm';
  import { User } from 'src/user/entities/user.entity';
  import { QuotationItem } from './quotation-item.entity';
  import { Auditable } from 'src/common/base-entity';

  @Entity('quotation_cart')
  export class QuotationCart extends Auditable {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => User, (user) => user.quotations, { nullable: true })
    @JoinColumn({ name: 'user_id' })
    user: User;

    @Column({ name: 'status', nullable: false, default: 'PENDING' })
    status: string;

    @OneToMany(() => QuotationItem, (item) => item.quotation)
    items: QuotationItem[];

  }
