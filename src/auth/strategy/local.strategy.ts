import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';
import { AuthService } from '../auth.service';
import * as validator from 'validator';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy, 'local') {
  constructor(private authService: AuthService) {
    super({
      usernameField: 'email',
      passReqToCallback: true,
    });
  }

  async validate(req: any, identifier: string, password: string): Promise<any> {
    const url = req.originalUrl; // Get the URL of the login request
    const vendor_id = req.body.vendor_id;
    console.log(`Login URL: ${url}`); // Debug log

    let role;
    if (url.includes('admin')) {
      role = 'admin';
    } else if (url.includes('vendor')) {
      role = 'vendor';
    } else if (url.includes('user')) {
      role = 'user';
    }

    console.log(`Role inferred: ${role}`); // Debug log

    let user;
    const isEmail = validator.isEmail(identifier); // Check if identifier is email
    if (role === 'admin') {
      user = isEmail
        ? await this.authService.validateAdmin(identifier, password)
        : await this.authService.validateAdminByPhone(identifier, password);
    } else if (role === 'vendor') {
      user = isEmail
        ? await this.authService.validateVendor(identifier, password)
        : await this.authService.validateVendorByPhone(identifier, password);
    } else if (role === 'user') {
      user = isEmail
        ? await this.authService.validateUser(identifier, password, vendor_id)
        : await this.authService.validateUserByPhone(identifier, password, vendor_id);
    } else {
      throw new UnauthorizedException('Invalid role');
    }

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return user;
  }
}
