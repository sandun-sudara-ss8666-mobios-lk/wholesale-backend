import { Controller, Get, Param, ParseIntPipe, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { AdminJwtGuard } from '../auth/guards/admin-jwt.guard';
import { VendorDirectoryExport, VendorDirectoryQuery } from './dto/vendor-management.dto';
import { VendorManagementService } from './vendor-management.service';
import { VendorService } from './vendor.service';

@Controller('vendor/admin/directory')
@UseGuards(AdminJwtGuard)
export class VendorManagementController {
  constructor(
    private readonly management: VendorManagementService,
    private readonly vendors: VendorService,
  ) {}

  @Get()
  list(@Req() req: Request, @Query() filters: VendorDirectoryQuery) {
    this.vendors.assertSuperAdmin(req.user);
    return this.management.list(filters);
  }

  @Get('export')
  export(@Req() req: Request, @Query() filters: VendorDirectoryExport, @Res() res: Response) {
    this.vendors.assertSuperAdmin(req.user);
    return this.management.export(filters, res);
  }

  @Get(':id')
  detail(@Req() req: Request, @Param('id', ParseIntPipe) id: number, @Query() page: VendorDirectoryQuery) {
    this.vendors.assertSuperAdmin(req.user);
    return this.management.detail(id, page);
  }
}
