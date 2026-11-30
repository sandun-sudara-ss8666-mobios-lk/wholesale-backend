import { Optional } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';
import { SubVendorPropertyDto } from './sub_vendor-property.dto';

export class CreateSubVendorDto {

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

  @Optional()
  main_vendor_id: number;

  @ValidateNested()
  @Type(() => SubVendorPropertyDto)
  @IsOptional()
  property?: SubVendorPropertyDto;
}
