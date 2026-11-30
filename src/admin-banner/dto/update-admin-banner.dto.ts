import { PartialType } from '@nestjs/mapped-types';
import { CreateAdminBannerDto } from './create-admin-banner.dto';

export class UpdateAdminBannerDto extends PartialType(CreateAdminBannerDto) {}
