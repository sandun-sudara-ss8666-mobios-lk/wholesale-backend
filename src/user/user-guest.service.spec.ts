import { Test, TestingModule } from '@nestjs/testing';
import { UserGuestService } from './user-guest.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

describe('UserGuestService', () => {
  let service: UserGuestService;
  let mockUserRepository: any;
  let jwtService: JwtService;

  const mockGuest: Partial<User> = {
    id: 101,
    name: 'John Doe',
    email: 'john@example.com',
    phone: '0771234567',
    address: [
      {
        id: 1,
        contact_name: 'John Doe',
        contact_phone: '0771234567',
        email: 'john@example.com',
        address: '123 Main St',
        city: 'Colombo',
        country: 'LK',
        zip_code: '00100',
        address_type: 'HOME',
        type: 'SHIPPING',
        is_default: 'Y',
      } as any,
    ],
  };

  beforeEach(async () => {
    mockUserRepository = {
      create: jest.fn().mockImplementation((dto) => ({ id: 101, ...dto })),
      save: jest.fn().mockImplementation((entity) => Promise.resolve({ id: 101, ...entity })),
      findOne: jest.fn().mockImplementation(({ where }) => {
        if (where?.id === 101) {
          return Promise.resolve({ ...mockGuest });
        }
        if (where?.email === 'john@example.com') {
          return Promise.resolve({ ...mockGuest });
        }
        return Promise.resolve(null);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserGuestService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
        JwtService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'GUEST_JWT_SECRET') return 'test_guest_secret';
              if (key === 'GUEST_JWT_EXPIRY') return '30d';
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<UserGuestService>(UserGuestService);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create an anonymous guest session when no params passed', async () => {
    const result = await service.createSession();
    expect(result).toHaveProperty('guest_token');
    expect(typeof result.guest_token).toBe('string');

    const decoded: any = jwtService.verify(result.guest_token, {
      secret: 'test_guest_secret',
    });
    expect(decoded.sub).toBe(101);
    expect(decoded.role).toBe('guest_user');
  });

  it('should create a guest session with email, name, and phone if email is new', async () => {
    const result = await service.createSession({
      email: 'brandnew@example.com',
      name: 'Brand New',
      phone: '0719999999',
      vendor_id: 2,
    });
    expect(result).toHaveProperty('guest_token');
    expect(mockUserRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'brandnew@example.com',
        name: 'Brand New',
        phone: '0719999999',
      }),
    );
  });

  it('should reuse existing guest session and update name/phone if email already exists', async () => {
    const result = await service.createSession({
      email: 'john@example.com',
      name: 'John Updated',
      phone: '0779999999',
      vendor_id: 2,
    });
    expect(result).toHaveProperty('guest_token');
    expect(mockUserRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 101,
        name: 'John Updated',
        phone: '0779999999',
      }),
    );
  });

  it('should validate guest token and return user id', async () => {
    const { guest_token } = await service.createSession();
    const guestId = await service.validateToken(guest_token);
    expect(guestId).toBe(101);
  });

  it('should retrieve saved checkout profile', async () => {
    const profile = await service.getProfile(101);
    expect(profile).toEqual({
      name: 'John Doe',
      email: 'john@example.com',
      phone: '0771234567',
      shipping: {
        name: 'John Doe',
        contact_name: 'John Doe',
        phone: '0771234567',
        contact_phone: '0771234567',
        email: 'john@example.com',
        address: '123 Main St',
        city: 'Colombo',
        country: 'LK',
        zip_code: '00100',
        address_type: 'HOME',
      },
    });
  });

  it('should save checkout profile updates', async () => {
    await service.saveProfile(101, {
      name: 'Jane Doe',
      email: 'jane@example.com',
    });
    expect(mockUserRepository.save).toHaveBeenCalled();
  });
});
