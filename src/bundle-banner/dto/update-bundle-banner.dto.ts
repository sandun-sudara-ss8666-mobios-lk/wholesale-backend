import { PartialType } from '@nestjs/mapped-types';
import { CreateBundleBannerDto } from './create-bundle-banner.dto';

export class UpdateBundleBannerDto extends PartialType(CreateBundleBannerDto) {}
