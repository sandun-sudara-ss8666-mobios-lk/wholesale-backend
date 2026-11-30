import { Module } from '@nestjs/common';
import { CustomLoggerService } from './custom-logger.service';

@Module({
    providers: [CustomLoggerService],
    exports: [CustomLoggerService], // ✅ Export it for use in other modules
})
export class LoggerModule {}
