import { Review } from 'src/review/entities/review.entity';
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Auditable } from '../../common/base-entity';

@Entity('review_image')
export class ReviewImage extends Auditable {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ length: 255 })
  name: string;

  @ManyToOne(() => Review, (review) => review.image)
  review: Review;
}
