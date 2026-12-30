import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/user.decorator';
import { UnifiedRolesGuard } from '../auth/guards/unified-roles.guard';
import { PublishMetaPostDto } from './dto/publish-meta-post.dto';
import { SelectMetaPageDto } from './dto/select-meta-page.dto';
import { MetaService } from './meta.service';

@Controller('meta')
@UseGuards(UnifiedRolesGuard)
export class MetaController {
  constructor(private readonly metaService: MetaService) {}

  @Get('connect')
  @Roles('vendor')
  connect(@CurrentUser() actor: any) {
    return this.metaService.createConnectUrl(actor);
  }

  @Public()
  @Get('callback')
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Query('error_reason') errorReason: string | undefined,
    @Res() res: Response,
  ) {
    const redirectUrl = await this.metaService.handleCallback({
      code,
      state,
      error,
      error_reason: errorReason,
    });
    return res.redirect(redirectUrl);
  }

  @Get('pages')
  @Roles('vendor')
  listPages(@CurrentUser() actor: any) {
    return this.metaService.listPages(actor);
  }

  @Post('pages/select')
  @HttpCode(HttpStatus.OK)
  @Roles('vendor')
  selectPage(@CurrentUser() actor: any, @Body() dto: SelectMetaPageDto) {
    return this.metaService.selectPage(actor, dto);
  }

  @Get('status')
  @Roles('vendor')
  status(@CurrentUser() actor: any) {
    return this.metaService.getStatus(actor);
  }

  @Post('disconnect')
  @HttpCode(HttpStatus.OK)
  @Roles('vendor')
  disconnect(@CurrentUser() actor: any) {
    return this.metaService.disconnect(actor);
  }

  @Get('posts')
  @Roles('vendor')
  listPosts(@CurrentUser() actor: any) {
    return this.metaService.listProductPosts(actor);
  }

  @Get('posts/preview/:productId')
  @Roles('vendor')
  previewPost(@CurrentUser() actor: any, @Param('productId') productId: string) {
    return this.metaService.getProductPostPreview(actor, productId);
  }

  @Post('posts')
  @HttpCode(HttpStatus.OK)
  @Roles('vendor')
  publishPost(@CurrentUser() actor: any, @Body() dto: PublishMetaPostDto) {
    return this.metaService.publishProductPost(actor, dto);
  }
}
