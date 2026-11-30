import { Injectable } from '@nestjs/common';
import { CreateBundleBannerDto } from './dto/create-bundle-banner.dto';
import { UpdateBundleBannerDto } from './dto/update-bundle-banner.dto';

@Injectable()
export class BundleBannerService {
  create(createBundleBannerDto: CreateBundleBannerDto) {
    return 'This action adds a new bundleBanner';
  }

  findAll() {
    return `This action returns all bundleBanner`;
  }

  findOne(id: number) {
    return `This action returns a #${id} bundleBanner`;
  }

  update(id: number, updateBundleBannerDto: UpdateBundleBannerDto) {
    return `This action updates a #${id} bundleBanner`;
  }

  remove(id: number) {
    return `This action removes a #${id} bundleBanner`;
  }
}
