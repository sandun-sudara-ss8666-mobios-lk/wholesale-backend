import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsNotEmpty()
  id: number;

  @IsString()
  currentPassword: string;

  @IsString()
  newPassword: string;
}
