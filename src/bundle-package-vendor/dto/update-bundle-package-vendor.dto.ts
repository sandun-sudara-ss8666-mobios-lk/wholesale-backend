import { PartialType } from '@nestjs/mapped-types';
import { CreateBundlePackageVendorDto } from './create-bundle-package-vendor.dto';

export class UpdateBundlePackageVendorDto extends PartialType(CreateBundlePackageVendorDto) {}
