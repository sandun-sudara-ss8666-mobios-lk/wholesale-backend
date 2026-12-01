import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CentralActor, CentralService } from './central.service';
import { WholesaleCatalogService } from './wholesale-catalog.service';
import { DataSource } from 'typeorm';

@Controller('wholesale/central')
@UseGuards(AuthGuard(['admin-jwt', 'vendor-jwt', 'vendor-gas']))
export class CentralController {
  constructor(private readonly service: CentralService, private readonly catalog: WholesaleCatalogService, private readonly db: DataSource) {}

  @Get('products')
  async list(@Req() req: { user: CentralActor }, @Query() query: Record<string, string>) {
    await this.db.transaction(tx => this.service.authorize(tx, req.user));
    return this.catalog.read(0, query, false);
  }

  @Post('operator')
  createMainVendor(@Req() req: { user: CentralActor }, @Body() body: unknown) {
    return this.service.createMainVendor(req.user, body);
  }

  @Get('products/:id')
  detail(@Req() req: { user: CentralActor }, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.detail(req.user, id);
  }

  @Post('products')
  create(@Req() req: { user: CentralActor }, @Body() body: unknown) {
    return this.service.write(req.user, body);
  }

  @Patch('products/:id')
  update(
    @Req() req: { user: CentralActor },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.service.write(req.user, body, id);
  }
}
