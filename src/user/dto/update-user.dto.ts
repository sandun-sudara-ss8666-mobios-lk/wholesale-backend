import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto';
import { RegisterUserrDto } from './register-user.dto';
import { IsInt, IsNotEmpty } from 'class-validator';

export class UpdateUserDto extends PartialType(RegisterUserrDto) {
  @IsInt()
  @IsNotEmpty()
  id: number;
}
