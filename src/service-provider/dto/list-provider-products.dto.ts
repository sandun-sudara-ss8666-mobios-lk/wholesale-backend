import { OmitType } from '@nestjs/mapped-types';
import { IsInt, IsOptional, Min, NotEquals } from 'class-validator';
import { ProductDto } from '../../product/dto/product.dto';

export class ListProviderProductsDto extends OmitType(ProductDto, [
  'vendor_id',
  'is_admin',
  'status',
  'is_approved',
  'sub_admin_id',
  'user_id',
  'page',
  'limit',
  'type',
] as const) {
  @IsOptional()
  @IsInt()
  @Min(1)
  vendorId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  externalRefId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  subCategoryId?: number;

  @IsInt()
  @Min(1)
  page: number;

  @IsInt()
  @Min(1)
  limit: number;

  @IsOptional()
  @NotEquals('RECYCLE_BIN', {
    message: 'Recycle-bin products are not available through this endpoint',
  })
  type: string;
}
