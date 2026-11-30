import { PartialType } from '@nestjs/mapped-types';
import { CreateTemplatePageDto } from './create-template-page.dto';

export class UpdateTemplatePageDto extends PartialType(CreateTemplatePageDto) {}
