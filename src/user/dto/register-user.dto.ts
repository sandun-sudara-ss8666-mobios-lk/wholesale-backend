import {
    IsString,
    IsEmail,
    IsOptional,
    IsBoolean,
    IsDate,
    IsNumber,
    IsPhoneNumber,
    Length,
    IsInt,
    MaxLength,
    MinLength,
    IsNotEmpty
} from 'class-validator';

export class RegisterUserrDto {

    @IsString()
    @MaxLength(255)
    f_name: string;

    @IsString()
    @MaxLength(255)
    l_name: string;

    @IsString()
    @Length(9, 20)
    phone: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    image?: string;

    @IsEmail()
    @MaxLength(255)
    email: string;

    @IsString()
    @MinLength(8)
    @MaxLength(255)
    password: string;

    @IsOptional()
    user_type: string;

    @IsOptional()
    company_name: string;

    @IsOptional()
    company_contact_number: string;

    @IsOptional()
    designation: string;

    @IsOptional()
    br_document: string;

    @IsOptional()
    br_number: string;

    @IsOptional()
    vendor_id: number;
}