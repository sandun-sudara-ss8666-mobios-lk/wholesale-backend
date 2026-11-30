import { Shop } from 'src/shop/entities/shop.entity';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { applyPaginationAndSorting } from 'src/common/helpers/pagination.helper';
import { GenericFilter } from 'src/utils/generic.filter';
import { Brackets, Like, Repository } from 'typeorm';
import { CategoryDto } from './dto/category.dto';
import { Category } from './entities/category.entity';
import { instanceToPlain, plainToClass } from 'class-transformer';
import {Product} from "../product/entities/product.entity";
import { CategoryBanner } from 'src/category-banner/entities/category-banner.entity';
import { ExcelExportHelper } from 'src/common/helpers/common.helper';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(CategoryBanner)
    private readonly categoryBannerRepository: Repository<CategoryBanner>,
  ) {}

  async createCateory(categoryDto: CategoryDto): Promise<any> {
    if (!categoryDto.name) {
      throw new BadRequestException(`Category name is required`);
    }
    const slug = categoryDto.name.toLowerCase().replace(/\s+/g, '-');
    const existingCategory = await this.categoryRepository.findOne({
      where: { slug },
    });
    if (existingCategory) {
      throw new BadRequestException(
        `Category with name '${categoryDto.name}' already exists`,
      );
    }
    const category = this.categoryRepository.create({
      ...categoryDto,
      slug,
    });
    const savedCategory = await this.categoryRepository.save(category);

    // Handle banners if provided
    if (categoryDto.banners && categoryDto.banners.length > 0) {
      const banners = categoryDto.banners.map((bannerDto) => {
        return this.categoryBannerRepository.create({
          ...bannerDto,
          category: savedCategory,
        });
      });
      await this.categoryBannerRepository.save(banners);
    }
    return savedCategory;
  }

  async getPaginatedAllCategories(filter: GenericFilter) {
    const query = this.categoryRepository.createQueryBuilder('category')
    .leftJoinAndSelect('category.banners', 'banners') // Include banners
    .where('category.is_deleted = :is_deleted', { is_deleted: false });

    const options = {
      page: filter.page,
      limit: filter.limit,
      search: filter.search,
      sortBy: filter.sortBy ? `category.${filter.sortBy}` : undefined,
      order: filter.order,
      searchFields: ['category.name'],
    };

    const result = await applyPaginationAndSorting(query, options);

    return plainToClass(Category, result);
  }

  async exportCategoriesToExcel(filter: GenericFilter, res: any): Promise<void> {
    const query = this.categoryRepository
      .createQueryBuilder('category')
      .leftJoinAndSelect('category.banners', 'banners')
      .leftJoinAndSelect('category.subCategories', 'subCategories') // Include sub-categories
      .where('category.is_deleted = :isDeleted', { isDeleted: false });

    // Apply search
    if (filter.search) {
      const search = filter.search.toLowerCase();
      query.andWhere(
        new Brackets(qb => {
          qb.where('LOWER(category.name) LIKE :search', { search: `%${search}%` });
        }),
      );
    }

    // Apply sorting
    const sortBy = filter.sortBy ? `category.${filter.sortBy}` : 'category.id';
    const order = filter.order?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    query.orderBy(sortBy, order);

    const categories = await query.getMany();

    const headers = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Slug', key: 'slug', width: 30 },
      { header: 'Sub-Categories', key: 'sub_categories', width: 50 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Banner Count', key: 'banner_count', width: 20 },
    ];

    const data = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      sub_categories: cat.subCategories?.map(sub => sub.name).join(', ') || '',
      created_datetime: cat.created_datetime
        ? new Date(cat.created_datetime).toLocaleDateString('en-GB')
        : '',
      banner_count: cat.banners?.length || 0,
    }));

    const fileName = `category_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async updateCategory(id: number, categoryDto: CategoryDto): Promise<any> {
    const existingCategory = await this.categoryRepository.preload({
      id,
      ...categoryDto,
      slug: categoryDto.name
        ? categoryDto.name.toLowerCase().replace(/\s+/g, '-')
        : undefined,
    });

    if (!existingCategory || existingCategory.is_deleted) {
      throw new NotFoundException(`Category with ID ${id} not found.`);
    }

    return this.categoryRepository.save(existingCategory);
  }

  async deleteCategory(id: number): Promise<any> {
    // Find the existing category
    const category = await this.categoryRepository.findOne({
      where: { id, is_deleted: false },
    });

    // Check if category exists and is not already deleted
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found.`);
    }

    // Update is_deleted to true
    category.is_deleted = true;

    // Save the updated entity
    const deleteCat = await this.categoryRepository.save(category);

    return deleteCat.id;
  }

  async getCategoryById(id: number): Promise<Category> {
    // Step 1: Find the category with sub-categories
    const category = await this.categoryRepository.findOne({
      where: { id, is_deleted: false },
      relations: ['subCategories', 'banners'], // Load the related sub-categories
    });

    // Step 2: Throw an error if not found
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found.`);
    }

    // Step 3: Return the category with sub-categories
    return plainToClass(Category, category);
  }

  //get category by list
  async getCategoryList(vendorId: number, name?: string, district?: string[]): Promise<any[]> {
    const isDeleted = false;
    const nameNoSpace = name?.replace(/\s/g, '');
    const categoriesSet = new Map<number, any>();

    const fetchWithQuery = async (
      whereClause: string,
      params: any,
    ): Promise<Category[]> => {
      const qb = this.categoryRepository
        .createQueryBuilder('category')
        .leftJoinAndSelect('category.products', 'product')
        .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoin('shop.delivery_districts', 'shopDeliveryDistrict')
        .leftJoin('shopDeliveryDistrict.district', 'districtEntity')
        .leftJoinAndSelect('category.banners', 'banners')
        .where('category.is_deleted = :isDeleted', { isDeleted })
        .andWhere(whereClause, params);

      if (vendorId) {
        qb.andWhere('vendor.id = :vendorId', { vendorId });
      }

      if (district && district.length > 0) {
        qb.andWhere(
          '(districtEntity.id IN (:...districtIds) OR districtEntity.name = :islandWide)',
          { districtIds: district, islandWide: 'Island Wide' },
        );
      }
      return qb.select(['category']).distinct(true).getMany();
    };

    let orderedCategories: Category[] = [];

    if (name) {
      const categoryNameMatches = await fetchWithQuery(
        `(category.name LIKE :name OR REPLACE(category.name, ' ', '') LIKE :nameNoSpace)`,
        { name: `%${name}%`, nameNoSpace: `%${nameNoSpace}%` },
      );

      const productNameMatches = await fetchWithQuery(
        `(COALESCE(listing.title, product.name) LIKE :name OR REPLACE(COALESCE(listing.title, product.name), ' ', '') LIKE :nameNoSpace)`,
        { name: `%${name}%`, nameNoSpace: `%${nameNoSpace}%` },
      );

      const searchTagMatches = await fetchWithQuery(
        `product.search_tag LIKE :name`,
        { name: `%${name}%` },
      );

      orderedCategories = [...categoryNameMatches, ...productNameMatches, ...searchTagMatches];
    } else {
      // Fallback: Get all categories for the vendor
      const qb = this.categoryRepository
        .createQueryBuilder('category')
        .leftJoinAndSelect('category.products', 'product')
        .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoin('shop.delivery_districts', 'shopDeliveryDistrict')
        .leftJoin('shopDeliveryDistrict.district', 'districtEntity')
        .leftJoinAndSelect('category.banners', 'banners')
        .where('category.is_deleted = :isDeleted', { isDeleted });

      if (vendorId) {
        qb.andWhere('vendor.id = :vendorId', { vendorId });
      }

      if (district && district.length > 0) {
        qb.andWhere(
          '(districtEntity.id IN (:...districtIds) OR districtEntity.name = :islandWide)',
          { districtIds: district, islandWide: 'Island Wide' },
        );
      }

      orderedCategories = await qb.select(['category']).distinct(true).getMany();
    }

    const result: any[] = [];

    for (const category of orderedCategories) {
      if (categoriesSet.has(category.id)) continue;

      const query = this.productRepository
        .createQueryBuilder('product')
        .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoin('product.bundleProducts', 'bundleProduct')
        .leftJoin('bundleProduct.bundle_package_vendor', 'bpv')
        .leftJoin('bpv.bundlePackage', 'bundlePackage')
        .where('product.categoryId = :categoryId', { categoryId: category.id })
        .andWhere('product.is_deleted = false')
        .andWhere('product.is_approved = :approved', { approved: 'APPROVED' })
        .andWhere('product.status = 1')
        .andWhere('vendor.status = :status', { status: 'ACTIVE' })
        .andWhere('IFNULL(bundlePackage.is_hidden, "N") != :isHidden', { isHidden: 'Y' });

      if (vendorId) {
        query.andWhere('vendor.id = :vendorId', { vendorId });
      }

      const count = await query.getCount();

      const transformed = {
        ...instanceToPlain(category),
        is_products_available: count > 0 ? 'Y' : 'N',
      };

      categoriesSet.set(category.id, transformed);
      result.push(transformed);
    }

    return result;
  }
}
