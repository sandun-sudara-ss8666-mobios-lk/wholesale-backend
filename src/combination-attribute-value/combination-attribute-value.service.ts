import { Injectable } from '@nestjs/common';
import { CreateCombinationAttributeValueDto } from './dto/create-combination-attribute-value.dto';
import { UpdateCombinationAttributeValueDto } from './dto/update-combination-attribute-value.dto';

@Injectable()
export class CombinationAttributeValueService {
  create(createCombinationAttributeValueDto: CreateCombinationAttributeValueDto) {
    return 'This action adds a new combinationAttributeValue';
  }

  findAll() {
    return `This action returns all combinationAttributeValue`;
  }

  findOne(id: number) {
    return `This action returns a #${id} combinationAttributeValue`;
  }

  update(id: number, updateCombinationAttributeValueDto: UpdateCombinationAttributeValueDto) {
    return `This action updates a #${id} combinationAttributeValue`;
  }

  remove(id: number) {
    return `This action removes a #${id} combinationAttributeValue`;
  }
}
