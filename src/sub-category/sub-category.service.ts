import { Shop } from 'src/shop/entities/shop.entity';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateSubCategoryDto } from './dto/create-sub-category.dto';
import { UpdateSubCategoryDto } from './dto/update-sub-category.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { SubCategory } from './entities/sub-category.entity';
import { Brackets, Repository } from 'typeorm';
import { Category } from 'src/category/entities/category.entity';
import { SubCategoryDto } from './dto/sub-category.dto';
import { GenericFilter } from 'src/utils/generic.filter';
import { applyPaginationAndSorting } from 'src/common/helpers/pagination.helper';
import { plainToClass } from 'class-transformer';
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';
import { ExcelExportHelper } from 'src/common/helpers/common.helper';

@Injectable()
export class SubCategoryService {
  constructor(
    @InjectRepository(SubCategory)
    private readonly subCategoryRepository: Repository<SubCategory>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(CategoryBanner)
    private readonly categoryBannerRepository: Repository<CategoryBanner>,
  ) {}

  async createSubCategory(
    subCategoryDto: SubCategoryDto,
  ): Promise<SubCategory> {
    const { category_id } = subCategoryDto;
    if (!category_id) {
      throw new BadRequestException(`Category is required`);
    }
    if (!subCategoryDto.name) {
      throw new BadRequestException(`Sub Category name is required`);
    }
    const slug = subCategoryDto.name.toLowerCase().replace(/\s+/g, '-');
    const category = await this.categoryRepository.findOne({
      where: { id: category_id },
    });
    if (!category) {
      throw new NotFoundException(`Category is not found`);
    }
    // const existingSubCategory = await this.subCategoryRepository.findOne({ where: { slug } });
    // if (existingSubCategory) {
    //   throw new BadRequestException(`Sub Category with name '${subCategoryDto.name}' already exists`);
    // }
    const subCategory = this.subCategoryRepository.create({
      ...subCategoryDto,
      slug,
      category: category,
    });
    const savedSubCategory = await this.subCategoryRepository.save(subCategory);

    // Handle banners if provided
    if (subCategoryDto.banners && subCategoryDto.banners.length > 0) {
      const banners = subCategoryDto.banners.map((bannerDto) => {
        return this.categoryBannerRepository.create({
          ...bannerDto,
          subCategory: savedSubCategory,
        });
      });
      await this.categoryBannerRepository.save(banners);
    }

    return savedSubCategory;
  }

  async getPaginatedAllSubCategories(filter: GenericFilter) {
    const query = this.subCategoryRepository.createQueryBuilder('sub_category')
      .leftJoinAndSelect('sub_category.category', 'category')
      .leftJoinAndSelect('sub_category.banners', 'banners')
      .where('sub_category.is_deleted = :is_deleted', { is_deleted: false });

    const options = {
      page: filter.page,
      limit: filter.limit,
      search: filter.search,
      sortBy: filter.sortBy ? `sub_category.${filter.sortBy}` : undefined,
      order: filter.order,
      searchFields: ['sub_category.name'],
    };

    const result = await applyPaginationAndSorting(query, options);
    // in the result sent only category name in category object
    const formattedResult = result.data.map((item) => {
      const category = item.category;
      return {
        ...item,
        category: {
          id: category.id,
          name: category.name,
        },
      };
    });

    return formattedResult;
  }

