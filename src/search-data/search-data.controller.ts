import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { SearchTreeDto } from './dto/search-tree.dto';
import { SearchDataService } from './search-data.service';

@Controller('search-data')
export class SearchDataController {
  constructor(private readonly searchDataService: SearchDataService) {}

  @Public()
  @Post('search-tree')
  async searchTree(@Body() searchTreeDto: SearchTreeDto) {
    try {
      const payload = await this.searchDataService.searchTree(
        searchTreeDto.search,
      );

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
