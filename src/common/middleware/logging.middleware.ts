import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { CustomLoggerService } from '../logger/custom-logger.service';

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
    constructor(private readonly logger: CustomLoggerService) {}

    use(req: Request, res: Response, next: NextFunction): void {
        const { method, url, body, headers } = req;
        const ip = req.ip;
        const userAgent = req.get('User-Agent');

        this.logger.log(
            `Method: ${method}, URL: ${url}, IP: ${ip}, User-Agent: ${userAgent}, Body: ${JSON.stringify(body)}, Headers: ${JSON.stringify(headers)}`
        );

        next();
    }
}
