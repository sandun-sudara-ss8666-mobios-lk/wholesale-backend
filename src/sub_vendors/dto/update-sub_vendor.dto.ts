import { PartialType } from '@nestjs/mapped-types';
import { CreateSubVendorDto } from './create-sub_vendor.dto';

export class UpdateSubVendorDto extends PartialType(CreateSubVendorDto) {}
