import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

enum YesNo {
  Y = 'Y',
  N = 'N',
}

enum ProductTypeFilter {
  PHYSICAL = 'PHYSICAL',
  SERVICE = 'SERVICE',
}

export class CategoryTreeDto {
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  vendor_id: number;

  @IsOptional()
  @IsEnum(ProductTypeFilter)
  product_type?: ProductTypeFilter;

  @IsOptional()
  @IsEnum(YesNo)
  with_priority?: YesNo = YesNo.Y;

  @IsOptional()
  @IsEnum(YesNo)
  is_foreign?: YesNo;
}