  async exportSubCategoriesToExcel(filter: GenericFilter, res: any): Promise<void> {
    const query = this.subCategoryRepository
      .createQueryBuilder('subCategory')
      .leftJoinAndSelect('subCategory.category', 'category')
      .leftJoinAndSelect('subCategory.subSubCategories', 'subSubCategories')
      .leftJoinAndSelect('subCategory.banners', 'banners')
      .where('subCategory.is_deleted = :isDeleted', { isDeleted: false });

    // Apply search
    if (filter.search) {
      const search = filter.search.toLowerCase();
      query.andWhere(
        new Brackets(qb => {
          qb.where('LOWER(subCategory.name) LIKE :search', { search: `%${search}%` });
        }),
      );
    }

    // Apply sorting
    const sortBy = filter.sortBy ? `subCategory.${filter.sortBy}` : 'subCategory.id';
    const order = filter.order?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    query.orderBy(sortBy, order);

    const subCategories = await query.getMany();

    const headers = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Slug', key: 'slug', width: 30 },
      { header: 'Category', key: 'category_name', width: 30 },
      { header: 'Sub Sub-Categories', key: 'sub_sub_categories', width: 50 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Banner Count', key: 'banner_count', width: 20 },
    ];

    const data = subCategories.map((subCat) => ({
      id: subCat.id,
      name: subCat.name,
      slug: subCat.slug,
      category_name: subCat.category?.name || '',
      sub_sub_categories: subCat.subSubCategories?.map(ssc => ssc.name).join(', ') || '',
      created_datetime: subCat.created_datetime
        ? new Date(subCat.created_datetime).toLocaleDateString('en-GB')
        : '',
      banner_count: subCat.banners?.length || 0,
    }));

    const fileName = `sub_category_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async updateSubCategory(
    id: number,
    subCategoryDto: SubCategoryDto,
  ): Promise<SubCategory> {
    // Step 1: Preload and merge updated fields
    const existingSubCategory = await this.subCategoryRepository.preload({
      id,
      ...subCategoryDto,
      slug: subCategoryDto.name
        ? subCategoryDto.name.toLowerCase().replace(/\s+/g, '-')
        : undefined,
    });

    if (!existingSubCategory || existingSubCategory.is_deleted) {
      throw new NotFoundException(`Sub-category with ID ${id} not found.`);
    }

    // Step 2: Update associated category if `category_id` is provided
    if (subCategoryDto.category_id) {
      const category = await this.categoryRepository.findOne({
        where: { id: subCategoryDto.category_id },
      });

      if (!category) {
        throw new NotFoundException(
          `Category with ID ${subCategoryDto.category_id} not found.`,
        );
      }

      // Assign new category to the sub-category
      existingSubCategory.category = category;
    }

    // Step 3: Save and return the updated sub-category
    return this.subCategoryRepository.save(existingSubCategory);
  }

  async deleteSubCategory(id: number): Promise<number> {
    // Step 1: Find the existing sub-category
    const subCategory = await this.subCategoryRepository.findOne({
      where: { id, is_deleted: false },
    });


    // Step 2: Check if sub-category exists and is not already deleted
    if (!subCategory) {
      throw new NotFoundException(`Sub-category with ID ${id} not found.`);
    }

    // Step 3: Update is_deleted to true
    subCategory.is_deleted = true;

    // Step 4: Save the updated entity
    const deletedSubCategory =
      await this.subCategoryRepository.save(subCategory);

    return deletedSubCategory.id; // Return the ID of the deleted sub-category
  }

  async getSubCategoryById(id: number): Promise<any> {
    // Step 1: Find the SubCategory with Category and SubSubCategories
    const subCategory = await this.subCategoryRepository.findOne({
      where: { id, is_deleted: false },
      relations: ['category', 'subSubCategories', 'banners'], // Load related Category and SubSubCategories
    });

    // Step 2: Throw an error if not found
    if (!subCategory) {
      throw new NotFoundException(`Sub-category with ID ${id} not found.`);
    }

    // Step 3: Return the SubCategory with its relations
    return plainToClass(SubCategoryDto, subCategory);
  }

  async getSubCategoriesByCategoryId(
    category_id: number,
    vendor_id?: number
  ): Promise<SubCategory[]> {
    // Step 1: Check if the category exists
    const category = await this.categoryRepository.findOne({
      where: { id: category_id, is_deleted: false },
    });
  
    if (!category) {
      throw new NotFoundException(`Category with ID ${category_id} not found.`);
    }
  
    // Step 2: Use query builder to join vendor-related tables if vendor_id is provided
    const query = this.subCategoryRepository
      .createQueryBuilder('subCategory')
      .leftJoinAndSelect('subCategory.banners', 'banners')
      .where('subCategory.category = :category_id', { category_id })
      .andWhere('subCategory.is_deleted = false');
  
    if (vendor_id) {
      query
        .innerJoin('subCategory.products', 'product') // if you have a relation `subCategory.products`
        .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
        .innerJoin('shop.vendor', 'vendor')
        .andWhere('vendor.id = :vendor_id', { vendor_id });
    }
  
    return query.getMany();
  }

  create(createSubCategoryDto: CreateSubCategoryDto) {
    return 'This action adds a new subCategory';
  }

  findAll() {
    return `This action returns all subCategory`;
  }

  findOne(id: number) {
    return `This action returns a #${id} subCategory`;
  }

  update(id: number, updateSubCategoryDto: UpdateSubCategoryDto) {
    return `This action updates a #${id} subCategory`;
  }

  remove(id: number) {
    return `This action removes a #${id} subCategory`;
  }
}
