import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
  Max,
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
}
