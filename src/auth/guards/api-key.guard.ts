/* eslint-disable prettier/prettier */
import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthGuard } from '@nestjs/passport';
import { Repository } from 'typeorm';
import { ServiceProvider } from 'src/service-provider/entities/service-provider.entity';

/**
 * Guard that protects the endpoint from public scraping and network traffic abuse:
 * - Allows external systems via valid `x-api-key` header (checked against service_providers).
 * - Allows Super Admin and authenticated users via valid `Authorization: Bearer <token>`.
 * - Blocks all unauthenticated calls with 401 Unauthorized.
 */
@Injectable()
export class ApiKeyGuard extends AuthGuard(['admin-jwt', 'vendor-gas', 'user-jwt', 'external_user-jwt', 'guest-jwt']) {
  constructor(
    @InjectRepository(ServiceProvider)
    private readonly serviceProviderRepository: Repository<ServiceProvider>,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey: string = request.headers['x-api-key'];
    const authHeader: string = request.headers['authorization'];

    // 1. If API key is provided, validate against service_providers table
    if (apiKey) {
      const provider = await this.serviceProviderRepository.findOne({
        where: { api_key: apiKey },
      });

      if (!provider) {
        throw new UnauthorizedException('Invalid or missing API key');
      }

      return true;
    }

    // 2. If Bearer token is provided, validate via JWT strategies (Super Admin, Vendor, User)
    if (authHeader) {
      try {
        const canPass = await super.canActivate(context);
        return !!canPass;
      } catch (error) {
        throw new UnauthorizedException('Invalid or expired token');
      }
    }

    // 3. Neither was provided -> block unauthorized access
    throw new UnauthorizedException('Authentication required: Valid x-api-key or Bearer token must be provided');
  }

  handleRequest(err: any, user: any) {
    if (err || !user || user.role === 'order_guest') {
      throw err || new UnauthorizedException('Invalid or expired token');
    }
    return user;
  }
}
