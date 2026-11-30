import { Injectable } from '@nestjs/common';
import { CreateProductAttributeCombinationDto } from './dto/create-product-attribute-combination.dto';
import { UpdateProductAttributeCombinationDto } from './dto/update-product-attribute-combination.dto';

@Injectable()
export class ProductAttributeCombinationService {
  create(createProductAttributeCombinationDto: CreateProductAttributeCombinationDto) {
    return 'This action adds a new productAttributeCombination';
  }

  findAll() {
    return `This action returns all productAttributeCombination`;
  }

  findOne(id: number) {
    return `This action returns a #${id} productAttributeCombination`;
  }

  update(id: number, updateProductAttributeCombinationDto: UpdateProductAttributeCombinationDto) {
    return `This action updates a #${id} productAttributeCombination`;
  }

  remove(id: number) {
    return `This action removes a #${id} productAttributeCombination`;
  }
}
