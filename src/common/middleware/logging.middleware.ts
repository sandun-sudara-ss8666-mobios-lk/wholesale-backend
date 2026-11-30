import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { CustomLoggerService } from '../logger/custom-logger.service';

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
    constructor(private readonly logger: CustomLoggerService) {}

    use(req: Request, res: Response, next: NextFunction): void {
        this.logger.log(`Method: ${req.method}, Path: ${req.path}`);
        next();
    }
}
