import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import axios from 'axios';
import { Shop } from '../shop/entities/shop.entity';

const statuses = ['pending', 'ongoing', 'finished', 'failed'];

@Injectable()
export class ShopCertificateService {
  constructor(
    @InjectRepository(Shop) private readonly shops: Repository<Shop>,
    private readonly config: ConfigService,
  ) {}

  isEnabled(): boolean {
    const raw = this.config.get<string | boolean>('DOMAIN_API_ENABLED');
    if (typeof raw === 'boolean') return raw;
    return typeof raw === 'string' && raw.trim().toLowerCase() === 'true';
  }

  domain(slug: string): string {
    if (
      typeof slug !== 'string' ||
      !/^[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)
    ) {
      throw new BadRequestException(
        'Shop subdomain must be 1–63 lowercase characters, start with a letter, and end with a letter or number.',
      );
    }
    const baseDomain = this.config.get<string>('SHOP_BASE_DOMAIN');
    if (!baseDomain)
      throw new ServiceUnavailableException(
        'Certificate base domain is not configured.',
      );
    const domain = `${slug}.${baseDomain}`;
    if (
      domain.length > 253 ||
      !baseDomain.includes('.') ||
      !baseDomain
        .split('.')
        .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
    ) {
      throw new ServiceUnavailableException(
        'Certificate base domain is invalid.',
      );
    }
    return domain;
  }

  async refresh(shop: Shop): Promise<Shop> {
    if (!this.isEnabled()) return shop;
    // Derive and check the current hostname every time; saved progress is never proof of readiness.
    const domain = this.domain(shop.slug);
    const key = this.config.get<string>('DOMAIN_API_KEY');
    const baseUrl = this.config.get<string>('DOMAIN_API_BASE_URL');
    if (!key || !baseUrl)
      throw new ServiceUnavailableException(
        'Certificate service is not configured.',
      );

    let response;
    try {
      response = await axios.post(
        baseUrl.replace(/\/+$/, ''),
        { domain },
        {
          headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
          timeout: 10000,
          maxRedirects: 0,
          maxBodyLength: 1024,
        },
      );
    } catch {
      // Never propagate Axios errors: their config contains the private API key.
      throw new ServiceUnavailableException(
        'Certificate service is currently unavailable.',
      );
    }
    const data = response.data;
    if (
      ![200, 202].includes(response.status) ||
      data?.domain !== domain ||
      !statuses.includes(data?.status) ||
      typeof data?.created !== 'boolean' ||
      (response.status === 202 &&
        (data.status !== 'pending' || !data.created)) ||
      (response.status === 200 && data.created !== false)
    ) {
      throw new ServiceUnavailableException(
        'Certificate service returned an invalid response.',
      );
    }
    const saved = await this.shops.update(
      { id: shop.id, slug: shop.slug },
      {
        certificate_status: data.status,
      },
    );
    if (saved.affected !== 1)
      throw new ConflictException(
        'Shop subdomain changed. Please reload before activating.',
      );
    shop.certificate_status = data.status;
    return shop;
  }

  async assertReady(shop: Shop): Promise<void> {
    if (!shop) throw new BadRequestException('Vendor shop is missing.');
    if (!this.isEnabled()) return;
    await this.refresh(shop);
    if (shop.certificate_status !== 'finished') {
      throw new ConflictException(
        `Shop certificate is ${shop.certificate_status}. Activation requires a Ready certificate.`,
      );
    }
  }
}
