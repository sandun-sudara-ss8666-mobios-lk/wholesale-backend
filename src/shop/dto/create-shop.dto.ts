import {IsNotEmpty, IsOptional} from "class-validator";

export class CreateShopDto {
    @IsNotEmpty()
    page: number;

    @IsNotEmpty()
    limit: number;

    @IsOptional()
    name: string;

    @IsOptional()
    sub_admin_id?: number;

}
