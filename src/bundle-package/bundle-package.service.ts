import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateBundlePackageDto } from './dto/create-bundle-package.dto';
import { UpdateBundlePackageDto } from './dto/update-bundle-package.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { BundlePackage } from './entities/bundle-package.entity';
import { Repository } from 'typeorm';
import { plainToClass } from 'class-transformer';
import { validateParams } from 'src/common/helpers/validator.helper';
import { ExcelExportHelper, paginate } from 'src/common/helpers/common.helper';
import { BundlePackageDto } from './dto/bundle-package.dto';
import { BOOLEAN_TYPE, BUNDLE_TYPE } from 'src/utils/types';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import * as moment from 'moment';

@Injectable()
export class BundlePackageService {
  constructor(
    @InjectRepository(BundlePackage)
    private bundlePackageRepository: Repository<BundlePackage>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(BundleBanner)
    private readonly bundleBannerRepository: Repository<BundleBanner>,
    @InjectRepository(BundleProduct)
    private readonly bundleProductRepository: Repository<BundleProduct>,
    @InjectRepository(BundlePackageVendor)
    private readonly bundlePackageVendorRepository: Repository<BundlePackageVendor>,
  ) {}
  
  async createBundlePackage(createBundlePackageDto: CreateBundlePackageDto): Promise<BundlePackage> {
          const bundlePackage = new BundlePackage();
  
          bundlePackage.product_count = createBundlePackageDto.product_count;
          bundlePackage.service_count = createBundlePackageDto.service_count;
          bundlePackage.feature_product_count = createBundlePackageDto.feature_product_count;
          bundlePackage.price = createBundlePackageDto.price;
          bundlePackage.bundle_package_name = createBundlePackageDto.bundle_package_name;
          bundlePackage.banner_count = createBundlePackageDto.banner_count;
        //   bundlePackage.is_quotation_enabled = createBundlePackageDto.is_quotation_enabled;
        //   bundlePackage.is_store_enabled = createBundlePackageDto.is_store_enabled;
          bundlePackage.bundle_package_days = createBundlePackageDto.bundle_package_days;
          bundlePackage.package_color = createBundlePackageDto.package_color;
  
          // Save the bundlePackage itself
          await this.bundlePackageRepository.save(bundlePackage);
          return plainToClass(BundlePackage, bundlePackage);
      }
    async updateBundlePackage(createBundlePackageDto: CreateBundlePackageDto): Promise<BundlePackage> {
        // Find the bundle package by ID
        const bundlePackage = await this.bundlePackageRepository.findOne({ where: { id: createBundlePackageDto.id } });
          bundlePackage.product_count = createBundlePackageDto.product_count;
          bundlePackage.service_count = createBundlePackageDto.service_count;
          bundlePackage.feature_product_count = createBundlePackageDto.feature_product_count;
          bundlePackage.price = createBundlePackageDto.price;
          bundlePackage.bundle_package_name = createBundlePackageDto.bundle_package_name;
          bundlePackage.banner_count = createBundlePackageDto.banner_count;
        //   bundlePackage.is_quotation_enabled = createBundlePackageDto.is_quotation_enabled;
        //   bundlePackage.is_store_enabled = createBundlePackageDto.is_store_enabled;
          bundlePackage.bundle_package_days = createBundlePackageDto.bundle_package_days;
          bundlePackage.package_color = createBundlePackageDto.package_color;
  
        // Save the updated bundle Package
        const updatedBundlePackage = await this.bundlePackageRepository.save(bundlePackage);
        return plainToClass(BundlePackage, updatedBundlePackage);
  
      }
      async listBundlePackage(bundlePackageDto: BundlePackageDto): Promise<any> {
        const { name, page, limit } = bundlePackageDto;
  
        // Validate required parameters
        validateParams(bundlePackageDto, ['limit', 'page']);
  
        const query = this.bundlePackageRepository.createQueryBuilder('bundle_package');

        if (name) {
          query.andWhere('LOWER(bundle_package.bundle_package_name) LIKE :name', {
            name: `%${name.toLowerCase()}%`,
          });
        }
  
        query.orderBy('bundle_package.created_datetime', 'DESC');
  
        // Pagination
        return paginate(query, page, limit);
      }

