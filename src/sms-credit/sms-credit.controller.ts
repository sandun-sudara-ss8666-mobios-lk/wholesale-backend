import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from '../auth/guards/unified-roles.guard';
import { SmsCreditService } from './sms-credit.service';
import { AdminAllocationDto, SmsCreditLedgerDto } from './dto/sms-credit.dto';

@Controller('sms-credits')
@UseGuards(UnifiedRolesGuard)
export class SmsCreditController {
  constructor(private readonly service: SmsCreditService) {}

  @Get('dashboard')
  @Roles('vendor')
  dashboard(@Req() req: any) { return this.service.dashboard(Number(req.user?.id || req.user?.vendor_id)); }

  @Get('ledger')
  @Roles('vendor')
  ledger(@Req() req: any, @Query() query: SmsCreditLedgerDto) { return this.service.ledger(Number(req.user?.id || req.user?.vendor_id), query.page || 1, query.limit || 50); }

  @Post('allocate/:vendorId')
  @Roles('admin')
  allocate(@Param('vendorId', ParseIntPipe) vendorId: number, @Body() dto: AdminAllocationDto) { return this.service.allocateForAdmin(vendorId, dto); }

  @Get('admin/balances')
  @Roles('admin')
  adminBalances() { return this.service.adminBalances(); }
}
