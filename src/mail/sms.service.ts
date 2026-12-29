import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  async sendNewProductsSms(
    mobileNumber: string,
    products: Array<{ title: string }>,
  ): Promise<{ sent: boolean; reason?: string; providerResponse?: unknown }> {
    if (process.env.SMS_ENABLED !== 'true') {
      this.logger.debug('SMS disabled; new product notification was not sent.');
      return { sent: false, reason: 'SMS_DISABLED' };
    }

    const productNames = products.map((product) => product.title).join(', ');
    const message =
      products.length === 1
        ? `New product on A2Z: ${productNames}. Check your vendor catalog for details.`
        : `${products.length} new products on A2Z: ${productNames}. Check your vendor catalog for details.`;

    try {
      const response = await axios.get(process.env.SMS_URL!, {
        timeout: Math.min(
          15000,
          Math.max(1000, Number(process.env.SMS_TIMEOUT_MS) || 8000),
        ),
        maxRedirects: 0,
        maxContentLength: 4096,
        params: {
          username: process.env.SMS_USERNAME,
          password: process.env.SMS_PASSWORD,
          src: process.env.SMS_SRC,
          dst: mobileNumber,
          msg: message,
        },
      });
      return { sent: true, providerResponse: response.data as unknown };
    } catch (error: unknown) {
      const response = axios.isAxiosError(error) ? error.response : undefined;
      this.logger.warn(
        `New product SMS delivery failed${response?.status ? ` (HTTP ${response.status})` : ''}.`,
      );
      return { sent: false, reason: response?.status && response.status < 500 ? 'SMS_FAILED' : 'SMS_UNKNOWN' };
    }
  }
}
