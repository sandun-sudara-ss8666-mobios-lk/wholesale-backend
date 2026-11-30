import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { AdminAccessTokenPayload } from "src/utils/types";

@Injectable()
export class VendorJwtStrategy extends PassportStrategy(Strategy, 'vendor-jwt') {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('SELLER_JWT_SECRET'),
    });
    // console.log('VendorJwtStrategy initialized');
  }

  async validate(payload: AdminAccessTokenPayload) {
    // console.log('VendorJwtStrategy payload:', payload);
    // console.log('VendorJwtStrategy secret:', this.configService.get('SELLER_JWT_SECRET'));
    if (payload.role !== 'vendor') {
      throw new UnauthorizedException();
    }
    return payload;
  }
}