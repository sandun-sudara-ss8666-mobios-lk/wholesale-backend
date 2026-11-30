import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminBannerDto } from './dto/admin-banner.dto';
import { BANNER_TYPE, BOOLEAN_TYPE, IS_APPROVED_METHOD } from 'src/utils/types';
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';

@Injectable()
export class AdminBannerService {
  constructor(
    @InjectRepository(ShopBanner)
    private readonly shopBannerRepository: Repository<ShopBanner>,
  ) {}

  async createAdminBanner(adminBannerDto: AdminBannerDto): Promise<ShopBanner> {
    const adminBanner = this.shopBannerRepository.create({
      ...adminBannerDto,
      type: BANNER_TYPE.ADMIN,
      is_approved: IS_APPROVED_METHOD.APPROVED,
      is_active: true,
    });
    return await this.shopBannerRepository.save(adminBanner);
  }

  async updateAdminBanner(adminBannerDto: AdminBannerDto): Promise<ShopBanner> {
    if (!adminBannerDto.id) {
      throw new BadRequestException('Banner ID is required for update');
    }

    const existingBanner = await this.shopBannerRepository.findOne({
      where: { id: adminBannerDto.id, type: BANNER_TYPE.ADMIN },
    });

    if (!existingBanner) {
      throw new NotFoundException(`Admin banner with ID ${adminBannerDto.id} not found`);
    }

    Object.assign(existingBanner, adminBannerDto);
    return await this.shopBannerRepository.save(existingBanner);
  }

  async deleteAdminBanner(id: number): Promise<number> {
    const adminBanner = await this.shopBannerRepository.findOne({
      where: { id, type: BANNER_TYPE.ADMIN },
    });

    if (!adminBanner) {
      throw new NotFoundException(`Admin banner with ID ${id} not found`);
    }

    await this.shopBannerRepository.remove(adminBanner);

    return id;
  }

  async getAdminBanners(is_active?: BOOLEAN_TYPE): Promise<ShopBanner[]> {
    const where: any = { type: BANNER_TYPE.ADMIN };

    if (is_active === BOOLEAN_TYPE.Y) {
      where.is_active = true;
    } else if (is_active === BOOLEAN_TYPE.N) {
      where.is_active = false;
    }

    return await this.shopBannerRepository.find({ where });
  }
}
