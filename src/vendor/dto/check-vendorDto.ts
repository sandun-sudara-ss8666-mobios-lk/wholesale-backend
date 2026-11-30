import { IsEmail, IsOptional, IsString } from 'class-validator';

export class CheckVendorDto {
  @IsOptional()
  email?: string;

  @IsOptional()
  phone?: string;
}
