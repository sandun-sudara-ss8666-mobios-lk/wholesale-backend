import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, OneToMany } from 'typeorm';
import { Product } from '../../product/entities/product.entity';
import { User } from '../../user/entities/user.entity';
import { Auditable } from 'src/common/base-entity';
import { ReviewImage } from 'src/review-image/entities/review-image.entity';

@Entity('review')
export class Review extends Auditable {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Product, (product) => product.reviews, { eager: true })
  product: Product;

  @ManyToOne(() => User, (user) => user.reviews, { eager: true })
  user: User;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  review_description: string;

  @OneToMany(() => ReviewImage, (obj) => obj.review)
  image: ReviewImage[];

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;
}