import { UseGuards } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { CombinationAttributeValueService } from './combination-attribute-value.service';
import { CreateCombinationAttributeValueDto } from './dto/create-combination-attribute-value.dto';
import { UpdateCombinationAttributeValueDto } from './dto/update-combination-attribute-value.dto';

@UseGuards(WholesaleManagementGuard)
@Controller('combination-attribute-value')
export class CombinationAttributeValueController {
  constructor(private readonly combinationAttributeValueService: CombinationAttributeValueService) {}

  @Post()
  create(@Body() createCombinationAttributeValueDto: CreateCombinationAttributeValueDto) {
    return this.combinationAttributeValueService.create(createCombinationAttributeValueDto);
  }

  @Get()
  findAll() {
    return this.combinationAttributeValueService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.combinationAttributeValueService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateCombinationAttributeValueDto: UpdateCombinationAttributeValueDto) {
    return this.combinationAttributeValueService.update(+id, updateCombinationAttributeValueDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.combinationAttributeValueService.remove(+id);
  }
}
