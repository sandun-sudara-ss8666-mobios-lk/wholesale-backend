import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateAnnouncementDto {
  @IsString()
  @MaxLength(255)
  announcement: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  description: string;

  @IsOptional()
  vendor_id?: number;
}
