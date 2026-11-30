import { IsEmail, IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';

export class ClaimOfferDto {
  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsOptional()
  @ValidateIf((o) => typeof o.email === 'string' && o.email.trim() !== '')
  @IsEmail()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value?.trim()))
  email?: string;
}
