import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AdminAccessTokenPayload } from 'src/utils/types';

@Injectable()
export class ExternalUserJwtStrategy extends PassportStrategy(Strategy, 'external_user-jwt') {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('EXTERNAL_USER_JWT_SECRET'),
    });
    // console.log('AdminJwtStrategy initialized');
  }

  async validate(payload: AdminAccessTokenPayload) {
    // console.log('AdminJwtStrategy payload:', payload);
    // console.log('AdminJwtStrategy secret:', this.configService.get('ADMIN_JWT_SECRET'));
    if (payload.role !== 'external_user') {
      throw new UnauthorizedException();
    }
    return payload;
  }
}