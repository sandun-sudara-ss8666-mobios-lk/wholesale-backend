import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
} from 'class-validator';

export class CreateServiceProviderDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  api_key: string;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['https'] })
  webhook_url?: string;

  @IsOptional()
  @IsBoolean()
  webhook_enabled?: boolean;
}
