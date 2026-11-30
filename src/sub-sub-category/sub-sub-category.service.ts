import { Shop } from 'src/shop/entities/shop.entity';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateSubSubCategoryDto } from './dto/create-sub-sub-category.dto';
import { UpdateSubSubCategoryDto } from './dto/update-sub-sub-category.dto';
import { SubSubCategory } from './entities/sub-sub-category.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { Brackets, Repository } from 'typeorm';
import { SubSubCategoryDto } from './dto/sub-sub-category.dto';
import { GenericFilter } from 'src/utils/generic.filter';
import { applyPaginationAndSorting } from 'src/common/helpers/pagination.helper';
import { plainToClass } from 'class-transformer';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';
import { ExcelExportHelper } from 'src/common/helpers/common.helper';

@Injectable()
export class SubSubCategoryService {
  constructor(
    @InjectRepository(SubSubCategory)
    private readonly subSubCategoryRepository: Repository<SubSubCategory>,
    @InjectRepository(SubCategory)
    private readonly subCategoryRepository: Repository<SubCategory>,
    @InjectRepository(CategoryBanner)
    private readonly categoryBannerRepository: Repository<CategoryBanner>,
  ) {}

  async createSubSubCategory(
    subSubCategoryDto: SubSubCategoryDto,
  ): Promise<SubSubCategory> {
    const { sub_category_id } = subSubCategoryDto;
    if (!sub_category_id) {
      throw new BadRequestException(`Sub Category is required`);
    }
    if (!subSubCategoryDto.name) {
      throw new BadRequestException(`Sub Sub Category name is required`);
    }
    const slug = subSubCategoryDto.name.toLowerCase().replace(/\s+/g, '-');
    const subCategory = await this.subCategoryRepository.findOne({
      where: { id: sub_category_id },
    });
    if (!subCategory) {
      throw new NotFoundException(`Sub Category is not found`);
    }
    // const existingSubSubCategory = await this.subSubCategoryRepository.findOne({ where: { slug } });
    // if (existingSubSubCategory) {
    //   throw new BadRequestException(`Sub Sub Category with name '${subSubCategoryDto.name}' already exists`);
    // }
    const subSubCategory = this.subSubCategoryRepository.create({
      ...subSubCategoryDto,
      slug,
      subCategory: subCategory,
    });
    const savedSubSubCategory = await this.subSubCategoryRepository.save(subSubCategory);

    // Handle banners if provided
    if (subSubCategoryDto.banners && subSubCategoryDto.banners.length > 0) {
      const banners = subSubCategoryDto.banners.map((bannerDto) =>
        this.categoryBannerRepository.create({
          ...bannerDto,
          subSubCategory: savedSubSubCategory,
        }),
      );
      await this.categoryBannerRepository.save(banners);
    }

    return savedSubSubCategory;
  }

  async getPaginatedAllSubSubCategories(filter: GenericFilter) {
    const query = this.subSubCategoryRepository.createQueryBuilder('sub_sub_category')
      .leftJoinAndSelect('sub_sub_category.subCategory', 'sub_category')
      .leftJoinAndSelect('sub_category.category', 'category')
      .leftJoinAndSelect('sub_sub_category.banners', 'banners')
      .where('sub_sub_category.is_deleted = :is_deleted', { is_deleted: false });

    const options = {
      page: filter.page,
      limit: filter.limit,
      search: filter.search,
      sortBy: filter.sortBy ? `sub_sub_category.${filter.sortBy}` : undefined,
      order: filter.order,
      searchFields: [
        'sub_sub_category.name'
      ],
    };

    const result = await applyPaginationAndSorting(query, options);

    // Format the result to include only the necessary fields
    const formattedResult = result.data.map((item) => {
      const subCategory = item.subCategory;
      const category = subCategory?.category;
      return {
        ...item,
        subCategory: {
          id: subCategory.id,
          name: subCategory.name,
          category: category ? { id: category.id, name: category.name } : null,
        },
      };
    });

    return formattedResult;
  }

