import {IsInt, IsNumber, IsOptional, IsString} from "class-validator";
import {User} from "../../user/entities/user.entity";
import {CreateUserAddressDto} from "./create-user-address.dto";

export class CreateUserAddressMultiDto {

    shipping: CreateUserAddressDto;
    billing: CreateUserAddressDto;

    user_id:number

    user:User;

}
