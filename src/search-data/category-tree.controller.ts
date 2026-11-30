import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { CategoryTreeDto } from './dto/category-tree.dto';
import { SearchDataService } from './search-data.service';

@Controller('categories')
export class CategoryTreeController {
  constructor(private readonly searchDataService: SearchDataService) {}

  @Public()
  @Post('tree-list')
  async categoryTree(@Body() categoryTreeDto: CategoryTreeDto) {
    try {
      const payload =
        await this.searchDataService.categoryTree(categoryTreeDto);

      return handleApiResponse(
        'Category tree retrieved successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to retrieve category tree',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
