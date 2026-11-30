import {IsNotEmpty, IsNumber, IsOptional, IsString} from "class-validator";

export class VariationDto {

    @IsNotEmpty()
    @IsString()
    variation: string;

    @IsNotEmpty()
    @IsString()
    image: string;

    @IsNotEmpty()
    @IsString()
    sku: string;

    @IsNotEmpty()
    @IsNumber()
    stock?: number;

    @IsNotEmpty()
    @IsNumber()
    price?: number;

}
