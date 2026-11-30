import { Controller, Get, Post, Body, Patch, Param, Delete, HttpStatus } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { CreateDashboardDto } from './dto/create-dashboard.dto';
import { UpdateDashboardDto } from './dto/update-dashboard.dto';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Post('count')
    @Public()
    async count(@Body('shop_id') shop_id: number) {
      try {
        const count = await this.dashboardService.count(shop_id);
        return handleApiResponse(
          'Count fetched successfully',
          HttpStatus.OK,
          { count },
          null,
        );
      } catch (error) {
        console.error('Error fetching count:', error);
        return handleApiResponse(
          'Failed to fetch count',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

  @Post('chart/orders')
  @Public()
  async getOrderStatistics(
    @Body('type') type: 'WEEK' | 'MONTH' | 'YEAR',
    @Body('shop_id') shop_id?: number,
  ) {
    try {
      const data = await this.dashboardService.getOrderStatistics(type, shop_id);
      return handleApiResponse(
        'Chart data fetched successfully',
        HttpStatus.OK,
        data,
        null,
      );
    } catch (error) {
      console.error('Error fetching order chart data:', error);
      return handleApiResponse(
        'Failed to fetch order chart data',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('chart/earnings')
  @Public()
  async getEarningsStatistics(
    @Body('type') type: 'WEEK' | 'MONTH' | 'YEAR',
    @Body('shop_id') shop_id?: number,
  ) {
    try {
      const data = await this.dashboardService.getEarningsStatistics(type, shop_id);
      return handleApiResponse(
        'Chart data fetched successfully',
        HttpStatus.OK,
        data,
        null,
      );
    } catch (error) {
      console.error('Error fetching order chart data:', error);
      return handleApiResponse(
        'Failed to fetch order chart data',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('statistics')
  @Public()
  async getDashboardStatistics(
    @Body('shop_id') shop_id?: number,
  ) {
    try {
      const data = await this.dashboardService.getDashboardStatistics(shop_id);
      return handleApiResponse(
        'Statistics fetched successfully',
        HttpStatus.OK,
        data,
        null,
      );
    } catch (error) {
      console.error('Error fetching statistics:', error);
      return handleApiResponse(
        'Failed to fetch statistics',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createDashboardDto: CreateDashboardDto) {
    return this.dashboardService.create(createDashboardDto);
  }

  @Get()
  findAll() {
    return this.dashboardService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.dashboardService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDashboardDto: UpdateDashboardDto) {
    return this.dashboardService.update(+id, updateDashboardDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.dashboardService.remove(+id);
  }
}