      async exportBundlesToExcel(bundlePackageDto: BundlePackageDto, res: any): Promise<any> {
        const { name } = bundlePackageDto;
  
        const query = this.bundlePackageRepository.createQueryBuilder('bundle_package');

        if (name) {
          query.andWhere('LOWER(bundle_package.bundle_package_name) LIKE :name', {
            name: `%${name.toLowerCase()}%`,
          });
        }

        query.orderBy('bundle_package.created_datetime', 'DESC');

        const bundles = await query.getMany();

        const headers = [
          { header: 'ID', key: 'id', width: 10 },
          { header: 'Created Date', key: 'created_date', width: 20 },
          { header: 'Bundle Name', key: 'bundle_name', width: 30 },
          { header: 'Product Count', key: 'product_count', width: 20 },
          { header: 'Service Count', key: 'service_count', width: 20 },
          { header: 'Featured Product Count', key: 'feature_product_count', width: 25 },
          { header: 'Banner Count', key: 'banner_count', width: 20 },
          { header: 'Price (LKR)', key: 'price', width: 20 },
          { header: 'Valid Days', key: 'bundle_package_days', width: 20 },
          { header: 'Package Color', key: 'package_color', width: 20 },
        ];

        const data = bundles.map((bundle) => ({
          id: bundle.id,
          created_date: bundle.created_datetime
            ? moment(bundle.created_datetime).format('DD/MM/YYYY')
            : '',
          bundle_name: bundle.bundle_package_name,
          product_count: bundle.product_count,
          service_count: bundle.service_count,
          feature_product_count: bundle.feature_product_count,
          banner_count: bundle.banner_count,
          price: bundle.price,
          bundle_package_days: bundle.bundle_package_days,
          package_color: bundle.package_color,
        }));

        const fileName = `bundle_packages_${new Date().toISOString().replace(/[:.]/g, '-')}`;
        await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
      }

      async getAvailableBundles(vendor_id: number, type: BUNDLE_TYPE): Promise<any[]> {
        if (!vendor_id || !type) {
          throw new BadRequestException('Vendor ID and Type are required.');
        }
      
        const vendor = await this.vendorRepository.findOne({
          where: { id: vendor_id },
        });
      
        if (!vendor) {
          throw new NotFoundException('Vendor not found.');
        }
      
        // Get all bundle_package_vendor rows for this vendor
        const allRelations = await this.bundlePackageVendorRepository.find({
          where: { vendor: { id: vendor.id } },
          relations: ['bundlePackage'],
        });

        const bundleVendorRelations = allRelations.filter(relation => !relation.isExpired);
      
        const availableBundles = await Promise.all(
          bundleVendorRelations.map(async (relation) => {
            const bundle = relation.bundlePackage;
            const bundlePackageVendorId = relation.id;

            if (bundle.is_hidden === 'Y') {
              return null;
            }
      
            let usedCount: number;
            let totalCount: number;
      
            if (type === BUNDLE_TYPE.BANNER) {
              usedCount = await this.bundleBannerRepository.count({
                where: {
                  bundle_package_vendor: { id: bundlePackageVendorId },
                  is_expired: BOOLEAN_TYPE.N,
                },
              });
              totalCount = bundle.banner_count;
            } else if (type === BUNDLE_TYPE.PRODUCT) {
              usedCount = await this.bundleProductRepository.count({
                where: {
                  bundle_package_vendor: { id: bundlePackageVendorId },
                  is_expired: BOOLEAN_TYPE.N,
                },
              });
              totalCount = bundle.product_count;
            } else {
              throw new BadRequestException('Invalid bundle type.');
            }
      
            const availableCount = totalCount - usedCount;
      
            return availableCount > 0
              ? {
                  bundlePackage: bundle,
                  vendorBundle: {
                    id: relation.id,
                    expire_date: relation.expire_date,
                    isExpired: relation.isExpired,
                  },
                  availableCount,
                }
              : null;
          }),
        );
      
        return availableBundles.filter((bundle) => bundle !== null);
      }

