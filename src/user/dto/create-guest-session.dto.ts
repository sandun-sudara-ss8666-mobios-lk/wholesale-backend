import { IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateGuestSessionDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
