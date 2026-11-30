import { PartialType } from '@nestjs/mapped-types';
import { CategoryBannerDto } from './category-banner.dto';

export class UpdateCategoryBannerDto extends PartialType(CategoryBannerDto) {}
