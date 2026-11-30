import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SearchTreeDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
