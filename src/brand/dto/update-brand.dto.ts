import {IsString, IsOptional, IsNotEmpty} from 'class-validator';

export class UpdateBrandDto {


  @IsNotEmpty()
  id:number

  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  @IsOptional()
  image: string;

  @IsString()
  @IsOptional()
  imageStorageType: string;

  @IsString()
  @IsOptional()
  imageAltText: string;

  @IsOptional()
  status: number;
}
