import {
    IsString,
    IsEmail,
    IsOptional,
    Length,
    IsEnum,
    IsNumber,
  } from 'class-validator';
  import { STATUS } from 'src/utils/types';

  export class UpdateVendorDto {

    id?: number;

    @IsString()
    @IsOptional()
    @Length(1, 255)
    f_name?: string;

    @IsString()
    @IsOptional()
    @Length(1, 255)
    l_name?: string;

    @IsEmail()
    @IsOptional()
    email?: string;

    @IsString()
    @IsOptional()
    @Length(10, 20)
    phone?: string;

    @IsString()
    @IsOptional()
    image?: string;
  }