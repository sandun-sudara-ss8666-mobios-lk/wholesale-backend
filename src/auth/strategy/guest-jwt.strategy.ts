import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class GuestJwtStrategy extends PassportStrategy(Strategy, 'guest-jwt') {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('GUEST_JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    if (payload.role === 'order_guest' && typeof payload.email === 'string') {
      return { role: 'order_guest', email: payload.email, registered: payload.registered === true, vendorId: payload.vendorId };
    }
    if (payload.role !== 'guest_user') {
      throw new UnauthorizedException('Invalid guest token');
    }
    const userId = Number(payload.sub);
    return { id: userId, user_id: userId, guest_id: userId, role: 'guest_user' };
  }
}
