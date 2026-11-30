import { IsOptional, IsString } from 'class-validator';

export class UpdateBankDetailsDto {

  vendor_id: number;

  @IsOptional()
  @IsString()
  bank_name?: string;

  @IsOptional()
  bank_code?: string;

  @IsOptional()
  @IsString()
  branch?: string;

  @IsOptional()
  branch_code?: string;

  @IsOptional()
  @IsString()
  holder_name?: string;

  @IsOptional()
  @IsString()
  account_no?: string;
}