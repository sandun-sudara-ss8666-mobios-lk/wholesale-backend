import { Transform } from 'class-transformer';
import { IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

// Public input intentionally excludes user IDs, sender types, room IDs and attachments.
export class SubmitContactMessageDto {
  @IsInt()
  @Min(1)
  vendorId: number;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(201)
  name?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  message: string;
}
