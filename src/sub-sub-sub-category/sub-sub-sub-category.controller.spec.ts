import { Test, TestingModule } from '@nestjs/testing';
import { SubSubSubCategoryController } from './sub-sub-sub-category.controller';
import { SubSubSubCategoryService } from './sub-sub-sub-category.service';

describe('SubSubSubCategoryController', () => {
  let controller: SubSubSubCategoryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubSubSubCategoryController],
      providers: [SubSubSubCategoryService],
    }).compile();

    controller = module.get<SubSubSubCategoryController>(SubSubSubCategoryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
