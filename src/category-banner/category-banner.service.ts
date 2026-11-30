import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/helpers/common.helper';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { GetCategoryBannerDto } from './dto/get-category-banner.dto';
import { CategoryBanner } from './entities/category-banner.entity';
import { Category } from 'src/category/entities/category.entity';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { SubSubCategory } from 'src/sub-sub-category/entities/sub-sub-category.entity';
import { SubSubSubCategory } from 'src/sub-sub-sub-category/entities/sub-sub-sub-category.entity';
import { CategoryBannerDto } from './dto/category-banner.dto';
import { CATEGORY_BANNER_TYPE } from 'src/utils/types';

@Injectable()
export class CategoryBannerService {
  constructor(
    @InjectRepository(CategoryBanner)
    private readonly categoryBannerRepository: Repository<CategoryBanner>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(SubCategory)
    private readonly subCategoryRepository: Repository<SubCategory>,
    @InjectRepository(SubSubCategory)
    private readonly subSubCategoryRepository: Repository<SubSubCategory>,
    @InjectRepository(SubSubSubCategory)
    private readonly subSubSubCategoryRepository: Repository<SubSubSubCategory>,
  ) {}

  async createCategoryBanners(bannersDto: CategoryBannerDto[]): Promise<any> {
    const savedBanners: CategoryBanner[] = [];

    for (const bannerDto of bannersDto) {
      const { id, type, url, image, click_action } = bannerDto;

      if (!id || !type || !image) {
        throw new BadRequestException(
          'ID, type, URL, and image are required for each banner.',
        );
      }

      let entity = null;

      switch (type) {
        case 'CATEGORY':
          entity = await this.categoryRepository.findOne({ where: { id } });
          break;
        case 'SUB_CATEGORY':
          entity = await this.subCategoryRepository.findOne({ where: { id } });
          break;
        case 'SUB_SUB_CATEGORY':
          entity = await this.subSubCategoryRepository.findOne({
            where: { id },
          });
          break;
        case 'SUB_SUB_SUB_CATEGORY':
          entity = await this.subSubSubCategoryRepository.findOne({
            where: { id },
          });
          break;
        default:
          throw new BadRequestException('Invalid banner type.');
      }

      if (!entity) {
        throw new BadRequestException(
          `No entity found with ID ${id} for type ${type}`,
        );
      }

      const banner = this.categoryBannerRepository.create({
        url,
        image,
        type,
        click_action,
        is_active: bannerDto.is_active || false,
        category: type === 'CATEGORY' ? entity : null,
        subCategory: type === 'SUB_CATEGORY' ? entity : null,
        subSubCategory: type === 'SUB_SUB_CATEGORY' ? entity : null,
        subSubSubCategory: type === 'SUB_SUB_SUB_CATEGORY' ? entity : null,
      });

      savedBanners.push(await this.categoryBannerRepository.save(banner));
    }

    return savedBanners;
  }

  async getListWithParentBanners(getBannerDto: GetCategoryBannerDto) {
    const { id, type, is_active, page, limit } = getBannerDto;

    if (!id || !type || is_active === undefined) {
      throw new BadRequestException('ID, type, and is_active are required.');
    }

    let query: SelectQueryBuilder<CategoryBanner> =
      this.categoryBannerRepository.createQueryBuilder('banner');

    // Apply filters dynamically based on type
    switch (type) {
      case 'CATEGORY':
        query.andWhere('banner.category = :id', { id });
        break;
      case 'SUB_CATEGORY':
        query.andWhere('banner.subCategory = :id', { id });
        break;
      case 'SUB_SUB_CATEGORY':
        query.andWhere('banner.subSubCategory = :id', { id });
        break;
      case 'SUB_SUB_SUB_CATEGORY':
        query.andWhere('banner.subSubSubCategory = :id', { id });
        break;
      default:
        throw new BadRequestException('Invalid banner type.');
    }

    query.andWhere('banner.is_active = :is_active', { is_active })
         .orderBy('banner.created_datetime', 'DESC');

    // Fetch banners with pagination
    let result = await paginate(query, page, limit);

    // **Full Recursive Parent Check If No Banners Found**
    if (result.data.length === 0) {
      let parent = await this.findParentBanner(
        id,
        type,
        is_active,
        page,
        limit,
      );

      // If parent banners found, return them; otherwise, return empty response
      return parent
        ? parent
        : { data: [], total: 0, currentPage: page, totalPages: 0 };
    }

    return result;
  }

