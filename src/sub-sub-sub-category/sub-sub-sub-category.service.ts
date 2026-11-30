import { Shop } from 'src/shop/entities/shop.entity';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SubSubSubCategoryDto } from './dto/sub-sub-sub-category.dto';
import { SubSubSubCategory } from './entities/sub-sub-sub-category.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { SubSubCategory } from 'src/sub-sub-category/entities/sub-sub-category.entity';
import { GenericFilter } from 'src/utils/generic.filter';
import { applyPaginationAndSorting } from 'src/common/helpers/pagination.helper';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';
import { ExcelExportHelper } from 'src/common/helpers/common.helper';

@Injectable()
export class SubSubSubCategoryService {
  constructor(
    @InjectRepository(SubSubSubCategory)
    private readonly subSubSubCategoryRepository: Repository<SubSubSubCategory>,
    @InjectRepository(SubSubCategory)
    private readonly subSubCategoryRepository: Repository<SubSubCategory>,
    @InjectRepository(CategoryBanner)
    private readonly categoryBannerRepository: Repository<CategoryBanner>,
  ) {}

  async createSubSubSubCategory(
    subSubSubCategoryDto: SubSubSubCategoryDto,
  ): Promise<SubSubSubCategory> {
    const { sub_sub_category_id } = subSubSubCategoryDto;
    if (!sub_sub_category_id) {
      throw new BadRequestException(`Sub Sub Category is required`);
    }
    if (!subSubSubCategoryDto.name) {
      throw new BadRequestException(`Sub Sub Sub Category name is required`);
    }
    const slug = subSubSubCategoryDto.name.toLowerCase().replace(/\s+/g, '-');
    const subSubCategory = await this.subSubCategoryRepository.findOne({
      where: { id: sub_sub_category_id },
    });
    if (!subSubCategory) {
      throw new NotFoundException(`Sub Sub Category is not found`);
    }
    // const existingSubSubSubCategory = await this.subSubSubCategoryRepository.findOne({ where: { slug } });
    // if (existingSubSubSubCategory) {
    //   throw new BadRequestException(`Sub Sub Sub Category with name '${subSubSubCategoryDto.name}' already exists`);
    // }
    const subSubSubCategory = this.subSubSubCategoryRepository.create({
      ...subSubSubCategoryDto,
      slug,
      subSubCategory: subSubCategory,
    });
    const savedSubSubSubCategory = await this.subSubSubCategoryRepository.save(subSubSubCategory);

    // Handle banners if provided
    if (subSubSubCategoryDto.banners && subSubSubCategoryDto.banners.length > 0) {
      const banners = subSubSubCategoryDto.banners.map((bannerDto) =>
        this.categoryBannerRepository.create({
          ...bannerDto,
          subSubSubCategory: savedSubSubSubCategory,
        }),
      );
      await this.categoryBannerRepository.save(banners);
    }

    return savedSubSubSubCategory;
  }

  async getPaginatedAllSubSubSubCategories(filter: GenericFilter) {
    const query = this.subSubSubCategoryRepository.createQueryBuilder('sub_sub_sub_category')
      .leftJoinAndSelect('sub_sub_sub_category.subSubCategory', 'sub_sub_category')
      .leftJoinAndSelect('sub_sub_category.subCategory', 'sub_category')
      .leftJoinAndSelect('sub_category.category', 'category')
      .leftJoinAndSelect('sub_sub_sub_category.banners', 'banners')
      .where('sub_sub_sub_category.is_deleted = :is_deleted', { is_deleted: false });
  
    const options = {
      page: filter.page,
      limit: filter.limit,
      search: filter.search,
      sortBy: filter.sortBy ? `sub_sub_sub_category.${filter.sortBy}` : undefined,
      order: filter.order,
      searchFields: [
        'sub_sub_sub_category.name',
        'sub_sub_category.name',
        'sub_category.name',
        'category.name',
      ],
    };
  
    const result = await applyPaginationAndSorting(query, options);
  
    // Format the result to include nested categories
    const formattedResult = result.data.map((item) => {
      const subSubCategory = item.subSubCategory;
      const subCategory = subSubCategory?.subCategory;
      const category = subCategory?.category;
  
      return {
        ...item,
        subSubCategory: {
          id: subSubCategory.id,
          name: subSubCategory.name,
          subCategory: subCategory
            ? {
                id: subCategory.id,
                name: subCategory.name,
                category: category
                  ? { id: category.id, name: category.name }
                  : null,
              }
            : null,
        },
      };
    });
  
    return formattedResult;
  }

