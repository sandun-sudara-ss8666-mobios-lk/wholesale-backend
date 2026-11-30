import {IsInt, IsNumber, IsOptional, IsString} from "class-validator";
import {User} from "../../user/entities/user.entity";

export class CreateUserAddressDto {
    @IsOptional()
    @IsNumber()
    id?: number;

    @IsOptional()
    @IsString()
    contact_name?: string;

    @IsOptional()
    @IsString()
    contact_phone?: string;

    @IsOptional()
    @IsString()
    address_type?: string;

    @IsOptional()
    @IsString()
    group_id?: string;

    @IsOptional()
    @IsString()
    type?: string;

    @IsOptional()
    @IsString()
    email?: string;

    @IsOptional()
    @IsString()
    country?: string;

    @IsOptional()
    @IsString()
    city?: string;

    @IsOptional()
    zip_code?: string;

    @IsOptional()
    @IsString()
    address?: string;

    @IsOptional()
    @IsString()
    is_default?: string;

    @IsOptional()
    @IsString()
    guest_id?: string;

    user_id:number

    user:User;
}
