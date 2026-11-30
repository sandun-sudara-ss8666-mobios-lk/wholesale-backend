import { IsOptional, IsString } from 'class-validator';

export class UpdateVendorPasswordDto {
  id: number;

  @IsOptional()
  @IsString()
  current_password: string;

  @IsString()
  new_password: string;
}
