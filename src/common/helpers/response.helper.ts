import { HttpException, HttpStatus } from '@nestjs/common';
import {MarketplaceResponse} from "../../auth/dto/response.dto";

export function handleApiResponse<T>(
    successMessage: string,
    successStatus: HttpStatus,
    payload: T | null,
    error: unknown,
): MarketplaceResponse<T> {
    if (payload) {
        return new MarketplaceResponse<T>(successStatus, successMessage, payload);
    }

    // Handle specific error types
    if (error instanceof HttpException) {
        throw new HttpException(
            new MarketplaceResponse<null>(
                error.getStatus(),
                error.message,
                null,
            ),
            error.getStatus(),
        );
    }

    // Handle generic errors
    throw new HttpException(
        new MarketplaceResponse<null>(
            HttpStatus.INTERNAL_SERVER_ERROR,
            'An unexpected error occurred',
            null,
        ),
        HttpStatus.INTERNAL_SERVER_ERROR,
    );
}
