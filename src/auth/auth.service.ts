import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as moment from 'moment';
import { AdminService } from 'src/admin/admin.service';
import { Admin } from 'src/admin/entities/admin.entity';
import { ConfigurationService } from 'src/configuration/configuration.service';
import { User } from 'src/user/entities/user.entity';
import { UserService } from 'src/user/user.service';
import { UserGuestService } from 'src/user/user-guest.service';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { VendorService } from 'src/vendor/vendor.service';
import { CreateAuthDto } from './dto/create-auth.dto';
import { UpdateAuthDto } from './dto/update-auth.dto';
import { MailService } from 'src/mail/mail.service';
import { SubAdminService } from 'src/sub_admin/sub_admin.service';
import { SubVendorsService } from 'src/sub_vendors/sub_vendors.service';
import { STATUS } from 'src/utils/types';
import { getToken, refreshTokenGAS } from 'src/common/helpers/gas.helper';

@Injectable()
export class AuthService {
  async checkAccount(data: {
    checkout?: boolean;
    email: string;
    name?: string;
    phone?: string;
    vendor_id?: number;
  }): Promise<{
    is_user_account: boolean;
    is_guest_account: boolean;
    guest_token: string | null;
  }> {
    const email = data?.email;
    if (!email) {
      throw new BadRequestException("Email is required");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const vendorId = Number(data.vendor_id);
    if (!Number.isSafeInteger(vendorId) || vendorId < 1) {
      throw new BadRequestException('Vendor ID is required');
    }

    if (data.checkout) {
      const registered = Boolean(await this.userService.findRegisteredCheckoutUser(normalizedEmail, vendorId));
      return {
        is_user_account: registered,
        is_guest_account: !registered,
        guest_token: this.userGuestService.checkoutToken(normalizedEmail, registered, vendorId),
      };
    }

    // 1. Check if registered user account exists
    const existingUser = await this.userService.findUserByEmail(normalizedEmail, vendorId);
    if (existingUser) {
      return {
        is_user_account: true,
        is_guest_account: false,
        guest_token: null,
      };
    }

    // 2. Check if guest account exists with this email (Option 3B: keep existing untouched)
    const existingGuest = await this.userGuestService.findByEmail(normalizedEmail, vendorId);
    if (existingGuest) {
      const token = this.userGuestService.generateToken(existingGuest.id);
      return {
        is_user_account: false,
        is_guest_account: true,
        guest_token: token,
      };
    }

    // 3. Neither exists -> auto-create guest session with email, name, and phone
    const { guest_token } = await this.userGuestService.createSession({
      email: normalizedEmail,
      name: data?.name,
      phone: data?.phone,
      vendor_id: vendorId,
    });
    return {
      is_user_account: false,
      is_guest_account: false,
      guest_token,
    };
  }

  recordCatalogLogin(id: number) {
    return this.vendorService.recordCatalogLogin(id);
  }

  constructor(
    private readonly adminService: AdminService,
    private readonly vendorService: VendorService,
    private readonly userService: UserService,
    private readonly userGuestService: UserGuestService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly configurationService: ConfigurationService,
    private readonly subAdminService: SubAdminService,
    private readonly subVendorService: SubVendorsService,
  ) {}

  async validateAdmin(email: string, password: string): Promise<Admin | any> {
    const admin: Admin = await this.adminService.findAdminWithPermissions(email);
    if (admin) {
      const isMatch: boolean = bcrypt.compareSync(password, admin.password);
      if (!isMatch) {
        throw new BadRequestException('Invalid email or password');
      }
      return { ...admin, roleType: 'admin' };
    }
  
    // Try sub-admin
    const subAdmin = await this.subAdminService.findByEmail(email);
    if (!subAdmin || !bcrypt.compareSync(password, subAdmin.password)) {
      throw new BadRequestException('Invalid email or password');
    }

    if (subAdmin.status === STATUS.INACTIVE) {
      throw new UnauthorizedException('Sub admin account is inactive. Please contact support.');
    }
    return { ...subAdmin, roleType: 'sub-admin' };
  }

  async validateVendor(email: string, password: string): Promise<Vendor | any> {
    let vendor = null;
    // First check main vendor
    try {
      vendor = await this.vendorService.findVendorByEmail(email);
    } catch (error) {
      if (error instanceof NotFoundException) {
        console.log('Vendor not found in vendor:', email);
      }
    }
    if (vendor) {
      if (!bcrypt.compareSync(password, vendor.password)) {
        throw new BadRequestException('Invalid email or password');
      }
      // if (vendor.status === 'INACTIVE') {
      //   throw new UnauthorizedException('Vendor account is inactive. Please contact support.');
      // }
      return { ...vendor, roleType: 'vendor' };
    }
  
    // Then check sub-vendor
    const subVendor = await this.subVendorService.findByEmail(email); // You need this service
    if (!subVendor || !bcrypt.compareSync(password, subVendor.password)) {
      throw new BadRequestException('Invalid email or password');
    }

    if (subVendor.status === STATUS.INACTIVE) {
      throw new UnauthorizedException('Sub vendor account is inactive. Please contact support.');
    }
  
    return { ...subVendor, roleType: 'sub-vendor' };
  }

  async getVendorById(vendorId: number): Promise<Vendor | any> {
    // First check main vendor
    try {
      const vendor = await this.vendorService.findById(vendorId);
      if (vendor) {
        return { ...vendor, roleType: 'vendor' };
      }
    } catch (error) {
      if (error instanceof NotFoundException) {
        console.log('Vendor not found in main vendors:', vendorId);
      } else {
        // Re-throw if it's not a NotFoundException
        throw error;
      }
    }
  
    // Then check sub-vendor
    try {
      const subVendor = await this.subVendorService.findById(vendorId);
      if (subVendor) {
        if (subVendor.status === STATUS.INACTIVE) {
          throw new UnauthorizedException('Sub vendor account is inactive. Please contact support.');
        }
        return { ...subVendor, roleType: 'sub-vendor' };
      }
    } catch (error) {
      if (!(error instanceof NotFoundException)) {
        // Re-throw if it's not a NotFoundException
        throw error;
      }
    }

    throw new NotFoundException(`Vendor with ID ${vendorId} not found`);
  }

  async getVendorByExternalRefId(externalRefId: number): Promise<Vendor | any> {
    const vendor = await this.vendorService.findByExternalRefId(externalRefId);
    if (!vendor) {
      throw new NotFoundException(`Vendor with externalRefId ${externalRefId} not found`);
    }
    return { ...vendor, roleType: 'vendor' };
  }

  async validateUser(email: string, password: string, vendor_id: number): Promise<User> {
    if (!vendor_id) {
      throw new BadRequestException('Vendor ID is required');
    }

    const user = await this.userService.findUserByEmail(email, vendor_id);

    if (!user || user.vendor?.id !== vendor_id) {
      throw new BadRequestException('Invalid email or vendor');
    }
    if (!user || !bcrypt.compareSync(password, user.password)) {
      throw new BadRequestException('Invalid email or password');
    }
    if (user.status === STATUS.INACTIVE) {
      throw new UnauthorizedException('Your account is inactive. Please contact support.');
    }
    return user;
  }

  async validateUserByPhone(phone: string, password: string, vendor_id: number): Promise<User> {
    if (!vendor_id) {
      throw new BadRequestException('Vendor ID is required');
    }

    const user = await this.userService.findUserByPhone(phone, vendor_id);
    if (!user || user.vendor?.id !== vendor_id) {
      throw new BadRequestException('Invalid email or vendor');
    }
    if (!user || !bcrypt.compareSync(password, user.password)) {
      throw new BadRequestException('Invalid phone number or password');
    }
    if (user.status === STATUS.INACTIVE) {
      throw new UnauthorizedException('Your account is inactive. Please contact support.');
    }
    return user;
  }

  async validateVendorByPhone(
    phone: string,
    password: string,
  ): Promise<Vendor> {
    const vendor = await this.vendorService.findVendorByPhone(phone);
    if (!vendor || !bcrypt.compareSync(password, vendor.password)) {
      throw new BadRequestException('Invalid phone number or password');
    }
    // if (vendor.status === 'INACTIVE') {
    //   throw new UnauthorizedException('Vendor account is inactive. Please contact support.');
    // }
    return vendor;
  }

  async validateAdminByPhone(phone: string, password: string): Promise<Admin> {
    const admin = await this.adminService.findAdminByPhone(phone);
    if (!admin || !bcrypt.compareSync(password, admin.password)) {
      throw new BadRequestException('Invalid phone number or password');
    }
    return admin;
  }

  // async adminLogin(admin: Admin): Promise<any> {
  //   console.log('Admin: ', admin);
  //   const payload = {
  //     email: admin.email,
  //     id: admin.id,
  //     role_name: admin.admin_role_id.name,
  //     permissions: admin.admin_role_id
  //       ? JSON.parse(admin.admin_role_id.module_access || '[]')
  //       : [],
  //   };
  //   console.log('Payload: ', payload);
  //   console.log('id: ', admin.id);
  //   const adminAccessToken = this.jwtService.sign(payload);
  //   return {
  //     access_token: adminAccessToken,
  //   };
  // }

  async generateTokenForAdmin(adminOrSub: any): Promise<any> {
    const accessOptions = this.configurationService.getAdminJwtSignOptions();
    const refreshOptions = this.configurationService.getAdminRefreshJwtSignOptions();
  
    const isSubAdmin = adminOrSub.roleType === 'sub-admin';
  
    const accessPayload = {
      id: adminOrSub.id,
      email: adminOrSub.email,
      role: 'admin',
      roleType: adminOrSub.roleType,
      phone: adminOrSub.phone || null,
    };
  
    const refreshPayload = {
      ...accessPayload,
      tokenType: 'refresh',
    };
  
    const accessToken = this.jwtService.sign(accessPayload, accessOptions);
    const refreshToken = this.jwtService.sign(refreshPayload, refreshOptions);
  
    if (isSubAdmin) {
      await this.subAdminService.updateRefreshToken(adminOrSub.id, refreshToken);
      const formatted = await this.subAdminService.formatSubAdminResponse(adminOrSub);
      const { password, ...rest } = formatted;
      return {
        ...rest,
        role: 'admin',
        access_token: accessToken,
        refresh_token: refreshToken,
      };
    }
  
    await this.adminService.updateRefreshToken(adminOrSub.id, refreshToken);
    const { password, status, is_deleted, remember_token, ...adminData } = adminOrSub;
    return {
      ...adminData,
      role: 'admin',
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  async generateTokenForVendor(vendorOrSub: any, req: any): Promise<any> {
    console.log('Generating tokens for vendor:', vendorOrSub.id);

    const isSubVendor = vendorOrSub.roleType === 'sub-vendor';
    await this.vendorService.assertNotSuspended(isSubVendor ? vendorOrSub.main_vendor.id : vendorOrSub.id);

    const accessPayload = {
      id: vendorOrSub.id,
      email: vendorOrSub.email,
      role: 'vendor',
      roleType: vendorOrSub.roleType,
      phone: vendorOrSub.phone || null,
      main_vendor: isSubVendor ? vendorOrSub.main_vendor.id : null,
    };
    const refreshPayload = {
      id: vendorOrSub.id,
      email: vendorOrSub.email,
      role: 'vendor',
      tokenType: 'refresh',
      phone: vendorOrSub.phone || null,
      main_vendor: isSubVendor ? vendorOrSub.main_vendor.id : null,
    };
    
    const minimalReq = {
      headers: {
        'user-agent': req.headers['user-agent'] || '',
      },
      ip: req.ip || '',
      connection: { remoteAddress: req.connection?.remoteAddress || '' },
      body: { user: accessPayload },
    };

    const accessToken = await getToken(minimalReq);

    let formattedVendorData: any;

    if (isSubVendor) {
      formattedVendorData = await this.subVendorService.formatSubVendorResponse(vendorOrSub);
    } else {
      formattedVendorData = vendorOrSub;
    }

    const {
      password,
      is_deleted,
      auth_token,
      cm_firebase_token,
      refresh_token,
      created_by,
      created_by_role_type,
      modified_by_role_type,
      modified_by,
      version,
      modified_datetime,
      ...cleanedData
    } = formattedVendorData;
    const gasAccess = accessToken?.data?.token || null;
    const gasRefresh = accessToken?.data?.refreshToken || null;

    return {
      ...cleanedData,
      role: 'vendor',
      access_token: gasAccess,
      refresh_token: gasRefresh,
    };
  }

  async generateTokenForUser(user: any): Promise<any> {
    const accessOptions = this.configurationService.getUserJwtSignOptions();
    const refreshOptions =
      this.configurationService.getUserRefreshJwtSignOptions();
    const accessPayload = {
      id: user.id,
      email: user.email,
      role: 'user',
      roleType: 'user',
      phone: user.phone || null,
    };
    const refreshPayload = {
      id: user.id,
      email: user.email,
      role: 'user',
      tokenType: 'refresh',
      phone: user.phone || null,
    };
    const accessToken = this.jwtService.sign(accessPayload, accessOptions);
    const refreshToken = this.jwtService.sign(refreshPayload, refreshOptions);
    // Update refresh token in the database
    await this.userService.updateRefreshToken(user.id, refreshToken);
    const {
      password,
      remember_token,
      is_deleted,
      payment_card_fawry_token,
      temporary_token,
      ...userData
    } = user;
    return {
      ...userData,
      role: 'user',
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  async refreshAccessToken(refreshToken: string, req: any): Promise<any> {
    const payload = this.decodeRefreshToken(refreshToken);
    console.log('Decoded payload:', payload);

    // Explicitly cast the secret to a string
    let secret: string;
    switch (payload.role) {
      case 'admin':
        console.log(
          'Admin secret:',
          this.configurationService.getAdminRefreshJwtSignOptions().secret,
        );
        secret = this.configurationService.getAdminRefreshJwtSignOptions()
          .secret as string;
        break;
      case 'vendor':
        secret = this.configurationService.getVendorRefreshJwtSignOptions()
          .secret as string;
        break;
      case 'user':
        secret = this.configurationService.getUserRefreshJwtSignOptions()
          .secret as string;
        break;
      default:
        throw new UnauthorizedException('Invalid role in token');
    }
    console.log('Decoded secret:', secret);

    const verifiedPayload = this.jwtService.verify(refreshToken, { secret });
    const { id, tokenType, role, email } = verifiedPayload;
    console.log('Decoded verifiedPayload:', verifiedPayload);
    if (tokenType !== 'refresh') {
      throw new UnauthorizedException('Invalid refresh token type');
    }

    // Fetch user based on role
    let user;
    if (role === 'admin') {
      user = await this.adminService.findAdminWithPermissions(email);
      if (!user) {
        user = await this.subAdminService.findByEmail(email);
        if (!user) {
          throw new UnauthorizedException('Invalid or expired refresh token');
        }
        user.roleType = 'sub-admin';
      }
    } else if (role === 'vendor') {
      try {
        user = await this.vendorService.findVendorByEmail(email);
        user.roleType = 'vendor';
      } catch (error) {
        if (error instanceof NotFoundException) {
          user = await this.subVendorService.findByEmail(email);
          if (!user) {
            throw new UnauthorizedException('Invalid or expired refresh token');
          }
          user.roleType = 'sub-vendor';
        } else {
          throw error;
        }
      }
    } else if (role === 'user') {
      user = await this.userService.findById(id);
    }
    console.log('refreshtoken', refreshToken);
    if (!user || refreshToken !== user.refresh_token) {
      console.log('userRefreshToken', user.refresh_token);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Generate new tokens
    if (role === 'admin') {
      return this.generateTokenForAdmin(user);
    }
    if (role === 'vendor') {
      return this.generateTokenForVendor(user, req);
    }
    return this.generateTokenForUser(user);
  }

  private decodeRefreshToken(token: string): any {
    // Decode without verifying to get payload
    return this.jwtService.decode(token) as any;
  }

  async sendForgotPasswordOTP(identifier: string, role: string, vendorId?: number): Promise<any> {
    // Check if identifier is email or phone number
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

    if (!isEmail) {
      throw new BadRequestException('Phone number option coming soon');
    }

    // Validate role input
    if (role !== 'user' && role !== 'vendor') {
      throw new BadRequestException(
        'Invalid role. Must be either "user" or "vendor".',
      );
    }
    if (role === 'user' && (!Number.isSafeInteger(Number(vendorId)) || Number(vendorId) < 1)) {
      throw new BadRequestException('Vendor ID is required');
    }

    // Find the user or vendor based on the role
    let user = null;
    let vendor = null;

    if (role === 'user') {
      user = await this.userService.findUserByEmail(identifier, Number(vendorId));
      if (!user) {
        throw new BadRequestException(
          'User not found with the provided email.',
        );
      }
    } else if (role === 'vendor') {
      vendor = await this.vendorService.findVendorByEmail(identifier);
      if (!vendor) {
        throw new BadRequestException(
          'Vendor not found with the provided email.',
        );
      }
    }

    if (!user && !vendor) {
      throw new BadRequestException('User or Vendor not found');
    }

    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = moment().add(10, 'minutes').toISOString();

    // Save OTP to the respective entity

    if (user) {
      await this.userService.updateUserOTP(user.id, otp, expiresAt);
    } else if (vendor) {
      await this.vendorService.updateVendorOTP(vendor.id, otp, expiresAt);
    }

    // Send OTP via email
    const recipient = user ? user.email : vendor.email;
    await this.mailService.sendOTPEmail(
      { email: recipient, name: user?.name || vendor?.f_name },
      otp,
    );

    return { message: 'OTP sent successfully', email: recipient };
  }

  async verifyForgotPasswordOTP(
    identifier: string,
    role: string,
    otp: string,
    vendorId?: number,
  ): Promise<any> {
    // Check if identifier is email or phone number
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

    if (!isEmail) {
      throw new BadRequestException('Phone number option coming soon');
    }

    // Validate role input
    if (role !== 'user' && role !== 'vendor') {
      throw new BadRequestException(
        'Invalid role. Must be either "user" or "vendor".',
      );
    }
    if (role === 'user' && (!Number.isSafeInteger(Number(vendorId)) || Number(vendorId) < 1)) {
      throw new BadRequestException('Vendor ID is required');
    }

    // Find the user or vendor based on the role
    let user = null;
    let vendor = null;

    if (role === 'user') {
      user = await this.userService.findUserByEmail(identifier, Number(vendorId));
      if (!user) {
        throw new BadRequestException(
          'User not found with the provided email.',
        );
      }
    } else if (role === 'vendor') {
      vendor = await this.vendorService.findVendorByEmail(identifier);
      if (!vendor) {
        throw new BadRequestException(
          'Vendor not found with the provided email.',
        );
      }
    }

    if (!user && !vendor) {
      throw new BadRequestException('User or Vendor not found');
    }

    const storedOtp = user ? user.temporary_otp : vendor.temporary_otp;
    const expiresAt = user ? user.temp_otp_exp : vendor.temp_otp_exp;

    if (!storedOtp || moment().isAfter(moment(expiresAt))) {
      throw new BadRequestException('OTP has expired');
    }

    if (storedOtp !== otp) {
      throw new BadRequestException('Invalid OTP');
    }

    return { message: 'OTP verified successfully' };
  }

  async resetPassword(
    identifier: string,
    role: string,
    otp: string,
    newPassword: string,
    vendorId?: number,
  ): Promise<any> {
    // Verify OTP before updating password
    await this.verifyForgotPasswordOTP(identifier, role, otp, vendorId);

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    let entityUpdated = false;

    if (role === 'user') {
      const user = await this.userService.findUserByEmail(identifier, Number(vendorId));
      if (user) {
        await this.userService.updatePassword(user.id, hashedPassword);
        entityUpdated = true;
      }
    } else if (role === 'vendor') {
      const vendor = await this.vendorService.findVendorByEmail(identifier);
      if (vendor) {
        await this.vendorService.updatePassword(vendor.id, hashedPassword);
        entityUpdated = true;
      }
    }

    if (!entityUpdated) {
      throw new BadRequestException(
        `No ${role} found with the provided email.`,
      );
    }

    return { message: 'Password reset successfully' };
  }

  create(createAuthDto: CreateAuthDto) {
    return 'This action adds a new auth';
  }

  findAll() {
    return `This action returns all auth`;
  }

  findOne(id: number) {
    return `This action returns a #${id} auth`;
  }

  update(id: number, updateAuthDto: UpdateAuthDto) {
    return `This action updates a #${id} auth`;
  }

  remove(id: number) {
    return `This action removes a #${id} auth`;
  }
}
