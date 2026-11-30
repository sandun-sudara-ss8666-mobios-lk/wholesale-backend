import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { AdminAccessTokenPayload } from "src/utils/types";

@Injectable()
export class UserJwtStrategy extends PassportStrategy(Strategy, 'user-jwt') {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('USER_JWT_SECRET'),
    });
    // console.log('UserJwtStrategy initialized');
  }

  async validate(payload: AdminAccessTokenPayload) {
    // console.log('UserJwtStrategy payload:', payload);
    // console.log('UserJwtStrategy secret:', this.configService.get('User_JWT_SECRET'));
    if (payload.role !== 'user') {
      throw new UnauthorizedException();
    }
    return payload;
  }
}