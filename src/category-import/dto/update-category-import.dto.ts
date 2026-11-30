import { PartialType } from '@nestjs/mapped-types';
import { CreateCategoryImportDto } from './create-category-import.dto';

export class UpdateCategoryImportDto extends PartialType(CreateCategoryImportDto) {}
