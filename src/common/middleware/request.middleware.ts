import { INestApplication } from '@nestjs/common';
import { json, Router } from 'express';

export function configureRequestBodyLimits(app: INestApplication): void {
  const router = Router();
  // Register before Nest initializes its default 100 KiB parsers. Only this
  // method and route get a larger JSON limit; guards still run in Nest.
  router.post('/api/v1/template-page/create', json({ limit: '1mb' }));
  app.use(router);
}
