import { PartialType } from '@nestjs/mapped-types';
import { CreateSubSubSubCategoryDto } from './create-sub-sub-sub-category.dto';

export class UpdateSubSubSubCategoryDto extends PartialType(CreateSubSubSubCategoryDto) {}
