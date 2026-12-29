import { Body, Controller, Get, Param, ParseIntPipe, Put, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { CurrentUser } from '../auth/decorators/user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from '../auth/guards/unified-roles.guard';
import { CustomerSegmentsService } from './customer-segments.service';

@Controller('customer-segments')
@UseGuards(UnifiedRolesGuard)
@Roles('vendor')
export class CustomerSegmentsController {
  constructor(private readonly segments: CustomerSegmentsService) {}

  @Get()
  overview(@CurrentUser() actor: any, @Query() query: any) {
    return this.segments.overview(actor, query);
  }

  @Put('rules')
  saveRules(@CurrentUser() actor: any, @Body('rules') rules: unknown) {
    return this.segments.saveRules(actor, rules);
  }

  @Get('export')
  async export(@CurrentUser() actor: any, @Query() query: any, @Res() response: Response) {
    const csv = await this.segments.exportCsv(actor, query);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="customer-segments.csv"');
    response.send(`\uFEFF${csv}`);
  }

  @Get(':id')
  customer(@CurrentUser() actor: any, @Param('id', ParseIntPipe) id: number) {
    return this.segments.customer(actor, id);
  }
}
