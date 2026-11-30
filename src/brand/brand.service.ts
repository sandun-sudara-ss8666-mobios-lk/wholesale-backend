import { Shop } from 'src/shop/entities/shop.entity';
import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Brand } from './entities/brand.entity';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import { plainToClass } from 'class-transformer';
import { ExcelExportHelper, paginate } from 'src/common/helpers/common.helper';

@Injectable()
export class BrandService {
  constructor(
    @InjectRepository(Brand)
    private readonly brandRepository: Repository<Brand>,
  ) {}

  async create(createBrandDto: CreateBrandDto): Promise<Brand> {
    try {
      const brand = this.brandRepository.create(createBrandDto);
      return await this.brandRepository.save(brand);
    } catch (error) {
      console.error('Error creating brand:', error);
      throw new BadRequestException('Error creating brand');
    }
  }

  async findAll(vendorId?: number): Promise<any> {
    const query = this.brandRepository
      .createQueryBuilder('brand')
      .where('brand.is_deleted = false')
      .andWhere('brand.status = 1');

    if (vendorId) {
      query
        .innerJoin('brand.products', 'product')
        .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
        .innerJoin('shop.vendor', 'vendor')
        .andWhere('vendor.id = :vendorId', { vendorId })
        .andWhere('product.is_deleted = false')
        .distinct(true);
    }

    query.orderBy('brand.name', 'ASC');

    const brands = await query.getMany();

    return plainToClass(Brand, brands);
  }

  async getPaginatedBrands(filterParams: { limit: number; page: number; name: string }) {
    const { limit, page, name } = filterParams;
    const query = this.brandRepository.createQueryBuilder('brand');
    // Filter by name if provided
    if (name) {
      query.andWhere('brand.name LIKE :name', { name: `%${name}%` });
    }
    query.andWhere('brand.is_deleted = false');
    return paginate(query, page, limit);
  }

  async exportBrandsToExcel(filterParams: { name?: string }, res: any) {
    const { name } = filterParams;
    const query = this.brandRepository.createQueryBuilder('brand');
    // Filter by name if provided
    if (name) {
      query.andWhere('brand.name LIKE :name', { name: `%${name}%` });
    }
    query.andWhere('brand.is_deleted = false');
    const brands = await query.getMany();

    const headers = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Total Products', key: 'total_products', width: 20 },
      { header: 'Total Orders', key: 'total_orders', width: 20 },
      { header: 'Status', key: 'status', width: 20 },
    ];

    const data = brands.map((brand) => ({
      id: brand.id,
      created_datetime: brand.created_datetime
        ? new Date(brand.created_datetime).toLocaleDateString('en-GB')
        : '',
      name: brand.name,
      total_products: brand.total_products || '',
      total_orders: brand.total_orders || '',
      status: brand.status == 1 ? 'Active' : 'Inactive',
    }));

    const fileName = `brand_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;

    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async findOne(id: number): Promise<Brand> {
    try {
      return await this.brandRepository.findOne({ where: { id } });
    } catch (error) {
      console.error('Error fetching brand:', error);
      throw new BadRequestException('Error fetching brand');
    }
  }

  async update(id: number, createBrandDto: CreateBrandDto): Promise<Brand> {
    const brand = await this.findOne(id);
    if (!brand || brand.is_deleted) {
      throw new BadRequestException('Brand not found');
    }
    Object.assign(brand, createBrandDto);
    return await this.brandRepository.save(brand);
  }

  // update is_deleted to true
  async remove(id: number): Promise<any> {
    const brand = await this.findOne(id);
    if (!brand || brand.is_deleted) {
      throw new BadRequestException('Brand not found');
    }
    brand.is_deleted = true;
    await this.brandRepository.save(brand);
    return brand.id;
  }
}
