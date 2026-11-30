import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UploadBankSlipDto {
  @IsNotEmpty()
  @IsString()
  order_id: string;

  @IsOptional()
  @IsString()
  transaction_reference?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
