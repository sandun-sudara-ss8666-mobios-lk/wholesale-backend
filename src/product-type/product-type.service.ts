import { Injectable } from '@nestjs/common';
import { CreateProductTypeDto } from './dto/create-product-type.dto';
import { UpdateProductTypeDto } from './dto/update-product-type.dto';
import {InjectRepository} from "@nestjs/typeorm";
import {Brand} from "../brand/entities/brand.entity";
import {Repository} from "typeorm";
import {ProductType} from "./entities/product-type.entity";

@Injectable()
export class ProductTypeService {

  constructor(
      @InjectRepository(ProductType)
      private readonly productTypeRepository: Repository<ProductType>,
  ) {}

  async getAllProductTypes(): Promise<ProductType[]> {
    return await this.productTypeRepository.find();
  }

  create(createProductTypeDto: CreateProductTypeDto) {
    return this.productTypeRepository.save(createProductTypeDto);
  }

  findAll() {
    return `This action returns all productType`;
  }

  findOneByName(name: string) {
    return this.productTypeRepository.findOneBy({name: name});
  }

  update(id: number, updateProductTypeDto: UpdateProductTypeDto) {
    return `This action updates a #${id} productType`;
  }

  remove(id: number) {
    return `This action removes a #${id} productType`;
  }
}
