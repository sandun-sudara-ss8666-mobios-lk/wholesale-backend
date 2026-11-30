import { IsString, IsOptional, IsInt, IsEnum, IsNumber, IsBoolean } from 'class-validator';
import { CategoryBannerDto } from 'src/category-banner/dto/category-banner.dto';

export class CategoryDto {

  @IsString()
  @IsOptional()
  name: string;

  @IsOptional()
  @IsString()
  icon: string;

  @IsOptional()
  @IsNumber()
  priority: number;

  @IsOptional()
  @IsBoolean()
  homeStatus: boolean;

  @IsNumber()
  @IsOptional()
  category_id: number;

  @IsNumber()
  @IsOptional()
  sub_category_id: number;

  @IsOptional()
  banners: CategoryBannerDto[];
}
