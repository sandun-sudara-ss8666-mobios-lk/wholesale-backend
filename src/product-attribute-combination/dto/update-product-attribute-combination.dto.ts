import { PartialType } from '@nestjs/mapped-types';
import { CreateProductAttributeCombinationDto } from './create-product-attribute-combination.dto';

export class UpdateProductAttributeCombinationDto extends PartialType(CreateProductAttributeCombinationDto) {}
