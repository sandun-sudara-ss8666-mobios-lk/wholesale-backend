import {
  IsString,
  IsEmail,
  IsOptional,
  IsInt,
  IsBoolean,
  MinLength,
  MaxLength,
  IsNotEmpty,
  IsNumber,
} from 'class-validator';

export class RegisterAdminDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  phone?: string;

  @IsNumber()
  @IsNotEmpty()
  admin_role_id: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  image?: string;

  @IsString()
  @IsOptional()
  identify_image?: string;

  @IsString()
  @MaxLength(50)
  identify_type: string;

  @IsInt()
  @IsNotEmpty()
  identify_number: number;

  @IsEmail()
  @MaxLength(255)
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(255)
  @IsNotEmpty()
  password: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  remember_token?: string;

  @IsBoolean()
  @IsOptional()
  status?: boolean = true;
}
