import { PartialType } from '@nestjs/mapped-types';
import { CreateVendorReportDto } from './create-vendor-report.dto';

export class UpdateVendorReportDto extends PartialType(CreateVendorReportDto) {}
