import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Not, Raw, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ADDRESS_TYPE, STATUS, USER_TYPE } from '../utils/types';

@Injectable()
export class UserGuestService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private createGuestUser(profile: Partial<Pick<User, 'email' | 'name' | 'phone'>> = {}, vendorId?: number): Promise<User> {
    const guest = this.userRepository.create({
      ...profile,
      user_type: USER_TYPE.GUEST,
      status: STATUS.ACTIVE,
      is_active: true,
      ...(vendorId ? { vendor: { id: vendorId } } : {}),
    });
    return this.userRepository.save(guest);
  }

  // Contact submission is not authentication: never issue tokens or update an existing profile.
  async findOrCreateContactUser(data: { email: string; name?: string; phone?: string }): Promise<User> {
    const email = data.email.trim().toLowerCase();
    const emailFilter = Raw((alias) => `LOWER(TRIM(${alias})) = :email`, { email });
    const registered = await this.userRepository.findOne({
      where: { email: emailFilter, user_type: Not(USER_TYPE.GUEST), is_deleted: false },
      order: { id: 'ASC' },
    });
    if (registered) return registered;
    const guest = await this.userRepository.findOne({
      where: { email: emailFilter, user_type: USER_TYPE.GUEST, is_deleted: false },
      order: { id: 'ASC' },
    });
    if (guest) return guest;
    return this.createGuestUser({
      email, name: data.name || null, phone: data.phone || null,
    });
  }

  // ─── Legacy: find or create guest user by ID ────────────────────────────────
  async getUserGuest(id: string | number): Promise<any> {
    const numericId = Number(id);
    if (numericId && !isNaN(numericId)) {
      const user = await this.userRepository.findOne({
        where: { id: numericId },
      });
      if (user) return user;
    }

    return this.createGuestUser();
  }

  // ─── Generate JWT guest_token for a user.id ────────────────────────────────
  checkoutToken(email: string, registered: boolean, vendorId?: number): string {
    return this.jwtService.sign({ role: 'order_guest', email, registered, vendorId }, {
      secret: this.configService.get<string>('GUEST_JWT_SECRET'),
      expiresIn: '5m',
    });
  }

  generateToken(userId: number): string {
    return this.jwtService.sign(
      { sub: userId, role: 'guest_user' },
      {
        secret: this.configService.get<string>('GUEST_JWT_SECRET'),
        expiresIn: this.configService.get<string>('GUEST_JWT_EXPIRY') ?? '30d',
      },
    );
  }

  // ─── Create a guest session and return a JWT guest_token ───────────────────
  async createSession(data?: {
    email?: string;
    name?: string;
    phone?: string;
    vendor_id?: number;
  }): Promise<{ guest_token: string; user_id: number }> {
    const email = data?.email?.trim().toLowerCase();

    if (email) {
      if (!Number.isSafeInteger(Number(data?.vendor_id)) || Number(data.vendor_id) < 1) {
        throw new BadRequestException('Vendor ID is required for a guest email');
      }
      // If a guest account already exists with this email, reuse it and update name/phone
      const existingGuest = await this.findByEmail(email, Number(data.vendor_id));
      if (existingGuest) {
        if (data.name !== undefined) existingGuest.name = data.name;
        if (data.phone !== undefined) existingGuest.phone = data.phone;
        const saved = await this.userRepository.save(existingGuest);
        const guest_token = this.generateToken(saved.id);
        return { guest_token, user_id: saved.id };
      }
    }

    // Create a new guest user
    const guest = await this.createGuestUser({
      email: email ?? null,
      name: data?.name ?? null,
      phone: data?.phone ?? null,
    }, email ? Number(data.vendor_id) : undefined);
    const guest_token = this.generateToken(guest.id);

    return { guest_token, user_id: guest.id };
  }

  // ─── Find guest by email ───────────────────────────────────────────────────
  async findByEmail(email: string, vendorId: number): Promise<User | null> {
    if (!email) return null;
    const normalizedEmail = email.trim().toLowerCase();
    return this.userRepository.findOne({
      where: { email: normalizedEmail, user_type: USER_TYPE.GUEST, vendor: { id: vendorId } },
    });
  }

  // ─── Validate guest token and return user.id ───────────────────────────────
  async validateToken(token: string): Promise<number> {
    try {
      const payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('GUEST_JWT_SECRET'),
      });
      if (payload.role !== 'guest_user') {
        throw new UnauthorizedException('Invalid guest token');
      }
      return Number(payload.sub);
    } catch {
      throw new UnauthorizedException('Invalid or expired guest token');
    }
  }

  // ─── Save checkout profile against the user.id ─────────────────────────────
  async saveProfile(
    userId: number,
    profile: {
      name?: string;
      email?: string;
      phone?: string;
    },
  ): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('Guest user not found');

    if (profile.name !== undefined) user.name = profile.name;
    if (profile.email !== undefined) user.email = profile.email;
    if (profile.phone !== undefined) user.phone = profile.phone;

    await this.userRepository.save(user);
  }

  // ─── Retrieve saved checkout profile ───────────────────────────────────────
  async getProfile(userId: number): Promise<{
    name: string | null;
    email: string | null;
    phone: string | null;
    shipping: Record<string, any> | null;
  }> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['address'],
    });
    if (!user) throw new NotFoundException('Guest user not found');

    const defaultShipping =
      user.address?.find(
        (a) => a.type === ADDRESS_TYPE.SHIPPING && a.is_default === 'Y',
      ) ||
      user.address?.find((a) => a.type === ADDRESS_TYPE.SHIPPING) ||
      user.address?.[0] ||
      null;

    const shipping = defaultShipping
      ? {
          name: defaultShipping.contact_name,
          contact_name: defaultShipping.contact_name,
          phone: defaultShipping.contact_phone,
          contact_phone: defaultShipping.contact_phone,
          email: defaultShipping.email,
          address: defaultShipping.address,
          city: defaultShipping.city,
          country: defaultShipping.country,
          zip_code: defaultShipping.zip_code,
          address_type: defaultShipping.address_type,
        }
      : null;

    return {
      name: user.name,
      email: user.email,
      phone: user.phone,
      shipping,
    };
  }

  // ─── Utility: load guest user by ID ────────────────────────────────────────
  async findById(userId: number): Promise<User | null> {
    return this.userRepository.findOne({ where: { id: userId } });
  }
}