  /**
   * Recursively finds the nearest parent with banners, up to CATEGORY level
   */
  private async findParentBanner(
    id: number,
    type: string,
    is_active: boolean,
    page: number,
    limit: number,
  ) {
    let parentId: number | null = null;
    let parentType: string | null = null;

    switch (type) {
      case 'SUB_SUB_SUB_CATEGORY':
        const subSubSubCategory =
          await this.subSubSubCategoryRepository.findOne({
            where: { id },
            relations: ['subSubCategory'],
          });
        if (subSubSubCategory?.subSubCategory) {
          parentId = subSubSubCategory.subSubCategory.id;
          parentType = 'SUB_SUB_CATEGORY';
        }
        break;

      case 'SUB_SUB_CATEGORY':
        const subSubCategory = await this.subSubCategoryRepository.findOne({
          where: { id },
          relations: ['subCategory'],
        });
        if (subSubCategory?.subCategory) {
          parentId = subSubCategory.subCategory.id;
          parentType = 'SUB_CATEGORY';
        }
        break;

      case 'SUB_CATEGORY':
        const subCategory = await this.subCategoryRepository.findOne({
          where: { id },
          relations: ['category'],
        });
        if (subCategory?.category) {
          parentId = subCategory.category.id;
          parentType = 'CATEGORY';
        }
        break;
    }

    if (parentId && parentType) {
      let query: SelectQueryBuilder<CategoryBanner> =
        this.categoryBannerRepository.createQueryBuilder('banner');

      switch (parentType) {
        case 'CATEGORY':
          query.andWhere('banner.category = :parentId', { parentId });
          break;
        case 'SUB_CATEGORY':
          query.andWhere('banner.subCategory = :parentId', { parentId });
          break;
        case 'SUB_SUB_CATEGORY':
          query.andWhere('banner.subSubCategory = :parentId', { parentId });
          break;
      }

      query.andWhere('banner.is_active = :is_active', { is_active })
           .orderBy('banner.created_datetime', 'DESC');

      let parentResult = await paginate(query, page, limit);

      // If parent banners found, return them; otherwise, check its parent
      if (parentResult.data.length > 0) {
        return parentResult;
      } else {
        return await this.findParentBanner(
          parentId,
          parentType,
          is_active,
          page,
          limit,
        );
      }
    }

    return null;
  }

  async getPaginatedCategoryBanners(getBannerDto: GetCategoryBannerDto) {
    const { id, type, is_active, page, limit } = getBannerDto;

    if (!page || !limit) {
      throw new BadRequestException('Page and limit are required.');
    }

    const query: SelectQueryBuilder<CategoryBanner> =
      this.categoryBannerRepository.createQueryBuilder('banner');

    // Apply optional filters dynamically
    if (id && type) {
      switch (type) {
        case 'CATEGORY':
          query.andWhere('banner.category = :id', { id });
          break;
        case 'SUB_CATEGORY':
          query.andWhere('banner.subCategory = :id', { id });
          break;
        case 'SUB_SUB_CATEGORY':
          query.andWhere('banner.subSubCategory = :id', { id });
          break;
        case 'SUB_SUB_SUB_CATEGORY':
          query.andWhere('banner.subSubSubCategory = :id', { id });
          break;
        default:
          throw new BadRequestException('Invalid banner type.');
      }
    }

    if (is_active !== undefined) {
      query.andWhere('banner.is_active = :is_active', { is_active });
    }
    query.orderBy('banner.created_datetime', 'DESC');

    return await paginate(query, page, limit);
  }

  async updateCategoryBannerStatus(id: number, is_active: boolean) {
    const banner = await this.categoryBannerRepository.findOne({ where: { id } });
  
    if (!banner) {
      throw new BadRequestException(`No banner found with ID ${id}`);
    }
  
    banner.is_active = is_active;
    return await this.categoryBannerRepository.save(banner);
  }

  async updateCategoryBanner(banner_id: number, updateDto: Partial<CategoryBannerDto>) {
    const banner = await this.categoryBannerRepository.findOne({ where: { id: banner_id } });
  
    if (!banner) {
      throw new BadRequestException(`No banner found with ID ${banner_id}`);
    }
  
    // Update fields if provided
    if (updateDto.image !== undefined) banner.image = updateDto.image;
    if (updateDto.url !== undefined) banner.url = updateDto.url;
    if (updateDto.click_action !== undefined) banner.click_action = updateDto.click_action;
    if (updateDto.is_active !== undefined) banner.is_active = updateDto.is_active;
  
    return await this.categoryBannerRepository.save(banner);
  }
  
  async deleteCategoryBanner(banner_id: number) {
    const banner = await this.categoryBannerRepository.findOne({ where: { id: banner_id } });
  
    if (!banner) {
      throw new BadRequestException(`No banner found with ID ${banner_id}`);
    }
  
    await this.categoryBannerRepository.remove(banner);
    return `Banner with ID ${banner_id} has been deleted.`;
  }
}
