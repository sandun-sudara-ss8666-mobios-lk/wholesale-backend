import { Type } from 'class-transformer';
import {
  IsEmail, IsIn, IsInt, IsNotEmpty,
  IsOptional, IsString, Matches, Max, MaxLength, Min,
} from 'class-validator';

export class VendorDirectoryQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  search?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE', 'SUSPENDED'])
  status?: string;

  @IsOptional()
  @IsIn(['PUBLISHED', 'DRAFT', 'EMPTY'])
  catalogue?: string;
}

export class VendorDirectoryContact {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(255)
  f_name: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(255)
  l_name: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  @Matches(/^\+?[0-9][0-9 ()-]{5,19}$/)
  @MaxLength(20)
  phone: string;
}

export class VendorDirectoryExport extends VendorDirectoryQuery {
  @IsOptional()
  @MaxLength(1200)
  @Matches(/^\d+(,\d+){0,99}$/)
  ids?: string;
}
