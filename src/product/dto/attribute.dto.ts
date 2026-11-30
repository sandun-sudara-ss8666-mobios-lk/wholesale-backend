import {IsNotEmpty, IsString} from "class-validator";

export class AttributeDto{


    @IsNotEmpty()
    attributeId: number;

    @IsNotEmpty()
    @IsString()
    values: string[];

}
