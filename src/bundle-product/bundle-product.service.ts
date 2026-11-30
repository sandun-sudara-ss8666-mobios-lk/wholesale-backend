import { Injectable } from '@nestjs/common';
import { CreateBundleProductDto } from './dto/create-bundle-product.dto';
import { UpdateBundleProductDto } from './dto/update-bundle-product.dto';

@Injectable()
export class BundleProductService {
  create(createBundleProductDto: CreateBundleProductDto) {
    return 'This action adds a new bundleProduct';
  }

  findAll() {
    return `This action returns all bundleProduct`;
  }

  findOne(id: number) {
    return `This action returns a #${id} bundleProduct`;
  }

  update(id: number, updateBundleProductDto: UpdateBundleProductDto) {
    return `This action updates a #${id} bundleProduct`;
  }

  remove(id: number) {
    return `This action removes a #${id} bundleProduct`;
  }
}
