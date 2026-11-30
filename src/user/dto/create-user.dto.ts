import {IsNotEmpty, IsOptional} from "class-validator";

export class CreateUserDto {

    @IsOptional()
    page: number;

    @IsOptional()
    limit: number;

    name: string;

    @IsOptional()
    vendor_id: number;

    @IsOptional()
    sub_admin_id: number;
}
