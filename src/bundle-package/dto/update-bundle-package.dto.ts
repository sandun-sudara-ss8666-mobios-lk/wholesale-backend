import { PartialType } from '@nestjs/mapped-types';
import { CreateBundlePackageDto } from './create-bundle-package.dto';

export class UpdateBundlePackageDto extends PartialType(CreateBundlePackageDto) {}
