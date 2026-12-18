import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
  Max,
  IsBoolean,
  IsOptional,
} from 'class-validator';
import { EMAIL_CONFIG_TYPE } from 'src/utils/types';

export class CreateEmailConfigDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  smtp_host: string;

  @IsNumber()
  smtp_port: number;

  @IsEnum(EMAIL_CONFIG_TYPE)
  @IsNotEmpty()
  type: EMAIL_CONFIG_TYPE;

  @IsString()
  @IsNotEmpty()
  password: string;

  @IsOptional()
  @IsString()
  from_name?: string;

  @IsOptional()
  @IsBoolean()
  secure?: boolean;
}
