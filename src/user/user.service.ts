import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { RegisterUserrDto } from './dto/register-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import {validateParams} from "../common/helpers/validator.helper";
import {ExcelExportHelper, paginate} from "../common/helpers/common.helper";
import { ChangePasswordDto } from './dto/change-password.dto';
import * as svgCaptcha from 'svg-captcha';
import { plainToClass, plainToInstance } from 'class-transformer';
import { MailService } from 'src/mail/mail.service';
import { EMAIL_CONFIG_TYPE, STATUS, USER_TYPE } from 'src/utils/types';
import { Vendor } from 'src/vendor/entities/vendor.entity';
const captchaStore = new Map<string, string>()

@Injectable()
export class UserService {



  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
    private readonly mailService: MailService,
  ) {}

  async createUser(registerUserDto: RegisterUserrDto): Promise<any> {
    if(!registerUserDto.vendor_id) {
      throw new NotFoundException("Vendor id is required.")
    }
    const vendor = await this.vendorRepository.findOneBy({id:registerUserDto.vendor_id})

    if(!vendor) {
      throw new NotFoundException("Vendor not found.")
    }
    const existingUser = await this.userRepository
      .createQueryBuilder('user')
      .where('user.email = :email', { email: registerUserDto.email })
      .andWhere('user.vendorId = :vendorId', { vendorId: registerUserDto.vendor_id })
      .getOne();

    if (existingUser) {
      throw new BadRequestException('Email already exists for this vendor.');
    }

    const existingPhone = await this.userRepository
      .createQueryBuilder('user')
      .where('user.phone = :phone', { phone: registerUserDto.phone })
      .andWhere('user.vendorId = :vendorId', { vendorId: registerUserDto.vendor_id })
      .getOne();

    if (existingPhone) {
      throw new BadRequestException('Phone number already exists for this vendor.');
    }
    try {
      // Hash the password
      const hashedPassword = await bcrypt.hash(registerUserDto.password, 10);
      const name = registerUserDto.f_name + ' ' + registerUserDto.l_name;

      const status = registerUserDto.user_type === USER_TYPE.CORPORATE
        ? STATUS.INACTIVE
        : STATUS.ACTIVE;

      // Create the user object with the hashed password
      const userData = {
        ...registerUserDto,
        password: hashedPassword,
        name: name,
        status: status,
        vendor: vendor,
      };

      const user = this.userRepository.create(userData);

      // Save the user to the database
      const savedUser = await this.userRepository.save(user);

      // Send welcome email after successful registration
      if (registerUserDto.user_type === USER_TYPE.CORPORATE) {
        await this.mailService.sendCustomEmail(
          { email: savedUser.email, name: savedUser.name },
          'Welcome to Marketplace!',
          'Thank you for registering with us as a corporate client.',
          'A sales person will contact you within 3 working days.',
          EMAIL_CONFIG_TYPE.REGISTRATION,
        );
      } else {
        await this.mailService.sendCustomEmail(
          { email: savedUser.email, name: savedUser.name },
          'Welcome to Marketplace!',
          'Thank you for registering with us. We are excited to have you onboard!',
          'If you have any questions, feel free to reach out to our support team.',
          EMAIL_CONFIG_TYPE.REGISTRATION,
        );
      }

      return savedUser;
    } catch (error) {
      console.error('Error creating user:', error);
      throw new InternalServerErrorException(
        'Failed to create user. Please try again.',
      );
    }
  }

  async updateUser(updateUserDto: UpdateUserDto): Promise<User> {
    validateParams(updateUserDto, ['id']);
    const { id, email, phone, f_name, l_name, image, company_name, company_contact_number, designation, br_document, br_number } = updateUserDto;
    // Find the user by ID
    const user = await this.userRepository.findOne({ where: { id }, relations: ['vendor'] });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    // Validate and update user details
    if (email && email !== user.email) {
      const existingEmailUser = await this.userRepository.findOne({ where: { email, vendor: { id: user.vendor?.id } } });
      if (existingEmailUser && existingEmailUser.id !== user.id) {
        throw new NotFoundException('Email already exists. Please use a different email.');
      }
    }
    if (phone && phone !== user.phone) {
      const existingPhoneUser = await this.userRepository.findOne({ where: { phone, vendor: { id: user.vendor?.id } } });
      if (existingPhoneUser && existingPhoneUser.id !== user.id) {
        throw new NotFoundException('Phone number already exists. Please use a different phone number.');
      }
    }
    try {
      if (email) user.email = email;
      if (phone) user.phone = phone;
      if (f_name) user.f_name = f_name;
      if (l_name) user.l_name = l_name;
      if (image) user.image = image;
      if (company_name) user.company_name = company_name;
      if (company_contact_number) user.company_contact_number = company_contact_number;
      if (designation) user.designation = designation;
      if (br_document) user.br_document = br_document;
      if (br_number) user.br_number = br_number;

      return await this.userRepository.save(user);
    } catch (error) {
      console.error('Error updating user:', error);
      throw new InternalServerErrorException('Failed to update user. Please try again.');
    }
  }

  async changePassword(changePasswordDto: ChangePasswordDto): Promise<string> {
    validateParams(changePasswordDto, ['id', 'currentPassword', 'newPassword']);
    const { id: userId, currentPassword, newPassword } = changePasswordDto;
    // Find the user by ID
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Verify the current password
    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    // Prevent setting the new password as the current password
    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      throw new BadRequestException('This password was used previously. Please choose a new one.');
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update the password in the database
    user.password = hashedPassword;
    await this.userRepository.save(user);

    // Send email notification about password change
    await this.mailService.sendCustomEmail(
      { email: user.email, name: user.name },
      'Your Password Has Been Changed',
      'We wanted to let you know that your password has been successfully changed.',
      'If you did not make this change, please contact our support team immediately.',
      EMAIL_CONFIG_TYPE.NOTIFICATION,
    );

    return 'Password changed successfully';
  }

  async usertStatusUpdate(id: number, status: STATUS): Promise<User> {

    if (!Object.values(STATUS).includes(status as STATUS)) {
      throw new BadRequestException(
        `Invalid status '${status}'. Allowed values are: ${Object.values(STATUS).join(', ')}`
      );
    }

    const user :User= await this.userRepository.findOne({
      where: {id: id},
    });
    user.status = status;
    await this.userRepository.save(user);

    return plainToInstance(User, user);
  }

  async findRegisteredCheckoutUser(email: string, vendorId: number) {
    return this.userRepository.createQueryBuilder('user')
      .where('user.email = :email AND user.user_type <> :guest AND user.is_deleted = false',
        { email, guest: USER_TYPE.GUEST })
      .andWhere('user.vendorId = :vendorId', { vendorId })
      .getOne();
  }

  async findUserByEmail(email: string, vendorId: number): Promise<User> {
    return this.userRepository
      .createQueryBuilder('user')
      .leftJoin('user.vendor', 'vendor')
      .where('user.email = :email', { email })
      .andWhere('vendor.id = :vendorId', { vendorId })
      .addSelect(['vendor.id'])
      .getOne();
  }

  async findUserByPhone(phone: string, vendorId: number): Promise<User> {
    return this.userRepository
      .createQueryBuilder('user')
      .leftJoin('user.vendor', 'vendor')
      .where('user.phone = :phone', { phone })
      .andWhere('vendor.id = :vendorId', { vendorId })
      .addSelect(['vendor.id'])
      .getOne();
  }

  async updateUserOTP(id: number, otp: string, expiresAt: string) {
    await this.userRepository.update(id, { temporary_otp: otp, temp_otp_exp: expiresAt });
  }

  async updatePassword(id: number, password: string) {
    await this.userRepository.update(id, { password });
  }

  async updateRefreshToken(userId: number, refreshToken: string) {
    await this.userRepository.update(userId, {
      refresh_token: refreshToken,
    });
  }

  async findById(id: number): Promise<User> {
    return this.userRepository.findOne({ where: { id } });
  }

  async viewUser(id: number): Promise<User> {
    const user = this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return plainToClass(User, user);
  }

  create(createUserDto: CreateUserDto) {
    return 'This action adds a new user';
  }

  findAll() {
    return `This action returns all user`;
  }

  findOne(id: number) {
    return `This action returns a #${id} user`;
  }

  update(id: number, updateUserDto: UpdateUserDto) {
    return `This action updates a #${id} user`;
  }

  remove(id: number) {
    return `This action removes a #${id} user`;
  }

    async listCustomer(createUserDto: CreateUserDto) {
      const {name, vendor_id, sub_admin_id, page, limit } = createUserDto;

      validateParams(createUserDto,['limit','page'])

      const query = this.userRepository
        .createQueryBuilder('users')
        .leftJoin('users.orders', 'orders')
        .leftJoin('orders.orderProducts', 'orderProducts')
        .leftJoin('orderProducts.product', 'product')
        .leftJoin('product.shop', 'shop')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoin('vendor.sub_admin', 'sub_admin');


      // Filter by name (partial match)
      if (name) {
        query.andWhere('users.name LIKE :name', { name: `%${name}%` });
      }

      if (vendor_id) {
        query.andWhere('vendor.id = :vendor_id', { vendor_id });
      }

      if (sub_admin_id) {
        query.andWhere('sub_admin.id = :sub_admin_id', { sub_admin_id });
      }

      query.distinct(true);
      query.orderBy('users.created_datetime', 'DESC');

      // Pagination
      return paginate(query, page, limit);
    }

    async exportCustomersToExcel(createUserDto: CreateUserDto, res: any) {
      const {name, vendor_id, sub_admin_id} = createUserDto;

      const query = this.userRepository
        .createQueryBuilder('users')
        .leftJoin('users.orders', 'orders')
        .leftJoin('orders.orderProducts', 'orderProducts')
        .leftJoin('orderProducts.product', 'product')
        .leftJoin('product.shop', 'shop')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoin('vendor.sub_admin', 'sub_admin');

      // Filter by name (partial match)
      if (name) {
        query.andWhere('users.name LIKE :name', { name: `%${name}%` });
      }

      if (vendor_id) {
        query.andWhere('vendor.id = :vendor_id', { vendor_id });
      }

      if (sub_admin_id) {
        query.andWhere('sub_admin.id = :sub_admin_id', { sub_admin_id });
      }

      query.orderBy('users.created_datetime', 'DESC');
      const users = await query.getMany();

      // Define Excel headers
      const headers = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Created Date', key: 'created_datetime', width: 25 },
        { header: 'First Name', key: 'f_name', width: 25 },
        { header: 'Last Name', key: 'l_name', width: 25 },
        { header: 'Phone', key: 'phone', width: 25 },
        { header: 'Email', key: 'email', width: 30 },
        { header: 'Customer Type', key: 'user_type', width: 25 },
        { header: 'Status', key: 'status', width: 25 },
      ];

      // Format data (if needed)
      const data = users.map((user) => ({
        id: user.id,
        created_datetime: user.created_datetime
          ? new Date(user.created_datetime).toLocaleDateString('en-GB')
          : '',
        f_name: user.f_name,
        l_name: user.l_name,
        phone: user.phone,
        email: user.email,
        user_type: user.user_type,
        status: user.status,
      }));

      const fileName = `user_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;

      await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
    }



  async generateCaptcha(captchaDto){
    let defCaptcha = {
      size: 6, // Number of characters
      noise: 1, // Noise level
      color: false, // Enable colors
      ignoreChars: '0o1iIlO', // Avoid confusing characters
    }
    if(captchaDto){
      defCaptcha = captchaDto;
    }
    const captcha = svgCaptcha.create(defCaptcha);

    const captchaId = Date.now().toString(); // Use timestamp as a unique ID
    captchaStore.set(captchaId, captcha.text);

    return {
      captchaId,
      captchaSvg: captcha.data, // Return the SVG
    };
  }



  async validateCaptcha(captchaId: string, captchaText: string) {
    const storedCaptcha = captchaStore.get(captchaId);
    if (!storedCaptcha) {
      return 'INVALID'; // Invalid or expired captcha
    }

    if (storedCaptcha === captchaText) {
      captchaStore.delete(captchaId); // Remove captcha after validation
      return 'VALIDATED';
    }
    return 'INVALID'; // Invalid captcha
  }


}
