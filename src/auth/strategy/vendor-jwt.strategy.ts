import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { AdminAccessTokenPayload } from "src/utils/types";
import { VendorService } from '../../vendor/vendor.service';

@Injectable()
export class VendorJwtStrategy extends PassportStrategy(Strategy, 'vendor-jwt') {
  constructor(private readonly configService: ConfigService, private readonly vendors: VendorService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('SELLER_JWT_SECRET'),
    });
    // console.log('VendorJwtStrategy initialized');
  }

  async validate(payload: AdminAccessTokenPayload & { roleType?: string; main_vendor?: number }) {
    // console.log('VendorJwtStrategy payload:', payload);
    // console.log('VendorJwtStrategy secret:', this.configService.get('SELLER_JWT_SECRET'));
    if (payload.role !== 'vendor') {
      throw new UnauthorizedException();
    }
    const ownerId = Number(payload.roleType === 'sub-vendor' ? payload.main_vendor : payload.id);
    if (!Number.isSafeInteger(ownerId) || ownerId < 1) throw new UnauthorizedException();
    await this.vendors.assertNotSuspended(ownerId);
    return payload;
  }
}
