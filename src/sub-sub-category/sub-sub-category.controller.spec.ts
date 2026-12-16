import { Test, TestingModule } from '@nestjs/testing';
import { SubSubCategoryController } from './sub-sub-category.controller';
import { SubSubCategoryService } from './sub-sub-category.service';

describe('SubSubCategoryController', () => {
  let controller: SubSubCategoryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubSubCategoryController],
      providers: [SubSubCategoryService],
    }).compile();

    controller = module.get<SubSubCategoryController>(SubSubCategoryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
