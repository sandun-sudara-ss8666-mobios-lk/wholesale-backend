import { Test, TestingModule } from '@nestjs/testing';
import { SubSubSubCategoryService } from './sub-sub-sub-category.service';

describe('SubSubSubCategoryService', () => {
  let service: SubSubSubCategoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SubSubSubCategoryService],
    }).compile();

    service = module.get<SubSubSubCategoryService>(SubSubSubCategoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