  async exportSubSubCategoriesToExcel(filter: GenericFilter, res: any): Promise<void> {
    const query = this.subSubCategoryRepository
      .createQueryBuilder('subSubCategory')
      .leftJoinAndSelect('subSubCategory.subCategory', 'subCategory')
      .leftJoinAndSelect('subCategory.category', 'category')
      .leftJoinAndSelect('subSubCategory.subSubSubCategories', 'subSubSubCategories')
      .leftJoinAndSelect('subSubCategory.banners', 'banners')
      .where('subSubCategory.is_deleted = :isDeleted', { isDeleted: false });

    // Apply search
    if (filter.search) {
      const search = filter.search.toLowerCase();
      query.andWhere(
        new Brackets(qb => {
          qb.where('LOWER(subSubCategory.name) LIKE :search', { search: `%${search}%` });
        }),
      );
    }

    // Apply sorting
    const sortBy = filter.sortBy ? `subSubCategory.${filter.sortBy}` : 'subSubCategory.id';
    const order = filter.order?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    query.orderBy(sortBy, order);

    const subSubCategories = await query.getMany();

    const headers = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Slug', key: 'slug', width: 30 },
      { header: 'Category', key: 'category_name', width: 30 },
      { header: 'Sub Category', key: 'sub_category_name', width: 30 },
      { header: 'Sub Sub-Sub Categories', key: 'sub_sub_sub_categories', width: 50 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Banner Count', key: 'banner_count', width: 20 },
    ];

    const data = subSubCategories.map((ssc) => ({
      id: ssc.id,
      name: ssc.name,
      slug: ssc.slug,
      category_name: ssc.subCategory?.category?.name || '',
      sub_category_name: ssc.subCategory?.name || '',
      sub_sub_sub_categories: ssc.subSubSubCategories?.map(sssc => sssc.name).join(', ') || '',
      created_datetime: ssc.created_datetime
        ? new Date(ssc.created_datetime).toLocaleDateString('en-GB')
        : '',
      banner_count: ssc.banners?.length || 0,
    }));

    const fileName = `sub_sub_category_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async updateSubSubCategory(
    id: number,
    subSubCategoryDto: SubSubCategoryDto,
  ): Promise<SubSubCategory> {
    const subSubCategory = await this.subSubCategoryRepository.preload({
      id,
      ...subSubCategoryDto,
      slug: subSubCategoryDto.name
        ? subSubCategoryDto.name.toLowerCase().replace(/\s+/g, '-')
        : undefined,
    });

    if (!subSubCategory || subSubCategory.is_deleted)
      throw new NotFoundException(`Sub-Sub-Category with ID ${id} not found`);

    if (subSubCategoryDto.sub_category_id) {
      const subCategory = await this.subCategoryRepository.findOne({
        where: { id: subSubCategoryDto.sub_category_id },
      });
      if (!subCategory) throw new NotFoundException(`Sub Category not found`);
      subSubCategory.subCategory = subCategory;
    }

    return await this.subSubCategoryRepository.save(subSubCategory);
  }

  async deleteSubSubCategory(id: number): Promise<number> {
    // Step 1: Find the existing sub-sub-category
    const subSubCategory = await this.subSubCategoryRepository.findOne({
      where: { id, is_deleted: false },
    });


    // Step 2: Check if sub-sub-category exists and is not already deleted
    if (!subSubCategory) {
      throw new NotFoundException(`Sub-sub-category with ID ${id} not found.`);
    }

    // Step 3: Update is_deleted to true
    subSubCategory.is_deleted = true;

    // Step 4: Save the updated entity
    const deletedSubSubCategory =
      await this.subSubCategoryRepository.save(subSubCategory);

    return deletedSubSubCategory.id; // Return the ID of the deleted sub-sub-category
  }

  async getSubSubCategoriesByCategoryId(
    sub_category_id: number,
    vendor_id?: number,
  ): Promise<SubSubCategory[]> {
    const subCategory = await this.subCategoryRepository.findOne({
      where: { id: sub_category_id, is_deleted: false },
    });

    if (!subCategory) {
      throw new NotFoundException(`Sub Category with ID ${sub_category_id} not found.`);
    }

    const query = this.subSubCategoryRepository
      .createQueryBuilder('ssc')
      .leftJoinAndSelect('ssc.banners', 'banners')
      .leftJoin('ssc.subCategory', 'subCategory')
      .where('subCategory.id = :subCategoryId', { subCategoryId: sub_category_id })
      .andWhere('ssc.is_deleted = false');

    if (vendor_id) {
      query
        .innerJoin('ssc.products', 'product')
        .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
        .andWhere('shop.vendor = :vendorId', { vendorId: vendor_id })
        .andWhere('product.is_deleted = false');
    }

    const subSubCategories = await query.getMany();
    return subSubCategories;
  }

  create(createSubSubCategoryDto: CreateSubSubCategoryDto) {
    return 'This action adds a new subSubCategory';
  }

  findAll() {
    return `This action returns all subSubCategory`;
  }

  findOne(id: number) {
    return `This action returns a #${id} subSubCategory`;
  }

  update(id: number, updateSubSubCategoryDto: UpdateSubSubCategoryDto) {
    return `This action updates a #${id} subSubCategory`;
  }

  remove(id: number) {
    return `This action removes a #${id} subSubCategory`;
  }
}