  async exportSubSubSubCategoriesToExcel(filter: GenericFilter, res: any): Promise<void> {
    const query = this.subSubSubCategoryRepository
      .createQueryBuilder('subSubSubCategory')
      .leftJoinAndSelect('subSubSubCategory.subSubCategory', 'subSubCategory')
      .leftJoinAndSelect('subSubCategory.subCategory', 'subCategory')
      .leftJoinAndSelect('subCategory.category', 'category')
      .leftJoinAndSelect('subSubSubCategory.banners', 'banners')
      .where('subSubSubCategory.is_deleted = :isDeleted', { isDeleted: false });

    // Apply search
    if (filter.search) {
      const search = filter.search.toLowerCase();
      query.andWhere(
        new Brackets(qb => {
          qb.where('LOWER(subSubSubCategory.name) LIKE :search', { search: `%${search}%` });
        }),
      );
    }

    // Apply sorting
    const sortBy = filter.sortBy ? `subSubSubCategory.${filter.sortBy}` : 'subSubSubCategory.id';
    const order = filter.order?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    query.orderBy(sortBy, order);

    const subSubSubCategories = await query.getMany();

    const headers = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Slug', key: 'slug', width: 30 },
      { header: 'Category', key: 'category_name', width: 30 },
      { header: 'Sub Category', key: 'sub_category_name', width: 30 },
      { header: 'Sub Sub Category', key: 'sub_sub_category_name', width: 30 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Banner Count', key: 'banner_count', width: 20 },
    ];

    const data = subSubSubCategories.map((item) => ({
      id: item.id,
      name: item.name,
      slug: item.slug,
      category_name: item.subSubCategory?.subCategory?.category?.name || '',
      sub_category_name: item.subSubCategory?.subCategory?.name || '',
      sub_sub_category_name: item.subSubCategory?.name || '',
      created_datetime: item.created_datetime
        ? new Date(item.created_datetime).toLocaleDateString('en-GB')
        : '',
      banner_count: item.banners?.length || 0,
    }));

    const fileName = `sub_sub_sub_category_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async deleteSubSubSubCategory(id: number): Promise<number> {
    const subSubSubCategory = await this.subSubSubCategoryRepository.findOne({
      where: { id, is_deleted: false },
    });

    if (!subSubSubCategory) {
      throw new NotFoundException(`Sub-sub-sub-category with ID ${id} not found.`);
    }

    subSubSubCategory.is_deleted = true;
    const deletedSubSubSubCategory =
      await this.subSubSubCategoryRepository.save(subSubSubCategory);

    return deletedSubSubSubCategory.id;
  }

  async updateSubSubSubCategory(
    id: number,
    subSubSubCategoryDto: SubSubSubCategoryDto,
  ): Promise<SubSubSubCategory> {
    const subSubSubCategory = await this.subSubSubCategoryRepository.preload({
      id,
      ...subSubSubCategoryDto,
      slug: subSubSubCategoryDto.name
        ? subSubSubCategoryDto.name.toLowerCase().replace(/\s+/g, '-')
        : undefined,
    });

    if (!subSubSubCategory || subSubSubCategory.is_deleted)
      throw new NotFoundException(`Sub-Sub-Sub-Category with ID ${id} not found`);

    if (subSubSubCategoryDto.sub_sub_category_id) {
      const subSubCategory = await this.subSubCategoryRepository.findOne({
        where: { id: subSubSubCategoryDto.sub_sub_category_id },
      });
      if (!subSubCategory) throw new NotFoundException(`Sub Sub Category not found`);
      subSubSubCategory.subSubCategory = subSubCategory;
    }

    return await this.subSubSubCategoryRepository.save(subSubSubCategory);
  }

  async getSubSubSubCategoriesBySubSubCategoryId(
    sub_sub_category_id: number,
    vendor_id?: number,
  ): Promise<SubSubSubCategory[]> {
    if (!sub_sub_category_id) {
      throw new BadRequestException(`Sub Sub Category ID is required`);
    }

    const subSubCategory = await this.subSubCategoryRepository.findOne({
      where: { id: sub_sub_category_id, is_deleted: false },
    });

    if (!subSubCategory) {
      throw new NotFoundException(
        `Sub Sub Category with ID ${sub_sub_category_id} not found.`,
      );
    }

    const query = this.subSubSubCategoryRepository
      .createQueryBuilder('sssc')
      .leftJoinAndSelect('sssc.banners', 'banners')
      .leftJoin('sssc.subSubCategory', 'ssc')
      .where('ssc.id = :subSubCategoryId', { subSubCategoryId: sub_sub_category_id })
      .andWhere('sssc.is_deleted = false');

    if (vendor_id) {
      query
        .innerJoin('sssc.products', 'product')
        .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
        .andWhere('shop.vendor = :vendorId', { vendorId: vendor_id })
        .andWhere('product.is_deleted = false');
    }

    return await query.getMany();
  }
}