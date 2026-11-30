import { PartialType } from '@nestjs/mapped-types';
import { CreateCombinationAttributeValueDto } from './create-combination-attribute-value.dto';

export class UpdateCombinationAttributeValueDto extends PartialType(CreateCombinationAttributeValueDto) {}
