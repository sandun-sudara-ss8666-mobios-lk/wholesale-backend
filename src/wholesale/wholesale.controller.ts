import { Controller, Get, Put, Param, ParseIntPipe, Query, Req, Patch, Body, UseGuards, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from '../auth/guards/unified-roles.guard';
import { WholesaleCatalogService } from './wholesale-catalog.service';

@Controller('wholesale')
@UseGuards(UnifiedRolesGuard)
export class WholesaleController {
  constructor(private readonly catalog: WholesaleCatalogService, private readonly db: DataSource) {}

  @Public()
  @Get('store/:slug/products')
  async storefront(@Param('slug') slug: string,@Query() query: any) {
    const shop = await this.catalog.shop(slug);
    return this.catalog.read(shop.id,query,true);
  }

  @Public()
  @Get('store/:slug/products/:id')
  async detail(@Param('slug') slug: string,@Param('id') id: string) {
    const shop = await this.catalog.shop(slug);
    return this.catalog.read(shop.id,{},true,null,id);
  }

  @Get('shops/:shopId/catalog')
  @Roles('vendor', 'admin')
  async list(@Param('shopId',ParseIntPipe) shopId: number,@Req() req,@Query() query) {
    await this.catalog.owned(shopId,req.user);
    return this.catalog.read(shopId,query,false,req.user.previousLoginAt);
  }

  @Get('shops/:shopId/catalog/:id')
  @Roles('vendor', 'admin')
  async getOne(@Param('shopId',ParseIntPipe) shopId: number,@Param('id') id: string,@Req() req) {
    await this.catalog.owned(shopId,req.user);
    return this.catalog.read(shopId,{},false,req.user.previousLoginAt,id);
  }

  @Patch('shops/:shopId/catalog/:id')
  @Roles('vendor', 'admin')
  edit(@Param('shopId',ParseIntPipe) shopId: number,@Param('id') id,@Req() req,@Body() body) {
    return this.catalog.edit(shopId,id,req.user,body);
  }

  private recipient(user: any) {
    if (!['admin','vendor'].includes(user.role) || user.role!==user.roleType || user.tokenType==='refresh') throw new ForbiddenException();
    return [user.role,user.id];
  }

  @Get('notifications')
  @Roles('vendor','admin')
  notifications(@Req() req) {
    return this.db.query(`SELECT e.*,n.read_at FROM wholesale_notification n JOIN wholesale_event e ON e.id=n.event_id
      WHERE n.recipient_type=? AND n.recipient_id=? ORDER BY e.id DESC`,this.recipient(req.user));
  }

  @Put('notifications/:id/read')
  @Roles('vendor','admin')
  async markRead(@Req() req,@Param('id',ParseIntPipe) id: number) {
    const params=[...this.recipient(req.user),id];
    const [row]=await this.db.query('SELECT event_id FROM wholesale_notification WHERE recipient_type=? AND recipient_id=? AND event_id=?',params);
    if (!row) throw new NotFoundException();
    await this.db.query('UPDATE wholesale_notification SET read_at=COALESCE(read_at,UTC_TIMESTAMP(6)) WHERE recipient_type=? AND recipient_id=? AND event_id=?',params);
    return {id,read:true};
  }
}
