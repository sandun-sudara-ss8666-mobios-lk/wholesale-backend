import { Body, Controller, Get, Headers, HttpStatus, Post, UnauthorizedException } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { handleApiResponse } from '../common/helpers/response.helper';
import { UserGuestService } from './user-guest.service';
import { CreateGuestSessionDto } from './dto/create-guest-session.dto';

@Controller('guest')
export class UserGuestController {
  constructor(private readonly userGuestService: UserGuestService) {}

  // ─── Legacy ───────────────────────────────────────────────────────────────
  @Public()
  @Post('get')
  async getUserGuest(@Body('id') id: string) {
    try {
      const payload = await this.userGuestService.getUserGuest(id ? id : '');
      return handleApiResponse(
        'Guest User fetch successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch guest user',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  // ─── POST /guest/session ──────────────────────────────────────────────────
  @Public()
  @Post('session')
  async createSession(@Body() dto?: CreateGuestSessionDto) {
    try {
      const payload = await this.userGuestService.createSession(dto);
      return handleApiResponse(
        'Guest session created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        error.message || 'Failed to create guest session',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  // ─── GET /guest/checkout-profile ─────────────────────────────────────────
  @Public()
  @Get('checkout-profile')
  async getCheckoutProfile(@Headers('x-guest-token') guestToken: string) {
    try {
      if (!guestToken) {
        throw new UnauthorizedException('X-Guest-Token header is required');
      }
      const guestId = await this.userGuestService.validateToken(guestToken);
      const profile = await this.userGuestService.getProfile(guestId);
      return handleApiResponse(
        'Checkout profile fetched successfully',
        HttpStatus.OK,
        profile,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetch checkout profile',
        HttpStatus.UNAUTHORIZED,
        null,
        error,
      );
    }
  }
}
