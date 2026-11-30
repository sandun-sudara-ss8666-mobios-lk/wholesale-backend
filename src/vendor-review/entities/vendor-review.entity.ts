import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, OneToMany } from 'typeorm';
import { Product } from '../../product/entities/product.entity';
import { User } from '../../user/entities/user.entity';
import { Auditable } from 'src/common/base-entity';
import { ReviewImage } from 'src/review-image/entities/review-image.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';

@Entity('vendor_review')
export class VendorReview extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Vendor, (vendor) => vendor.reviews)
  vendor: Vendor;

  @ManyToOne(() => User, (user) => user.reviews, { nullable: true })
  user: User;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  review_description: string;

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;
}