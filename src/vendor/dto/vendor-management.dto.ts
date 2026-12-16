import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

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

export class VendorDirectoryExport extends VendorDirectoryQuery {
  @IsOptional()
  @MaxLength(1200)
  @Matches(/^\d+(,\d+){0,99}$/)
  ids?: string;
}
