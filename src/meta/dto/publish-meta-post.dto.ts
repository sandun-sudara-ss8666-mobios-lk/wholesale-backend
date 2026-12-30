import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class PublishMetaPostDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  productId: string;
}
