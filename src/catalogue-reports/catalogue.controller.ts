import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { UnifiedRolesGuard } from '../auth/guards/unified-roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/user.decorator';
import { CatalogueService } from './catalogue.service';
import { ReportSupport } from './support.service';

@Controller('reports')
@UseGuards(UnifiedRolesGuard)
@Roles('admin', 'vendor')
export class CatalogueController {
  constructor(
    private reports: CatalogueService,
    private support: ReportSupport,
  ) {}
  @Get('catalogue') list(@CurrentUser() user) {
    return this.reports.list(user);
  }
  @Post('preview') preview(
    @CurrentUser() user,
    @Body() request: unknown,
  ) {
    return this.reports.run(request, user);
  }
  @Post('products/detail') productDetail(
    @CurrentUser() user,
    @Body() request: unknown,
  ) {
    return this.reports.productDetail(request, user);
  }
  @Post('export') async export(
    @CurrentUser() user,
    @Body() request: unknown,
    @Res() res,
  ) {
    const report = await this.reports.run(request, user, true);
    const buffer = await this.reports.excel(report);
    res
      .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .attachment(report.report_id + '.xlsx')
      .send(Buffer.from(buffer));
  }
  @Get('orders/:id') detail(@Param('id', ParseIntPipe) id, @CurrentUser() u) {
    return this.reports.orderDetail(id, u);
  }
  @Post('orders/:id/calls') call(
    @Param('id', ParseIntPipe) id,
    @CurrentUser() u,
    @Body() b,
  ) {
    return this.support.call(u, id, b);
  }
  @Patch('orders/:id/hold') hold(
    @Param('id', ParseIntPipe) id,
    @CurrentUser() u,
    @Body() b,
  ) {
    return this.support.hold(u, id, b);
  }
  @Patch('products/:id/cost') cost(
    @Param('id') id,
    @CurrentUser() u,
    @Body() b,
  ) {
    return this.support.cost(u, id, b);
  }
  @Post('products/:id/movements') stock(
    @Param('id') id,
    @CurrentUser() u,
    @Body() b,
  ) {
    return this.support.movement(u, id, b);
  }
  @Post('payouts') payout(@CurrentUser() u, @Body() b) {
    return this.support.payout(u, b);
  }
}
