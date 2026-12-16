import { ForbiddenException, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import fetch from 'node-fetch';
import { Request } from 'express';
import { VendorService } from '../../vendor/vendor.service';

@Injectable()
export class VendorGasStrategy extends PassportStrategy(Strategy, 'vendor-gas') {
  constructor(private readonly vendors: VendorService) {
    super();
  }

  async validate(req: Request) {
    const authorizationHeader = req.headers['authorization'] as string | undefined;
    const userAgent = req.headers['user-agent'] as string | undefined;
    const clientIp =
      (req as any).ip ||
      (req as any).connection?.remoteAddress ||
      'unknown';

    // If there is no Authorization header, this strategy just "opts out"
    // and lets other strategies (admin-jwt, user-jwt, external_user-jwt) try.
    if (!authorizationHeader) {
      return null;
    }

    const token = authorizationHeader.startsWith('Bearer ')
      ? authorizationHeader.substring(7)
      : authorizationHeader;

    try {
      const gasRes = await fetch(
        `${process.env.GAS_BASE_URL}/auth/validate-token`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': userAgent || '',
            'X-Client-IP': clientIp,
          },
          body: JSON.stringify({ token }),
        },
      );

      // If GAS says the token is invalid, treat it as a failed strategy
      // (return null) instead of throwing — this allows other strategies
      // like user-jwt to handle the request.
      if (gasRes.status !== 200) {
        return null;
      }

      const gasJson = await gasRes.json();
      const userPayload = gasJson?.data?.user?.payload;

      if (!userPayload) {
        // Bad payload from GAS → also fail silently for this strategy
        return null;
      }

      // Successful GAS validation → return a vendor-style user object
      const roleType = userPayload.roleType || 'vendor';
      const vendorId = roleType === 'sub-vendor' ? userPayload.main_vendor : userPayload.id;
      const ownerId = Number(vendorId?.id ?? vendorId);
      if (!Number.isSafeInteger(ownerId) || ownerId < 1) return null;
      await this.vendors.assertNotSuspended(ownerId);
      return {
        id: userPayload.id,
        email: userPayload.email,
        role: 'vendor',
        roleType,
        main_vendor: userPayload.main_vendor || null,
      };
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      // Network / GAS server error: don't break other auth flows.
      // Log it if you want, but return null so other strategies can run.
      console.error('Error validating GAS token:', err);
      return null;
    }
  }
}
