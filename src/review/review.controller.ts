import {
  Controller,
  Post,
  Body,
  Param,
  Delete,
  HttpStatus,
} from '@nestjs/common';
import { ReviewService } from './review.service';
import { ReviewDto } from './dto/review.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { GetReviewDto } from './dto/get-review.dto';

@Controller('review')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post('add')
  async addReview(@Body() reviewDto: ReviewDto) {
    try {
      const payload = await this.reviewService.addReview(reviewDto);
      return handleApiResponse(
        'Review added successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to add review',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('get')
  async getReviews(@Body() getReviewDto: GetReviewDto) {
    try {
      const payload = await this.reviewService.getReviews(getReviewDto);
      return handleApiResponse(
        'Reviews retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to retrieve reviews',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('update')
  async updateReview(@Body('id') id: number, @Body() reviewDto: ReviewDto) {
    try {
      const payload = await this.reviewService.updateReview(id, reviewDto);
      return handleApiResponse(
        'Review updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to update review',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('delete')
  async deleteReview(@Body('id') id: number) {
    try {
      const payload = await this.reviewService.deleteReview(id);
      return handleApiResponse(
        'Review deleted successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to delete review',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