      async expireBundlePackages(): Promise<string> {
        const now = new Date();
      
        const expiredBundles = await this.bundlePackageVendorRepository
          .createQueryBuilder('bpv')
          .leftJoinAndSelect('bpv.vendor', 'vendor')
          .leftJoinAndSelect('bpv.bundlePackage', 'bundlePackage')
          .where('bpv.expire_date < :now', { now })
          .getMany();
      
        for (const expired of expiredBundles) {
          const vendor = expired.vendor;
      
          // 1. Find Recycle Bin BundlePackageVendor for this vendor
          const recycleBinBundleVendor = await this.bundlePackageVendorRepository
            .createQueryBuilder('bpv')
            .leftJoinAndSelect('bpv.bundlePackage', 'bp')
            .where('bpv.vendorId = :vendorId', { vendorId: vendor.id })
            .andWhere('bp.bundle_package_name = :name', { name: 'Recycle Bin' })
            .getOne();
      
          if (!recycleBinBundleVendor) {
            throw new NotFoundException(`Recycle Bin bundle not found for vendor ID ${vendor.id}`);
          }
      
          const recycleBinId = recycleBinBundleVendor.id;
      
          // 2. Move bundle products to recycle bin
          await this.bundleProductRepository
            .createQueryBuilder()
            .update(BundleProduct)
            .set({
              bundle_package_vendor: recycleBinBundleVendor,
              is_expired: BOOLEAN_TYPE.N,
            })
            .where('bundle_package_vendorId = :expiredId', { expiredId: expired.id })
            .execute();
      
          // 3. Move bundle banners to recycle bin
          await this.bundleBannerRepository
            .createQueryBuilder()
            .update(BundleBanner)
            .set({
              bundle_package_vendor: recycleBinBundleVendor,
              is_expired: BOOLEAN_TYPE.N,
            })
            .where('bundle_package_vendorId = :expiredId', { expiredId: expired.id })
            .execute();
      
          console.log(`Vendor ${vendor.id} products/banners moved to Recycle Bin`);
        }
      
        return 'Bundle expiration and migration to Recycle Bin completed.';
      }

      async deleteBundlePackage(id: number): Promise<string> {
        // Fetch the bundle package
        const bundlePackage = await this.bundlePackageRepository.findOne({
          where: { id: id },
        });
      
        if (!bundlePackage) {
          throw new NotFoundException('Bundle Package not found.');
        }
      
        // Check if this bundle is linked to any vendors
        const isUsedByVendor = await this.bundlePackageVendorRepository.count({
          where: {
            bundlePackage: { id: id },
          },
        });
      
        if (isUsedByVendor > 0) {
          throw new BadRequestException('Cannot delete bundle: it is assigned to vendors.');
        }
      
        // You may optionally check if it has type PRODUCT and block that too
        // if (bundlePackage.product_count > 0) {
        //   throw new BadRequestException('Cannot delete bundle with product count.');
        // }
      
        // Perform deletion
        await this.bundlePackageRepository.delete(id);
      
        return 'Bundle Package deleted successfully.';
      }

      async deleteBundleProductById(bundle_product_id: number): Promise<string> {
        const bundleProduct = await this.bundleProductRepository.findOne({
          where: { id: bundle_product_id },
        });

        if (!bundleProduct) {
          throw new NotFoundException('Bundle Product not found.');
        }

        await this.bundleProductRepository.delete(bundle_product_id);
        return 'Bundle Product deleted successfully.';
      }
}
