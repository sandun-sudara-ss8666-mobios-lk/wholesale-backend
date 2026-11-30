import { Injectable } from '@nestjs/common';
import { CreateBundlePackageVendorDto } from './dto/create-bundle-package-vendor.dto';
import { UpdateBundlePackageVendorDto } from './dto/update-bundle-package-vendor.dto';

@Injectable()
export class BundlePackageVendorService {
  create(createBundlePackageVendorDto: CreateBundlePackageVendorDto) {
    return 'This action adds a new bundlePackageVendor';
  }

  findAll() {
    return `This action returns all bundlePackageVendor`;
  }

  findOne(id: number) {
    return `This action returns a #${id} bundlePackageVendor`;
  }

  update(id: number, updateBundlePackageVendorDto: UpdateBundlePackageVendorDto) {
    return `This action updates a #${id} bundlePackageVendor`;
  }

  remove(id: number) {
    return `This action removes a #${id} bundlePackageVendor`;
  }
}
