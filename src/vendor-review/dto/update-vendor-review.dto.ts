import { PartialType } from '@nestjs/mapped-types';
import { CreateVendorReviewDto } from './create-vendor-review.dto';

export class UpdateVendorReviewDto extends PartialType(CreateVendorReviewDto) {}
