import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UserService } from '../user/user.service';
import { UserGuestService } from '../user/user-guest.service';
import { AdminService } from '../admin/admin.service';
import { VendorService } from '../vendor/vendor.service';
import { JwtService } from '@nestjs/jwt';
import { MailService } from '../mail/mail.service';
import { ConfigurationService } from '../configuration/configuration.service';
import { SubAdminService } from '../sub_admin/sub_admin.service';
import { SubVendorsService } from '../sub_vendors/sub_vendors.service';
import { BadRequestException } from '@nestjs/common';

describe('AuthService - checkAccount (POST /auth/check)', () => {
  let authService: AuthService;
  let mockUserService: any;
  let mockUserGuestService: any;

  beforeEach(async () => {
    mockUserService = {
      findUserByEmail: jest.fn(),
    };

    mockUserGuestService = {
      findByEmail: jest.fn(),
      generateToken: jest.fn().mockReturnValue('mock_existing_guest_token'),
      createSession: jest.fn().mockResolvedValue({ guest_token: 'mock_new_guest_token' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: mockUserService },
        { provide: UserGuestService, useValue: mockUserGuestService },
        { provide: AdminService, useValue: {} },
        { provide: VendorService, useValue: {} },
        { provide: JwtService, useValue: {} },
        { provide: MailService, useValue: {} },
        { provide: ConfigurationService, useValue: {} },
        { provide: SubAdminService, useValue: {} },
        { provide: SubVendorsService, useValue: {} },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  it('should return is_user_account: true if user exists', async () => {
    mockUserService.findUserByEmail.mockResolvedValue({ id: 10, email: 'user@example.com' });

    const result = await authService.checkAccount({ email: 'user@example.com', vendor_id: 2 });

    expect(result).toEqual({
      is_user_account: true,
      is_guest_account: false,
      guest_token: null,
    });
    expect(mockUserService.findUserByEmail).toHaveBeenCalledWith('user@example.com', 2);
    expect(mockUserGuestService.findByEmail).not.toHaveBeenCalled();
    expect(mockUserGuestService.createSession).not.toHaveBeenCalled();
  });

  it('should return is_guest_account: true and guest_token if guest exists with email (3B: keep existing untouched)', async () => {
    mockUserService.findUserByEmail.mockResolvedValue(null);
    mockUserGuestService.findByEmail.mockResolvedValue({ id: 101, email: 'guest@example.com' });

    const result = await authService.checkAccount({ email: 'guest@example.com', name: 'New Name', vendor_id: 2 });

    expect(result).toEqual({
      is_user_account: false,
      is_guest_account: true,
      guest_token: 'mock_existing_guest_token',
    });
    expect(mockUserGuestService.generateToken).toHaveBeenCalledWith(101);
    expect(mockUserGuestService.createSession).not.toHaveBeenCalled();
  });

  it('should auto-create guest session with email, name, and phone if neither user nor guest exists', async () => {
    mockUserService.findUserByEmail.mockResolvedValue(null);
    mockUserGuestService.findByEmail.mockResolvedValue(null);

    const result = await authService.checkAccount({
      email: 'newperson@example.com',
      name: 'New Person',
      phone: '0712345678',
      vendor_id: 2,
    });

    expect(result).toEqual({
      is_user_account: false,
      is_guest_account: false,
      guest_token: 'mock_new_guest_token',
    });
    expect(mockUserGuestService.createSession).toHaveBeenCalledWith({
      email: 'newperson@example.com',
      name: 'New Person',
      phone: '0712345678',
      vendor_id: 2,
    });
  });

  it('issues a checkout-only token without provisioning or changing a user', async () => {
    mockUserService.findRegisteredCheckoutUser = jest.fn().mockResolvedValue({ id: 10 });
    mockUserGuestService.checkoutToken = jest.fn().mockReturnValue('order-only');
    const result = await authService.checkAccount({ email: ' USER@example.com ', checkout: true, vendor_id: 2 });
    expect(result).toMatchObject({ is_user_account: true, guest_token: 'order-only' });
    expect(mockUserGuestService.checkoutToken).toHaveBeenCalledWith('user@example.com', true, 2);
    expect(mockUserGuestService.createSession).not.toHaveBeenCalled();
  });

  it('should throw BadRequestException if email is empty', async () => {
    await expect(authService.checkAccount({ email: '', vendor_id: 2 })).rejects.toThrow(BadRequestException);
  });

  it('requires a shop vendor for account discovery', async () => {
    await expect(authService.checkAccount({ email: 'user@example.com' })).rejects.toThrow('Vendor ID is required');
  });
});
