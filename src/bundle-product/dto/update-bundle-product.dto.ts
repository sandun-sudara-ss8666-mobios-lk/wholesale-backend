import { PartialType } from '@nestjs/mapped-types';
import { CreateBundleProductDto } from './create-bundle-product.dto';

export class UpdateBundleProductDto extends PartialType(CreateBundleProductDto) {}
