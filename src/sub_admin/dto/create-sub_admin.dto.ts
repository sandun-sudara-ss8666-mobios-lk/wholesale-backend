import { Optional } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';
import { BOOLEAN_TYPE } from 'src/utils/types';
import { SubAdminPropertyDto } from './sub_admin-property.dto';

export class CreateSubAdminDto {

  @Optional()
  id: number;

  @Optional()
  name: string;

  @Optional()
  email: string;

  @Optional()
  phone: string;

  @Optional()
  password: string;

  @Optional()
  role_name: string;

  @ValidateNested()
  @Type(() => SubAdminPropertyDto)
  @IsOptional()
  property?: SubAdminPropertyDto;
}
