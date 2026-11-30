import { Module } from '@nestjs/common';
import { TemplatePageService } from './template-page.service';
import { TemplatePageController } from './template-page.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TemplatePage } from './entities/template-page.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Template } from 'src/template/entities/template.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TemplatePage, Vendor, Template])],
  controllers: [TemplatePageController],
  providers: [TemplatePageService],
})
export class TemplatePageModule {}
