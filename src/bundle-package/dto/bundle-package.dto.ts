import { IsNotEmpty, IsInt, IsOptional } from 'class-validator';

export class BundlePackageDto {
  @IsOptional()
  page: number;

  @IsOptional()
  limit: number;

  @IsOptional()
  name?: string;

}