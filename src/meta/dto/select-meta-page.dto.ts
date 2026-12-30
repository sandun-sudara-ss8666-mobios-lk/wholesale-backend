import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SelectMetaPageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  pageId: string;
}
