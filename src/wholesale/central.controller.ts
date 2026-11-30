import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CentralActor, CentralService } from './central.service';

@Controller('wholesale/central')
@UseGuards(AuthGuard(['admin-jwt', 'vendor-jwt', 'vendor-gas']))
export class CentralController {
  constructor(private readonly service: CentralService) {}

  @Put('operator')
  assign(
    @Req() req: { user: CentralActor },
    @Body('vendorId') vendorId: number,
  ) {
    return this.service.assign(req.user, vendorId);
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
