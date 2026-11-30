import { IsString, IsOptional } from 'class-validator';

export class CreateBrandDto {
  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  image: string;

  @IsString()
  @IsOptional()
  imageStorageType: string;

  @IsString()
  @IsOptional()
  imageAltText: string;

  @IsOptional()
  status: number;
}
