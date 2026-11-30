import { IsString, IsOptional, IsInt, IsEnum, IsNumber, IsBoolean } from 'class-validator';
import { CategoryBannerDto } from 'src/category-banner/dto/category-banner.dto';

export class SubSubCategoryDto {
  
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
  sub_category_id: number;

  @IsOptional()
  banners: CategoryBannerDto[];
}
