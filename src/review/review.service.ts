import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity';
import { ReviewDto } from './dto/review.dto';
import { Product } from 'src/product/entities/product.entity';
import { User } from 'src/user/entities/user.entity';
import { GetReviewDto } from './dto/get-review.dto';
import { ReviewImage } from 'src/review-image/entities/review-image.entity';

@Injectable()
export class ReviewService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(ReviewImage)
    private readonly reviewImageRepository: Repository<ReviewImage>,
  ) {}

  // async addReview(createReviewDto: ReviewDto): Promise<Review> {
  //   const { product_id, user_id, rating, review_description, images } =
  //     createReviewDto;

  //   const product = await this.productRepository.findOne({
  //     where: { id: product_id },
  //   });
  //   if (!product) {
  //     throw new NotFoundException('Product not found');
  //   }

  //   const user = await this.userRepository.findOne({ where: { id: user_id } });
  //   if (!user) {
  //     throw new NotFoundException('User not found');
  //   }

  //   if (rating > 5 || rating < 1) {
  //     throw new BadRequestException('Rating must be between 1 and 5');
  //   }

  //   // Create and save review
  //   const review = this.reviewRepository.create({
  //     product,
  //     user,
  //     rating,
  //     review_description,
  //   });

  //   await this.reviewRepository.save(review);

  //   // Save associated images
  //   if (images && images.length > 0) {
  //     const reviewImages: ReviewImage[] = images.map((imageName) => {
  //       const reviewImage = new ReviewImage();
  //       reviewImage.name = imageName;
  //       reviewImage.review = review;
  //       return reviewImage;
  //     });
  //     await this.reviewImageRepository.save(reviewImages);
  //   }

  //   // Increment `review_count` of Product
  //   await this.productRepository.update(product.id, {
  //     review_count: product.review_count + 1,
  //   });

  //   const savedReview = await this.reviewRepository.findOne({
  //     where: { id: review.id },
  //     relations: ['image'],
  //   });

  //   return savedReview;
  // }

  async addReview(createReviewDto: ReviewDto): Promise<Review> {
    const { product_id, user_id, rating, review_description, images } = createReviewDto;
  
    const product = await this.productRepository.findOne({ where: { id: product_id } });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
  
    const user = await this.userRepository.findOne({ where: { id: user_id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
  
    if (rating > 5 || rating < 1) {
      throw new BadRequestException('Rating must be between 1 and 5');
    }
  
    // Create and save review
    const review = this.reviewRepository.create({
      product,
      user,
      rating,
      review_description,
    });
  
    await this.reviewRepository.save(review);
  
    // Save associated images
    if (images && images.length > 0) {
      const reviewImages: ReviewImage[] = images.map((imageName) => {
        const reviewImage = new ReviewImage();
        reviewImage.name = imageName;
        reviewImage.review = review;
        return reviewImage;
      });
      await this.reviewImageRepository.save(reviewImages);
    }
  
    // Increment `review_count` of Product
    await this.productRepository.update(product.id, {
      review_count: product.review_count + 1,
    });
  
    await this.updateProductAverageRating(product.id);

    const savedReview = await this.reviewRepository.findOne({
      where: { id: review.id },
      relations: ['image'],
    });
  
    return savedReview;
  }

  async getReviews(getReviewDto: GetReviewDto): Promise<any[]> {
    const { user_id, product_id, vendor_id, name } = getReviewDto;

    const query = this.reviewRepository
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.image', 'image')
      .leftJoinAndSelect('review.product', 'product')
      .leftJoinAndSelect('product.shop', 'shop')
      .leftJoinAndSelect('review.user', 'user')
      .where('review.is_deleted = :is_deleted', { is_deleted: false });

    if (user_id) {
      query.andWhere('review.user.id = :user_id', { user_id });
    }

    if (product_id) {
      query.andWhere('product.id = :product_id', { product_id });
    }

    if (vendor_id) {
      query.andWhere('shop.vendor = :vendor_id', { vendor_id });
    }

    if (name) {
      const keyword = `%${name.toLowerCase()}%`;

      query.andWhere(
        `(LOWER(review.review_description) LIKE :keyword 
          OR LOWER(user.f_name) LIKE :keyword 
          OR LOWER(user.l_name) LIKE :keyword 
          OR LOWER(CONCAT(user.f_name, user.l_name)) LIKE :keyword 
          OR LOWER(product.name) LIKE :keyword)`,
        { keyword }
      );
    }

    const reviews = await query
      .orderBy('review.created_datetime', 'DESC')
      .getMany();

    return reviews.map((review) => {
      return {
        id: review.id,
        created_datetime: review.created_datetime,
        modified_datetime: review.modified_datetime,
        rating: review.rating,
        review_description: review.review_description,
        product: {
          id: review.product.id,
          image: review.product.image,
          name: review.product.name,
          description: review.product.description,
          short_description: review.product.short_description,
          slug: review.product.slug,
          unit_price: review.product.unit_price,
          purchase_price: review.product.purchase_price,
          shop_name: review.product.shop?.name || null,
        },
        user: {
          id: review.user.id,
          name: review.user.name,
          image: review.user.image,
          email: review.user.email,
        },
        images: review.image.map((img) => img.name),
      };
    });
  }

  async updateReview(id: number, updateReviewDto: ReviewDto): Promise<Review> {
    const { product_id, user_id, rating, review_description, images } = updateReviewDto;
  
    const review = await this.reviewRepository.findOne({ where: { id, is_deleted: false } });
    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }
  
    let product: Product | undefined;
    if (product_id) {
      product = await this.productRepository.findOne({ where: { id: product_id } });
      if (!product) {
        throw new NotFoundException('Product not found');
      }
      review.product = product;
    } else {
      product = review.product;
    }
  
    if (user_id) {
      const user = await this.userRepository.findOne({ where: { id: user_id } });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      review.user = user;
    }
  
    if (rating !== undefined) {
      if (rating > 5 || rating < 1) {
        throw new BadRequestException('Rating must be between 1 and 5');
      }
      review.rating = rating;
    }
  
    if (review_description !== undefined) {
      review.review_description = review_description;
    }
  
    // Update images if provided
    if (images && images.length > 0) {
      // Remove old images
      await this.reviewImageRepository.delete({ review: { id } });
  
      // Add new images
      const reviewImages: ReviewImage[] = images.map((imageName) => {
        const reviewImage = new ReviewImage();
        reviewImage.name = imageName;
        reviewImage.review = review;
        return reviewImage;
      });
      await this.reviewImageRepository.save(reviewImages);
    }
  
    // Save updated review
    await this.reviewRepository.save(review);
  
    // Update the Product's Average Rating
    if (product) {
      await this.updateProductAverageRating(product.id);
    }
  
    return review;
  }

  async deleteReview(id: number): Promise<number> {
    const review = await this.reviewRepository.findOne({
      where: { id, is_deleted: false },
      relations: ['product'],
    });
  
    if (!review) {
      throw new NotFoundException('Review not found');
    }
  
    const productId = review.product.id;
  
    // Mark review as deleted
    await this.reviewRepository.update(id, { is_deleted: true });
  
    // Decrease review count only if it's greater than 0
    await this.productRepository.update(
      productId,
      { review_count: () => "GREATEST(review_count - 1, 0)" } // Prevent negative values
    );
  
    await this.updateProductAverageRating(productId);
  
    return id;
  }

  private async updateProductAverageRating(productId: string): Promise<void> {
    const result = await this.reviewRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'averageRating')
      .addSelect('COUNT(review.id)', 'reviewCount') // Count total reviews
      .where('review.product.id = :productId', { productId })
      .andWhere('review.is_deleted = :is_deleted', { is_deleted: false })
      .getRawOne();
  
    const averageRating = result.averageRating || 0;
    const reviewCount = result.reviewCount || 0;
  
    await this.productRepository.update(
      { id: productId },
      { 
        average_rating: averageRating,
        review_count: reviewCount // Ensure review_count is accurate
      }
    );
  }
}
