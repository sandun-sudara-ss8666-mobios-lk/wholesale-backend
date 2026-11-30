import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateVendorReviewDto } from './dto/create-vendor-review.dto';
import { UpdateVendorReviewDto } from './dto/update-vendor-review.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { VendorReview } from './entities/vendor-review.entity';
import { Repository } from 'typeorm';
import { Product } from 'src/product/entities/product.entity';
import { User } from 'src/user/entities/user.entity';
import { VendorReviewDto } from './dto/vendor-review.dto';
import { Vendor } from 'src/vendor/entities/vendor.entity';

@Injectable()
export class VendorReviewService {
  constructor(
    @InjectRepository(VendorReview)
    private readonly vendorReviewRepository: Repository<VendorReview>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async addReview(vendorReviewDto: VendorReviewDto): Promise<VendorReview> {
    const {
      vendor_id: product_id,
      user_id,
      rating,
      review_description,
    } = vendorReviewDto;

    const vendor = await this.vendorRepository.findOne({
      where: { id: product_id },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    let user: User | null = null;

    if(!user_id) {
      const user = await this.userRepository.findOne({ where: { id: user_id } });
      if (!user) {
        throw new NotFoundException('User not found');
      }
    }

    if (rating > 5 || rating < 1) {
      throw new NotFoundException('Rating must be between 1 and 5');
    }

    const review = this.vendorReviewRepository.create({
      vendor: vendor,
      user: user || null,
      rating,
      review_description,
    });

    const savedReview = await this.vendorReviewRepository.save(review);
    // Update Vendor's Review Count and Average Rating
    await this.vendorRepository.update(vendor.id, {
      review_count: vendor.review_count + 1,
    });
    await this.updateVendorAverageRating(vendor.id);
    
    return savedReview;
  }

  async getReviews(vendorReviewDto: VendorReviewDto): Promise<any[]> {
    const { user_id, vendor_id: vendor_id } = vendorReviewDto;
    const query = this.vendorReviewRepository
      .createQueryBuilder('review')
      .where('review.is_deleted = :is_deleted', {
        is_deleted: false,
      });

    if (user_id) {
      query.andWhere('review.user.id = :user_id', { user_id });
    }

    if (vendor_id) {
      query.andWhere('review.vendor.id = :vendor_id', { vendor_id: vendor_id });
    }

    query.leftJoinAndSelect('review.vendor', 'vendor');
    query.leftJoinAndSelect('review.user', 'user');

    const reviews = await query.getMany();

    return reviews.map((review) => {
      return {
        id: review.id,
        rating: review.rating,
        review_description: review.review_description,
        vendor: {
          id: review.vendor.id,
          image: review.vendor.image, // Replace with actual field
          f_name: review.vendor.f_name,
          l_name: review.vendor.l_name,
        },
        user: review.user
          ? {
              id: review.user.id,
              name: review.user.name,
              image: review.user.image,
              email: review.user.email,
            }
          : null,
      };
    });
  }

  async updateReview(
    id: number,
    vendorReviewDto: VendorReviewDto,
  ): Promise<VendorReview> {
    if (id === undefined) {
      throw new NotFoundException(`Review Id Required`);
    }

    const review = await this.vendorReviewRepository.findOne({
      where: { id, is_deleted: false },
    });
    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }

    if (vendorReviewDto.vendor_id) {
      const vendor = await this.vendorRepository.findOne({
        where: { id: vendorReviewDto.vendor_id },
      });
      if (!vendor) {
        throw new NotFoundException('Vendor not found');
      }
      review.vendor = vendor;
    }

    if (vendorReviewDto.user_id) {
      const user = await this.userRepository.findOne({
        where: { id: vendorReviewDto.user_id },
      });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      review.user = user;
    }

    if (vendorReviewDto.rating !== undefined) {
      if (vendorReviewDto.rating > 5 || vendorReviewDto.rating < 1) {
        throw new BadRequestException('Rating must be between 1 and 5');
      }
      review.rating = vendorReviewDto.rating;
    }

    Object.assign(review, vendorReviewDto);
    const updatedReview = await this.vendorReviewRepository.save(review);
    await this.updateVendorAverageRating(review.vendor.id);
    
    return updatedReview;
  }

  async deleteReview(id: number): Promise<number> {
    const review = await this.vendorReviewRepository.findOne({
      where: { id, is_deleted: false },
      relations: ['vendor'],
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    const vendorId = review.vendor.id;
    await this.vendorReviewRepository.update(id, { is_deleted: true });

    // Decrease review count only if it's greater than 0
    await this.vendorRepository.update(
      vendorId,
      { review_count: () => "GREATEST(review_count - 1, 0)" } // Prevent negative values
    );

    await this.updateVendorAverageRating(vendorId);

    return id;
  }

  private async updateVendorAverageRating(vendorId: number): Promise<void> {
    const result = await this.vendorReviewRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'averageRating')
      .addSelect('COUNT(review.id)', 'reviewCount') // Count total reviews
      .where('review.vendor.id = :vendorId', { vendorId })
      .andWhere('review.is_deleted = :is_deleted', { is_deleted: false })
      .getRawOne();

    const averageRating = result.averageRating || 0;
    const reviewCount = result.reviewCount || 0;
    
    await this.vendorRepository.update(
      { id: vendorId },
      { 
        average_rating: averageRating,
        review_count: reviewCount // Ensure review_count is accurate
      }
    );
}
}
