import { Module } from '@nestjs/common';
import { TemplateService } from './template.service';
import { TemplateController } from './template.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TemplatePage } from 'src/template-page/entities/template-page.entity';
import { Template } from './entities/template.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { MediaModule } from 'src/media/media.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TemplatePage, Template, Vendor]),
    MediaModule,
  ],
  controllers: [TemplateController],
  providers: [TemplateService],
  exports: [TemplateService],
})
export class TemplateModule {}
