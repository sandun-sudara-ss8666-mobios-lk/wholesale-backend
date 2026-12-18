import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Roles } from '../auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from '../auth/guards/unified-roles.guard';
import { CatalogService } from './catalog.service';
import { CatalogNotification } from './catalog.entity';

@Controller('wholesale')
@UseGuards(UnifiedRolesGuard)
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly db: DataSource,
  ) {}

  private superAdmin(req) {
    if (req.user.roleType !== 'admin') throw new ForbiddenException();
  }

  @Post('central/products')
  @Roles('admin')
  create(@Req() req, @Body() body) {
    this.superAdmin(req);
    return this.catalog.write(body);
  }

  @Post('central/products/bulk')
  @Roles('admin')
  bulkCreate(@Req() req, @Body() body: { products: any[] }) {
    this.superAdmin(req);
    return this.catalog.writeMany(body?.products);
  }

  @Patch('central/products/:id')
  @Roles('admin')
  edit(@Req() req, @Param('id') id: string, @Body() body) {
    this.superAdmin(req);
    return this.catalog.write(body, id);
  }

  @Delete('central/products/:id')
  @Roles('admin')
  remove(@Req() req, @Param('id') id: string) {
    this.superAdmin(req);
    return this.catalog.remove(id);
  }

  @Get('central/stats')
  @Roles('admin')
  stats(@Req() req) {
    this.superAdmin(req);
    return this.catalog.stats();
  }

  @Get('central/products')
  @Roles('admin')
  list(@Req() req, @Query() query) {
    this.superAdmin(req);
    return this.catalog.list(query);
  }

  @Get('central/reseller-catalog')
  @Roles('admin')
  resellerCatalog(@Req() req, @Query() query) {
    this.superAdmin(req);
    return this.catalog.resellerCatalog(query);
  }

  @Get('central/reseller-catalog/vendors')
  @Roles('admin')
  resellerCatalogVendors(@Req() req) {
    this.superAdmin(req);
    return this.catalog.resellerCatalogVendors();
  }

  @Get('central/products/:id')
  @Roles('admin')
  detail(@Req() req, @Param('id') id: string) {
    this.superAdmin(req);
    return this.catalog.detail(id);
  }

  @Get('shops/:shopId/catalog')
  @Roles('vendor')
  async browse(
    @Req() req,
    @Param('shopId', ParseIntPipe) shopId: number,
    @Query() query,
  ) {
    return this.catalog.list(
      query,
      await this.catalog.ownedShop(shopId, req.user),
      req.user.id,
    );
  }

  @Get('shops/:shopId/catalog/:id')
  @Roles('vendor')
  async item(
    @Req() req,
    @Param('shopId', ParseIntPipe) shopId: number,
    @Param('id') id: string,
  ) {
    const result = await this.catalog.list(
      {},
      await this.catalog.ownedShop(shopId, req.user),
      req.user.id,
      id,
    );
    if (!result.items.length) throw new NotFoundException();
    return result.items[0];
  }

  @Patch('shops/:shopId/catalog/:id')
  @Roles('vendor')
  async publish(
    @Req() req,
    @Param('shopId', ParseIntPipe) shopId: number,
    @Param('id') id: string,
    @Body() body,
  ) {
    return this.catalog.publish(
      await this.catalog.ownedShop(shopId, req.user),
      id,
      body,
    );
  }

  @Get('notifications')
  @Roles('admin', 'vendor')
  async notifications(@Req() req) {
    if (req.user.role !== 'vendor' || req.user.roleType === 'sub-vendor')
      return [];
    const rows = await this.db.manager.find(CatalogNotification, {
      where: { vendorId: req.user.id },
      order: { id: 'DESC' },
    });
    return rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      read: row.seen,
      data: { productId: row.productId, productTitle: row.productTitle },
    }));
  }

  @Delete('notifications/:id')
  @Roles('vendor')
  async dismiss(@Req() req, @Param('id', ParseIntPipe) id: number) {
    if (req.user.roleType === 'sub-vendor') throw new ForbiddenException();
    await this.db.manager.delete(CatalogNotification, { id, vendorId: req.user.id });
    return { id };
  }

  @Put('notifications/:id/read')
  @Roles('vendor')
  async read(@Req() req, @Param('id', ParseIntPipe) id: number) {
    if (req.user.roleType === 'sub-vendor') throw new ForbiddenException();
    await this.db.manager.update(
      CatalogNotification,
      { id, vendorId: req.user.id },
      { seen: true },
    );
    return { id };
  }
}
