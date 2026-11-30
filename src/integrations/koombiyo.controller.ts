import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { KoombiyoService } from './koombiyo.service';

@Controller('koombiyo')
export class KoombiyoController {
  constructor(private readonly koombiyoService: KoombiyoService) {}

  @Get('districts')
  getDistricts() {
    return this.koombiyoService.getDistricts();
  }

  @Get('cities/:districtId')
  getCities(@Param('districtId', ParseIntPipe) districtId: number) {
    return this.koombiyoService.getCities(districtId);
  }
}
