import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AdminJwtGuard } from '../auth/guards/admin-jwt.guard';
import { ExchangeRatesService } from './exchange-rates.service';

@Controller('exchange-rates')
export class ExchangeRatesController {
  constructor(private readonly rates: ExchangeRatesService) {}
  @Get() snapshot() {
    return this.rates.snapshot();
  }
  @Post('reference')
  @UseGuards(AdminJwtGuard)
  reference(@Req() req: any) {
    return this.rates.reference(req.user);
  }
  @Post('save')
  @UseGuards(AdminJwtGuard)
  save(
    @Body() input: { version: number; rates: Record<string, string> },
    @Req() req: any,
  ) {
    return this.rates.save(input, req.user);
  }
}
