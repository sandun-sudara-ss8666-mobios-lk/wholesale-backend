import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../product/entities/product.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { MetaConnection } from './entities/meta-connection.entity';
import { MetaOAuthState } from './entities/meta-oauth-state.entity';
import { MetaProductPost } from './entities/meta-product-post.entity';
import { MetaSelectedPage } from './entities/meta-selected-page.entity';
import { MetaController } from './meta.controller';
import { MetaGraphClient } from './meta-graph.client';
import { MetaService } from './meta.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Vendor,
      Product,
      MetaConnection,
      MetaSelectedPage,
      MetaOAuthState,
      MetaProductPost,
    ]),
  ],
  controllers: [MetaController],
  providers: [MetaService, MetaGraphClient],
  exports: [MetaService],
})
export class MetaModule {}
