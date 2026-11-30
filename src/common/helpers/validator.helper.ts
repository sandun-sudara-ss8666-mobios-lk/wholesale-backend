import {HttpException, HttpStatus} from "@nestjs/common";

export function validateParams(params: Record<string, any>, requiredFields: string[], fieldPrefix?: string): void {
    for (const field of requiredFields) {
        if (!params[field]) {
            const fieldName = fieldPrefix ? `${fieldPrefix}.${field}` : field;
            throw new HttpException(`${fieldName} is mandatory`, HttpStatus.BAD_REQUEST);
        }
    }
}
