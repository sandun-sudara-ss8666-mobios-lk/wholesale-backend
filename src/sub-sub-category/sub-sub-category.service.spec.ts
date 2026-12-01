import { Test, TestingModule } from '@nestjs/testing';
import { SubSubCategoryService } from './sub-sub-category.service';

describe('SubSubCategoryService', () => {
  let service: SubSubCategoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SubSubCategoryService],
    }).compile();

    service = module.get<SubSubCategoryService>(SubSubCategoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
