import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { VendorReviewDto } from './dto/vendor-review.dto';
import { VendorReviewService } from './vendor-review.service';

@Controller('vendor-review')
export class VendorReviewController {
  constructor(private readonly vendorReviewService: VendorReviewService) {}

  @Post('add')
  async addReview(@Body() vendorReviewDto: VendorReviewDto) {
    try {
      const payload = await this.vendorReviewService.addReview(vendorReviewDto);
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
  async getReviews(@Body() vendorReviewDto: VendorReviewDto) {
    try {
      const payload =
        await this.vendorReviewService.getReviews(vendorReviewDto);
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
  async updateReview(
    @Body('id') id: number,
    @Body() vendorReviewDto: VendorReviewDto,
  ) {
    try {
      const payload = await this.vendorReviewService.updateReview(
        id,
        vendorReviewDto,
      );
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
      const payload = await this.vendorReviewService.deleteReview(id);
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
