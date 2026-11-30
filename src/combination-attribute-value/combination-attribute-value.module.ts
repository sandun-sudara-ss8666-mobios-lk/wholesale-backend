import { Module } from '@nestjs/common';
import { CombinationAttributeValueService } from './combination-attribute-value.service';
import { CombinationAttributeValueController } from './combination-attribute-value.controller';

@Module({
  controllers: [CombinationAttributeValueController],
  providers: [CombinationAttributeValueService],
})
export class CombinationAttributeValueModule {}
