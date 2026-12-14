import {BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException,} from '@nestjs/common';
import {InjectRepository} from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import {Brackets, DataSource, Repository} from 'typeorm';
import {CreateVendorDto} from './dto/create-vendor.dto';
import {RegisterVendorDto} from './dto/register-vendor.dto';
import {UpdateVendorDto} from './dto/update-vendor.dto';
import {Vendor} from './entities/vendor.entity';
import {Shop} from 'src/shop/entities/shop.entity';
import {ShopService} from 'src/shop/shop.service';
import {VendorDto} from './dto/vendor.dto';
import {VendorBankDetails} from './entities/vendor-bank-details.entity';
import {UpdateBankDetailsDto} from './dto/update-vendor-bank-details.dto';
import {plainToClass, plainToInstance} from 'class-transformer';
import {ShopBannerService} from 'src/shop-banner/shop-banner.service';
import {UpdateVendorPasswordDto} from './dto/update-vendor-password.dto';
import {ExcelExportHelper, paginate} from 'src/common/helpers/common.helper';
import {SubscriptionPlan} from '../subscription-plan/entities/subscription-plan.entity';
import {validateParams} from 'src/common/helpers/validator.helper';
import {CheckVendorDto} from './dto/check-vendorDto';
import { BOOLEAN_TYPE, BUNDLE_TYPE, IS_APPROVED_METHOD, STATUS, VENDOR_SUBSCRIPTION_STATUS } from 'src/utils/types';
import { MailService } from 'src/mail/mail.service';
import { BundlePackageVendor } from 'src/bundle-package-vendor/entities/bundle-package-vendor.entity';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { VendorReviewService } from 'src/vendor-review/vendor-review.service';
import { SubAdmin } from 'src/sub_admin/entities/sub_admin.entity';
import { BundleProduct } from 'src/bundle-product/entities/bundle-product.entity';
import { BundleBanner } from 'src/bundle-banner/entities/bundle-banner.entity';
import { Product } from 'src/product/entities/product.entity';
import { ShopBanner } from 'src/shop-banner/entities/shop-banner.entity';
import { randomBytes } from 'crypto';
import { ShopCertificateService } from './shop-certificate.service';
import { Template } from 'src/template/entities/template.entity';

@Injectable()
export class VendorService {
  async recordCatalogLogin(id: number) {
    return this.vendorRepository.manager.transaction(async manager => {
      const vendor = await manager.findOneOrFail(Vendor, { where: { id }, lock: { mode: 'pessimistic_write' } });
      await manager.update(Vendor, id, {
        catalog_previous_login: vendor.catalog_last_login,
        catalog_last_login: () => 'CURRENT_TIMESTAMP(6)',
      });
      return { previousLoginAt: vendor.catalog_last_login, firstLogin: !vendor.catalog_last_login };
    });
  }

  constructor(
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    @InjectRepository(SubscriptionPlan)
    private subscriptionPlanRepository: Repository<SubscriptionPlan>,
    @InjectRepository(BundlePackage)
    private bundlePackageRepository: Repository<BundlePackage>,
    @InjectRepository(BundlePackageVendor)
    private readonly bundlePackageVendorRepository: Repository<BundlePackageVendor>,
    private readonly shopService: ShopService,
    private readonly shopBannerService: ShopBannerService,
    @InjectRepository(VendorBankDetails)
    private readonly vendorBankDetailsRepository: Repository<VendorBankDetails>,
    @InjectRepository(SubAdmin)
    private readonly subAdminRepository: Repository<SubAdmin>,
    @InjectRepository(BundleProduct)
    private readonly bundleProductRepository: Repository<BundleProduct>,
    @InjectRepository(BundleBanner)
    private readonly bundleBannerRepository: Repository<BundleBanner>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ShopBanner)
    private readonly shopBannerRepository: Repository<ShopBanner>,
    @InjectRepository(Template)
    private readonly templateRepository: Repository<Template>,
    private readonly mailService: MailService,
    private readonly vendorReviewService: VendorReviewService,
    private readonly dataSource: DataSource,
    private readonly certificates: ShopCertificateService,
  ) {}

  assertSuperAdmin(user: { role?: string; roleType?: string }) {
    if (user?.role !== 'admin' || user?.roleType !== 'admin') {
      throw new ForbiddenException('Only the super admin can manage vendor accounts.');
    }
  }

  async certificateStatus(vendorId: number) {
    const vendor = await this.vendorRepository.findOne({ where: { id: vendorId }, relations: ['shop'] });
    if (!vendor?.shop) throw new NotFoundException('Vendor shop not found.');
    const shop = vendor.shop;
    let domain: string | null = null;
    const enabled = this.certificates.isEnabled();
    let available = enabled;
    try {
      domain = this.certificates.domain(shop.slug);
      if (enabled) {
        await this.certificates.refresh(shop);
      }
    } catch {
      available = false;
    }
    const status = !enabled || available ? shop.certificate_status : null;
    return { domain, status, available };
  }

  async createVendor(
    registerVendorDto: RegisterVendorDto,
    requirePurchasedSubscription = false,
    certificateFlow: 'none' | 'super-admin' | 'service-provider' = requirePurchasedSubscription ? 'service-provider' : 'none',
  ): Promise<any> {
    const provisionCertificate = certificateFlow === 'super-admin';

    if (registerVendorDto.is_need_to_store === 'N') {
      const {
        shop_name,
        address_line1,
        address_line2,
        city,
        district,
        zip_code,
        shop_contact,
        email,
        website,
        business_type,
        br_number,
        phone,
        contact_person_f_name,
        contact_person_l_name,
        contact_person_designation,
        contact_person_email,
        contact_person_phone1,
        contact_person_phone2,
      } = registerVendorDto;

      // 1. Send internal email to bizbuddy.lk
      await this.mailService.sendCustomEmail(
        {
          email: 'ilanakabindu@gmail.com',
          name: 'Bizbuddy Admin',
        },
        'New Vendor KYC Submission',
        `A new vendor has submitted their details. Below is the information:`,
        `
        <strong>Company Name:</strong> ${shop_name}<br/>
        <strong>Email Address:</strong> ${email}<br/>
        <strong>Telephone 1:</strong> ${phone}<br/>
        <strong>Telephone 2:</strong> ${shop_contact || 'N/A'}<br/>
        <strong>Address Line1:</strong> ${address_line1}<br/>
        <strong>Address Line2:</strong> ${address_line2}<br/>
        <strong>District:</strong> ${district}<br/>
        <strong>City:</strong> ${city}<br/>
        <strong>Postal Code:</strong> ${zip_code}<br/>
        <strong>Website:</strong> ${website || 'N/A'}<br/>
        <strong>Business Type:</strong> ${business_type}<br/>
        <strong>Business Reg No:</strong> ${br_number}<br/><br/>

        <strong>Contact Person First Name:</strong> ${contact_person_f_name}<br/>
        <strong>Contact Person Last Name:</strong> ${contact_person_l_name}<br/>
        <strong>Designation:</strong> ${contact_person_designation}<br/>
        <strong>Email Address:</strong> ${contact_person_email}
        <strong>Contact No 1:</strong> ${contact_person_phone1}<br/>
        <strong>Contact No 2:</strong> ${contact_person_phone2 || 'N/A'}<br/>
        `
      );

      // 2. Send confirmation email to vendor
      await this.mailService.sendCustomEmail(
        {
          email: contact_person_email,
          name: contact_person_f_name,
        },
        'Thank You for Submitting Your Details',
        `Dear ${contact_person_f_name},`,
        `
        Thank you for submitting your details to us. We have received your information successfully. One of our sales officers will get in touch with you within 2 to 3 working days.<br/><br/>
        If you do not hear from us within that period, please feel free to contact us at <strong>011 222 3 222</strong>.<br/><br/>
        Best regards,<br/>
        <strong>bizbuddy.lk</strong>
        `
      );

      return 'KYC submission handled. Emails and SMS sent. Vendor not stored.';
    }

    validateParams(registerVendorDto, ['email', 'phone', 'password', 'shop_name']);
    if (requirePurchasedSubscription) {
      validateParams(registerVendorDto, [
        'externalRefId',
        'subscription_plan_id',
      ]);
    }

    if (registerVendorDto.externalRefId != null) {
      const existingExternalVendor = await this.vendorRepository.findOne({
        where: { externalRefId: registerVendorDto.externalRefId },
        relations: ['shop', 'shop.banners', 'subscriptionPlan'],
      });
      if (existingExternalVendor) {
        if (
          existingExternalVendor.email !== registerVendorDto.email ||
          existingExternalVendor.phone !== registerVendorDto.phone
        ) {
          throw new ConflictException(
            `externalRefId ${registerVendorDto.externalRefId} is already assigned to another vendor`,
          );
        }
        return existingExternalVendor;
      }
    }

    const existingVendor = await this.vendorRepository.findOne({
      where: { email: registerVendorDto.email },
    });
    if (existingVendor) {
      throw new BadRequestException('Email already exists');
    }

    const vendorByPhone = await this.vendorRepository.findOne({
      where: { phone: registerVendorDto.phone },
    });
    if (vendorByPhone) {
      throw new BadRequestException('Phone number already exists');
    }

    let subscriptionPlan: SubscriptionPlan | null = null;
    if (registerVendorDto.subscription_plan_id) {
      subscriptionPlan = await this.subscriptionPlanRepository.findOne({
        where: {
          id: registerVendorDto.subscription_plan_id,
          is_active: true,
        },
      });
      if (!subscriptionPlan) {
        throw new NotFoundException(
          'Active subscription plan not found',
        );
      }
    } else if (!requirePurchasedSubscription) {
      subscriptionPlan = await this.subscriptionPlanRepository.findOneBy({
        is_default: 'Y',
      });
    }

    if (provisionCertificate && !requirePurchasedSubscription) {
      // Validate before storing a vendor, so invalid hostnames cannot leave partial registration.
      const slug = registerVendorDto.slug?.trim() || registerVendorDto.shop_name?.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\w\-]+/g, '').replace(/\-\-+/g, '-');
      this.certificates.domain(slug);
    }
    const hashedPassword = await bcrypt.hash(registerVendorDto.password, 10);
    const registration = await this.dataSource.transaction(async (manager) => {
      let assignedSubAdmin = null;
      if (registerVendorDto.is_admin === 'Y' && registerVendorDto.sub_admin_id) {
        assignedSubAdmin = await manager.getRepository(SubAdmin).findOne({
          where: {
            id: registerVendorDto.sub_admin_id,
            role_name: 'ACCOUNT_MANAGER',
            is_deleted: BOOLEAN_TYPE.N,
          },
        });
        if (!assignedSubAdmin) {
          throw new NotFoundException(
            'Sub admin with role ACCOUNT_MANAGER not found',
          );
        }
      }

      const shop = await this.shopService.createShop(registerVendorDto, manager);
      const vendorRepository = manager.getRepository(Vendor);
      const savedVendor = await vendorRepository.save(
        vendorRepository.create({
          f_name: registerVendorDto.f_name,
          l_name: registerVendorDto.l_name,
          email: registerVendorDto.email,
          phone: registerVendorDto.phone,
          image: registerVendorDto.image,
          password: hashedPassword,
          status: requirePurchasedSubscription ? STATUS.ACTIVE : STATUS.INACTIVE,
          person_designation: registerVendorDto.person_designation,
          shop,
          subscriptionPlan,
          billing_date: requirePurchasedSubscription ? null : new Date(),
          is_subscription_expired: BOOLEAN_TYPE.N,
          subscription_status: requirePurchasedSubscription
            ? VENDOR_SUBSCRIPTION_STATUS.ACTIVE
            : null,
          sub_admin: assignedSubAdmin,
          externalRefId: registerVendorDto.externalRefId ?? null,
          externalType: registerVendorDto.externalType ?? null,
        }),
      );

      shop.vendor = savedVendor;
      await manager.getRepository(Shop).save(shop);

      const bundlePackageRepository = manager.getRepository(BundlePackage);
      const recycleBinBundle = await bundlePackageRepository.findOne({
        where: { bundle_package_name: 'Recycle Bin' },
      });
      if (recycleBinBundle) {
        const repository = manager.getRepository(BundlePackageVendor);
        await repository.save(
          repository.create({
            vendor: savedVendor,
            bundlePackage: recycleBinBundle,
          }),
        );
      }
      return { savedVendor, shop };
    });

      const { savedVendor, shop } = registration;
      if (provisionCertificate && !requirePurchasedSubscription) {
        try {
          await this.certificates.refresh(shop);
        } catch (error) {
          // Registration succeeded. Keep INACTIVE and report the recoverable state in admin.
          Logger.warn(`Vendor ${savedVendor.id}: certificate submission unavailable`, 'VendorService');
        }
      }

      // Create shop banners
      if (
        registerVendorDto.shop_banners &&
        registerVendorDto.shop_banners.length > 0
      ) {
        const shopBannerDto = {
          shop_id: shop.id,
          banners: registerVendorDto.shop_banners,
          vendor_bundle_id: registerVendorDto.vendor_bundle_id,
        };

        try {
          await this.shopBannerService.createShopBanners(shopBannerDto);
        } catch (error) {
          console.error('Vendor created, but shop banner creation failed:', error);
        }
      }

      // If vendor is an admin and rating is provided, add a review
      if (registerVendorDto.is_admin === 'Y' && registerVendorDto.rating) {
        try {
          await this.vendorReviewService.addReview({
            vendor_id: savedVendor.id,
            user_id: null,
            rating: registerVendorDto.rating,
            review_description: null,
          });
        } catch (error) {
          console.error('Vendor created, but initial review creation failed:', error);
        }
      }

      // Send welcome email to the vendor
      const recipientInfo = {
        email: savedVendor.email,
        name: `${savedVendor.f_name} ${savedVendor.l_name}`,
      };

      try {
        if (registerVendorDto.is_admin === 'Y') {
          await this.mailService.sendCustomEmail(
            recipientInfo,
            'Welcome to Marketplace!',
            `Congratulations! Your vendor account has been successfully created. You can now start managing your shop: ${shop.name}.`,
            'If you have any questions, feel free to contact our support team.'
          );
        } else {
          await this.mailService.sendCustomEmail(
            recipientInfo,
            'Vendor Registration Received',
            `Thank you for registering on Marketplace. Our team has received your information.`,
            'A sales person will contact you within 3 working days.'
          );
        }
      } catch (error) {
        console.error('Vendor created, but welcome email failed:', error);
      }

      // Fetch the saved vendor with shop and banners
      const vendorWithRelations = await this.vendorRepository.findOne({
        where: { id: savedVendor.id },
        relations: ['shop', 'shop.banners', 'subscriptionPlan'],
      });

      return vendorWithRelations;
  }
  async updateVendorDetails(
    updateVendorDetailsDto: UpdateVendorDto,
  ): Promise<Vendor> {
    validateParams(updateVendorDetailsDto, ['id']);
    // Find the vendor
    const vendor = await this.vendorRepository.findOne({
      where: { id: updateVendorDetailsDto.id },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    //if we change phone number or email chaeck if it is already exist
    if (updateVendorDetailsDto.phone) {
      const vendorByPhone = await this.vendorRepository.findOne({
        where: { phone: updateVendorDetailsDto.phone },
      });
      if (vendorByPhone && vendorByPhone.id !== vendor.id) {
        throw new BadRequestException('Phone number already exists');
      }
    }
    if (updateVendorDetailsDto.email) {
      const vendorByEmail = await this.vendorRepository.findOne({
        where: { email: updateVendorDetailsDto.email },
      });
      if (vendorByEmail && vendorByEmail.id !== vendor.id) {
        throw new BadRequestException('Email already exists');
      }
    }

    // Update the vendor with only the fields that are present in the DTO
    // Basic profile updates cannot bypass the protected activation/certificate flow.
    for (const field of ['f_name', 'l_name', 'email', 'phone', 'image'] as const) {
      if (updateVendorDetailsDto[field] !== undefined) vendor[field] = updateVendorDetailsDto[field];
    }

    // Save the updated vendor
    const vendorUpdated = await this.vendorRepository.save(vendor);
    return plainToClass(Vendor, vendorUpdated);
  }

  async updateVendorPassword(
    updateVendorPasswordDto: UpdateVendorPasswordDto,
  ): Promise<any> {
    const { current_password, new_password } = updateVendorPasswordDto;

    validateParams(updateVendorPasswordDto, [
      'id',
      'current_password',
      'new_password',
    ]);

    // Find the vendor
    const vendor = await this.vendorRepository.findOne({
      where: { id: updateVendorPasswordDto.id },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    // Check if the current password is correct
    const isPasswordValid = bcrypt.compareSync(
      current_password,
      vendor.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    // Prevent setting the new password as the current password
    const isSamePassword = await bcrypt.compare(new_password, vendor.password);
    if (isSamePassword) {
      throw new BadRequestException('This password was used previously. Please choose a new one.');
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(new_password, 10);

    // Update the vendor's password
    vendor.password = hashedPassword;
    await this.vendorRepository.save(vendor);

    // Send email notification about password change
    await this.mailService.sendCustomEmail(
      { email: vendor.email, name: `${vendor.f_name} ${vendor.l_name}` },
      'Your Password Has Been Changed',
      'Your password has been successfully updated. If you did not request this change, please contact support immediately.',
      'If this was not you, please reset your password or secure your account immediately.',
    );

    return { message: 'Password changed successfully' };
  }

  async updateVendorPasswordByAdmin(
    updateVendorPasswordDto: UpdateVendorPasswordDto,
  ): Promise<any> {
    const { new_password } = updateVendorPasswordDto;

    validateParams(updateVendorPasswordDto, [
      'id',
      'new_password',
    ]);

    // Find the vendor
    const vendor = await this.vendorRepository.findOne({
      where: { id: updateVendorPasswordDto.id },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    // Prevent setting the new password as the current password
    const isSamePassword = await bcrypt.compare(new_password, vendor.password);
    if (isSamePassword) {
      throw new BadRequestException('This password was used previously. Please choose a new one.');
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(new_password, 10);

    // Update the vendor's password
    vendor.password = hashedPassword;
    await this.vendorRepository.save(vendor);

    // Send email notification about password change
    await this.mailService.sendCustomEmail(
      { email: vendor.email, name: `${vendor.f_name} ${vendor.l_name}` },
      'Your Password Has Been Changed by Admin',
      'Your password has been successfully updated by Admin. If you did not request this change, please contact support immediately.',
      'If this was not you, please reset your password or secure your account immediately.',
    );

    return { message: 'Password changed successfully' };
  }

  async updateBankDetails(
    updateBankDetailsDto: UpdateBankDetailsDto,
  ): Promise<any> {
    validateParams(updateBankDetailsDto, ['vendor_id']);

    // Find existing bank details for the vendor
    let vendorBankDetails = await this.vendorBankDetailsRepository.findOne({
      where: { vendor: { id: updateBankDetailsDto.vendor_id } },
    });

    if (!vendorBankDetails) {
      // Initialize a new bank details entity
      vendorBankDetails = new VendorBankDetails();

      // Assign new values
      vendorBankDetails.vendor = await this.vendorRepository.findOneBy({
        id: updateBankDetailsDto.vendor_id,
      });

      if (!vendorBankDetails.vendor) {
        throw new NotFoundException('Vendor not found');
      }
    }

    // Update existing or newly created bank details
    Object.assign(vendorBankDetails, updateBankDetailsDto);

    // Save the updated or newly created bank details
    const vendorBankDetailsUpdated =
      await this.vendorBankDetailsRepository.save(vendorBankDetails);

    return plainToClass(VendorBankDetails, vendorBankDetailsUpdated);
  }

  async updateVendorStatus(vendorId: number, status: string): Promise<Vendor> {
    if (![STATUS.ACTIVE, STATUS.INACTIVE, 'SUSPENDED'].includes(status)) {
      throw new BadRequestException('Choose a valid seller status.');
    }
    const vendor: Vendor = await this.vendorRepository.findOne({
      where: { id: vendorId, is_deleted: false },
      relations: ['shop'],
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found.');
    }
    if (vendor.status === status) return plainToInstance(Vendor, vendor);

    if (status === STATUS.ACTIVE) await this.certificates.assertReady(vendor.shop);

    const update = await this.vendorRepository.update(
      { id: vendorId, status: vendor.status, is_deleted: false },
      { status },
    );
    if (!update.affected) throw new ConflictException('Seller status changed. Refresh and try again.');
    vendor.status = status;
    return plainToInstance(Vendor, vendor);
  }

  async assertNotSuspended(vendorId: number) {
    if (await this.vendorRepository.existsBy({ id: vendorId, status: 'SUSPENDED' })) {
      throw new ForbiddenException('Seller account is suspended.');
    }
  }

  async updateVendorTrust(vendorId: number, status: BOOLEAN_TYPE): Promise<Vendor> {
    const vendor: Vendor = await this.vendorRepository.findOne({
      where: { id: vendorId },
      relations: ['shop'],
    });

    if (!vendor) {
      throw new Error('Vendor not found');
    }

    // Update the status field based on input
    vendor.is_trusted = status === 'Y' ? 'Y' : 'N';

    // Save the updated vendor entity
    await this.vendorRepository.save(vendor);

    return plainToInstance(Vendor, vendor);
  }

  async updateVendorVerify(vendorId: number, status: BOOLEAN_TYPE): Promise<Vendor> {
    const vendor: Vendor = await this.vendorRepository.findOne({
      where: { id: vendorId },
      relations: ['shop'],
    });

    if (!vendor) {
      throw new Error('Vendor not found');
    }

    // Update the status field based on input
    vendor.is_verified = status === 'Y' ? 'Y' : 'N';

    // Save the updated vendor entity
    await this.vendorRepository.save(vendor);

    return plainToInstance(Vendor, vendor);
  }

  async findVendorByEmail(email: string): Promise<Vendor> {
    const vendor = await this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.banners', 'banners')
      .where('vendor.email = :email', { email })
      .getOne();

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    return vendor;
  }

  async findVendorByPhone(phone: string): Promise<Vendor> {
    const vendor = await this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.banners', 'banners')
      .where('vendor.phone = :phone', { phone })
      .getOne();

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    return vendor;
  }

  async updateVendorOTP(id: number, otp: string, expiresAt: string) {
    await this.vendorRepository.update(id, {
      temporary_otp: otp,
      temp_otp_exp: expiresAt,
    });
  }

  async updatePassword(id: number, password: string) {
    await this.vendorRepository.update(id, { password });
  }

  create(createVendorDto: CreateVendorDto) {
    return 'This action adds a new vendor';
  }

  async updateRefreshToken(vendorId: number, refreshToken: string) {
    await this.vendorRepository.update(vendorId, {
      refresh_token: refreshToken,
    });
  }

  async findById(id: number): Promise<any> {
    const vendor = await this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.banners', 'banners')
      .leftJoinAndSelect('vendor.bankDetails', 'bankDetails')
      .leftJoinAndSelect('vendor.reviews', 'reviews')
      .where('vendor.id = :id', { id })
      .getOne();

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    return vendor;
  }

  async findByExternalRefId(externalRefId: number): Promise<any> {
    let vendor = await this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.banners', 'banners')
      .leftJoinAndSelect('vendor.bankDetails', 'bankDetails')
      .leftJoinAndSelect('vendor.reviews', 'reviews')
      .leftJoinAndSelect('vendor.subscriptionPlan', 'subscriptionPlan')
      .where('vendor.externalRefId = :externalRefId', { externalRefId })
      .getOne();

    if (!vendor) {
      // Fallback: check if externalRefId matches vendor.id (for backward compatibility)
      vendor = await this.vendorRepository
        .createQueryBuilder('vendor')
        .leftJoinAndSelect('vendor.shop', 'shop')
        .leftJoinAndSelect('shop.banners', 'banners')
        .leftJoinAndSelect('vendor.bankDetails', 'bankDetails')
        .leftJoinAndSelect('vendor.reviews', 'reviews')
        .leftJoinAndSelect('vendor.subscriptionPlan', 'subscriptionPlan')
        .where('vendor.id = :externalRefId', { externalRefId })
        .getOne();
    }

    if (!vendor) {
      throw new NotFoundException(`Vendor with externalRefId or ID ${externalRefId} not found`);
    }

    return vendor;
  }

  async viewVendor(id: number): Promise<any> {
    const vendor = await this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.delivery_districts', 'deliveryDistrict')
      .leftJoinAndSelect('deliveryDistrict.district', 'district')
      .leftJoinAndSelect('vendor.subscriptionPlan', 'subscriptionPlan')
      .leftJoinAndSelect('vendor.bankDetails', 'bankDetails')
      .leftJoinAndSelect('vendor.reviews', 'reviews')
      .leftJoinAndSelect('vendor.template', 'template')
      .leftJoin('vendor.sub_admin', 'sub_admin')
      .addSelect(['sub_admin.id', 'sub_admin.name', 'sub_admin.email', 'sub_admin.role_name', 'sub_admin.phone'])
      .leftJoinAndSelect('vendor.sub_vendors', 'subVendors')
      .leftJoinAndSelect(
        'shop.banners',
        'sbanners',
        'sbanners.is_active = :isActive AND sbanners.is_approved = :isApproved',
        {
          isActive: true,
          isApproved: IS_APPROVED_METHOD.APPROVED,
        }
      )
      .leftJoinAndSelect('sbanners.bundleBanner', 'bundleBanner')
      .leftJoinAndSelect('bundleBanner.bundle_package_vendor', 'bundleVendor')
      .leftJoinAndSelect('bundleVendor.bundlePackage', 'bundlePkg')
      .andWhere('(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)', { isHidden: 'Y' })
      .where('vendor.id = :id', { id })
      .getOne();

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    if (vendor.shop) vendor.shop.currency_locked = await this.shopService.isCurrencyLocked(vendor.shop);

    if (vendor.shop?.delivery_districts?.length) {
      vendor.shop['shop_delivery_districts'] = vendor.shop.delivery_districts
        .filter((sd) => sd.district) // avoid null access errors
        .map((sd) => ({
          id: sd.district.id,
          name: sd.district.name,
        }));
    } else {
      vendor.shop['shop_delivery_districts'] = [];
    }
    delete vendor.shop.delivery_districts;

    return plainToClass(Vendor, vendor);
  }

  async getVendorByShopSlug(slug: string): Promise<Vendor> {
    
    if (!slug) {
      throw new NotFoundException("Shop domain is required")
    }
    const vendor = await this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.banners', 'banners')
      .leftJoinAndSelect('vendor.subscriptionPlan', 'subscriptionPlan')
      .leftJoinAndSelect('vendor.template', 'template')
      .leftJoinAndSelect('vendor.bankDetails', 'bankDetails')
      .where('shop.slug = :slug', { slug })
      .getOne();

    if (!vendor) {
      throw new NotFoundException(`Vendor with shop domain ${slug} not found`);
    }

    if (vendor.status !== STATUS.ACTIVE || vendor.is_deleted || !vendor.shop || vendor.shop.is_deleted) {
      throw new NotFoundException('This shop is currently unavailable.');
    }

    if (vendor.shop) {
      vendor.shop.bank_details = vendor.bankDetails ?? null;
    }

    return plainToClass(Vendor, vendor);
  }

  async getVendorsList(vendorDto: VendorDto): Promise<any> {
    const { page, limit, name, shop_name, district, city, status, rating, category_id, sort_by, first_letter, sub_admin_id, payment_status } = vendorDto;

    // Validate pagination parameters (if applicable)
    if (!page || !limit) {
      throw new Error('Pagination parameters are required.');
    }

    // Build query
    const query = this.vendorRepository.createQueryBuilder('vendor');

    query
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoin('vendor.subscriptionPlan', 'subscriptionPlan')
      .leftJoin('vendor.sub_admin', 'sub_admin')
      .leftJoin('vendor.payments', 'payments')
      .addSelect('subscriptionPlan.is_store_enabled')
      .addSelect(['sub_admin.id', 'sub_admin.name', 'sub_admin.email', 'sub_admin.role_name', 'sub_admin.phone'])
      .leftJoinAndSelect('shop.banners', 'banners', 'banners.is_active = :isActive AND banners.is_approved = :isApproved', {
        isActive: true,
        isApproved: IS_APPROVED_METHOD.APPROVED,
      })
      .leftJoinAndSelect('banners.bundleBanner', 'bundleBanner')
      .leftJoinAndSelect('bundleBanner.bundle_package_vendor', 'bundleVendor')
      .leftJoinAndSelect('bundleVendor.bundlePackage', 'bundlePkg')
      .andWhere('(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)', { isHidden: 'Y' })
      .leftJoin('shop.products', 'products');
      query.leftJoin('shop.delivery_districts', 'shopDeliveryDistrict');
      query.leftJoin('shopDeliveryDistrict.district', 'districtEntity');

    // Apply name filter
    if (name) {
      query.andWhere(
        '(LOWER(vendor.f_name) LIKE LOWER(:name) OR LOWER(vendor.l_name) LIKE LOWER(:name))',
        { name: `%${name.toLowerCase()}%` },
      );
    }

    if (shop_name) {
      const normalizedName = shop_name.toLowerCase().replace(/\s+/g, '');

      query.andWhere(
        new Brackets((qb) => {
          qb.where(`REPLACE(LOWER(shop.name), ' ', '') LIKE :normalizedName`, {
            normalizedName: `%${normalizedName}%`,
          }).orWhere(`REPLACE(LOWER(products.name), ' ', '') LIKE :normalizedName`, {
            normalizedName: `%${normalizedName}%`,
          }).orWhere(`REPLACE(LOWER(products.search_tag), ' ', '') LIKE :normalizedName`, {
            normalizedName: `%${normalizedName}%`,
          }).orWhere(`REPLACE(LOWER(shop.search_tag), ' ', '') LIKE :normalizedName`, {
            normalizedName: `%${normalizedName}%`,
      });
        }),
      );
    }

    if (Array.isArray(district) && district.length > 0) {
      query.andWhere(
        '(districtEntity.id IN (:...districtIds) OR districtEntity.name = :islandWide)',
        { districtIds: district, islandWide: 'Island Wide' }
      );
    }

    if (city) {
      query.andWhere('LOWER(shop.city) LIKE LOWER(:city)', {
        city: `%${city.toLowerCase()}%`,
      });
    }

    // Apply status filter
    if (status !== undefined) {
      query.andWhere('vendor.status = :status', { status });
    }

    // Apply rating filter
    if (rating !== undefined && rating !== null) {
      query.andWhere('FLOOR(vendor.average_rating) = :rating', { rating });
    }

    if (category_id) {
      query.andWhere('products.categoryId = :category_id', { category_id });
    }

    if (first_letter) {
      query.andWhere('LOWER(shop.name) LIKE LOWER(:first_letter)', {
        first_letter: `${first_letter.toLowerCase()}%`,
      });
    }
    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (payment_status) {
      query.andWhere('payments.payment_status = :payment_status', { payment_status })
           .andWhere('payments.data_type IN (:...types)', {
             types: ['SUBSCRIPTION_PAYMENT', 'SUBSCRIPTION_UPGRADE'],
           });
    }

    // Sorting
    if (sort_by === 'TOP_SELLER') {
      query.orderBy('vendor.order_count', 'DESC');
    } else if (sort_by === 'LATEST_SELLER') {
      query.orderBy('vendor.created_datetime', 'DESC'); // Sort by latest vendors
    } else {
      query.orderBy('vendor.is_verified', 'ASC')
           .addOrderBy('shop.name', 'ASC'); // Default sort by shop name
    }

    // Pagination
    return paginate(query, page, limit);
  }

  async exportVendorsToExcel(vendorDto: VendorDto, res: any): Promise<any> {
    const { name, shop_name, district, city, status, rating, category_id, sort_by, first_letter, sub_admin_id, payment_status } = vendorDto;

    // Build query
    const query = this.vendorRepository.createQueryBuilder('vendor');

    query
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoin('vendor.subscriptionPlan', 'subscriptionPlan')
      .leftJoin('vendor.sub_admin', 'sub_admin')
      .leftJoin('vendor.payments', 'payments')
      .addSelect('subscriptionPlan.is_store_enabled')
      .addSelect(['sub_admin.id', 'sub_admin.name', 'sub_admin.email', 'sub_admin.role_name', 'sub_admin.phone'])
      .leftJoinAndSelect('shop.banners', 'banners', 'banners.is_active = :isActive AND banners.is_approved = :isApproved', {
        isActive: true,
        isApproved: IS_APPROVED_METHOD.APPROVED,
      })
      .leftJoinAndSelect('banners.bundleBanner', 'bundleBanner')
      .leftJoinAndSelect('bundleBanner.bundle_package_vendor', 'bundleVendor')
      .leftJoinAndSelect('bundleVendor.bundlePackage', 'bundlePkg')
      .andWhere('(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)', { isHidden: 'Y' })
      .leftJoin('shop.products', 'products');
      query.leftJoin('shop.delivery_districts', 'shopDeliveryDistrict');
      query.leftJoin('shopDeliveryDistrict.district', 'districtEntity');

    // Apply name filter
    if (name) {
      query.andWhere(
        '(LOWER(vendor.f_name) LIKE LOWER(:name) OR LOWER(vendor.l_name) LIKE LOWER(:name))',
        { name: `%${name.toLowerCase()}%` },
      );
    }

    if (shop_name) {
      const normalizedName = shop_name.toLowerCase().replace(/\s+/g, '');

      query.andWhere(
        new Brackets((qb) => {
          qb.where(`REPLACE(LOWER(shop.name), ' ', '') LIKE :normalizedName`, {
            normalizedName: `%${normalizedName}%`,
          }).orWhere(`REPLACE(LOWER(products.name), ' ', '') LIKE :normalizedName`, {
            normalizedName: `%${normalizedName}%`,
          }).orWhere(`REPLACE(LOWER(products.search_tag), ' ', '') LIKE :normalizedName`, {
            normalizedName: `%${normalizedName}%`,
          })
        }),
      );
    }

    if (Array.isArray(district) && district.length > 0) {
      query.andWhere(
        '(districtEntity.id IN (:...districtIds) OR districtEntity.name = :islandWide)',
        { districtIds: district, islandWide: 'Island Wide' }
      );
    }

    if (city) {
      query.andWhere('LOWER(shop.city) LIKE LOWER(:city)', {
        city: `%${city.toLowerCase()}%`,
      });
    }

    // Apply status filter
    if (status !== undefined) {
      query.andWhere('vendor.status = :status', { status });
    }

    // Apply rating filter
    if (rating !== undefined && rating !== null) {
      query.andWhere('FLOOR(vendor.average_rating) = :rating', { rating });
    }

    if (category_id) {
      query.andWhere('products.categoryId = :category_id', { category_id });
    }

    if (first_letter) {
      query.andWhere('LOWER(shop.name) LIKE LOWER(:first_letter)', {
        first_letter: `${first_letter.toLowerCase()}%`,
      });
    }
    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (payment_status) {
      query.andWhere('payments.payment_status = :payment_status', { payment_status })
           .andWhere('payments.data_type IN (:...types)', {
             types: ['SUBSCRIPTION_PAYMENT', 'SUBSCRIPTION_UPGRADE'],
           });
    }

    // Sorting
    if (sort_by === 'TOP_SELLER') {
      query.orderBy('vendor.order_count', 'DESC');
    } else if (sort_by === 'LATEST_SELLER') {
      query.orderBy('vendor.created_datetime', 'DESC'); // Sort by latest vendors
    } else {
      query.orderBy('vendor.is_verified', 'ASC')
           .addOrderBy('shop.name', 'ASC'); // Default sort by shop name
    }

    const vendors = await query.getMany();

    const headers = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Shop Name', key: 'shop_name', width: 30 },
      { header: 'First Name', key: 'f_name', width: 25 },
      { header: 'Last Name', key: 'l_name', width: 25 },
      { header: 'Account Manager Name', key: 'sub_admin_name', width: 30 },
      { header: 'Account Manager Phone', key: 'sub_admin_phone', width: 30 },
      { header: 'Phone', key: 'phone', width: 25 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Total Products', key: 'total_products', width: 20 },
      { header: 'Total Orders', key: 'total_orders', width: 20 },
    ];

    const data = vendors.map((vendor) => ({
      id: vendor.id,
      created_datetime: vendor.created_datetime
        ? new Date(vendor.created_datetime).toLocaleDateString('en-GB')
        : '',
      shop_name: vendor.shop?.name ?? '',
      f_name: vendor.f_name,
      l_name: vendor.l_name,
      sub_admin_name: vendor.sub_admin?.name ?? '',
      sub_admin_phone: vendor.sub_admin?.phone ?? '',
      phone: vendor.phone,
      email: vendor.email,
      status: vendor.status,
      total_products: vendor.order_count?? 0,
      total_orders: vendor.product_count ?? 0,
    }));

    const fileName = `vendor_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async updateVendorProductCount(
    vendor_id: number,
    is_increment: boolean,
  ): Promise<number> {
    // Fetch the vendor by ID
    const vendor = await this.vendorRepository.findOne({
      where: { id: vendor_id },
    });

    if (!vendor) {
      throw new NotFoundException(`Vendor with ID ${vendor_id} not found`);
    }

    // Update the product count based on the is_increment flag
    if (is_increment) {
      vendor.product_count += 1;
    } else {
      vendor.product_count = Math.max(0, vendor.product_count - 1); // Ensure the product count doesn't go below 0
    }

    // Save the updated vendor entity
    await this.vendorRepository.save(vendor);

    // Return the updated product count
    return vendor.product_count;
  }

  async updateVendorOrderCount(
    vendor_id: number,
    is_increment: boolean,
  ): Promise<number> {
    // Fetch the vendor by ID
    const vendor = await this.vendorRepository.findOne({
      where: { id: vendor_id },
    });

    if (!vendor) {
      throw new NotFoundException(`Vendor with ID ${vendor_id} not found`);
    }

    // Update the order count based on the is_increment flag
    if (is_increment) {
      vendor.order_count += 1;
    } else {
      vendor.order_count = Math.max(0, vendor.order_count - 1); // Ensure the order count doesn't go below 0
    }

    // Save the updated vendor entity
    await this.vendorRepository.save(vendor);

    // Return the updated order count
    return vendor.order_count;
  }

  findAll() {
    return `This action returns all vendor`;
  }

  findOne(id: number) {
    return `This action returns a #${id} vendor`;
  }

  update(id: number, updateVendorDto: UpdateVendorDto) {
    return `This action updates a #${id} vendor`;
  }

  remove(id: number) {
    return `This action removes a #${id} vendor`;
  }

  async searchAll(vendorDto: VendorDto): Promise<Vendor[]> {
    const query = this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.banners', 'banners');

    if (vendorDto.status) {
      query.where('vendor.status = :status', { status: vendorDto.status });
    }

    return plainToClass(Vendor, await query.getMany());
  }

  async listVendors(vendorDto: VendorDto) {
    const query = this.vendorRepository
      .createQueryBuilder('vendor')
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoinAndSelect('shop.banners', 'banners');

    if (vendorDto.status) {
      query.where('vendor.status = :status', { status: vendorDto.status });
    }

    return plainToClass(Vendor, await query.getMany());
  }

  async checkVendorExists(checkVendorDto: CheckVendorDto): Promise<{ emailExists: boolean; phoneExists: boolean }> {
    const { email, phone } = checkVendorDto;

    if (!email && !phone) {
      throw new BadRequestException('Either email or phone must be provided');
    }

    const emailExists = email ? await this.vendorRepository.exist({ where: { email } }) : false;
    const phoneExists = phone ? await this.vendorRepository.exist({ where: { phone } }) : false;

    return { emailExists, phoneExists };
  }

  async getExternalSubscription(externalRefId: number) {
    if (!Number.isSafeInteger(externalRefId) || externalRefId < 1) {
      throw new BadRequestException('externalRefId must be a positive integer');
    }
    const vendor = await this.vendorRepository.findOne({
      where: { externalRefId, is_deleted: false },
      select: {
        id: true,
        externalRefId: true,
        subscription_status: true,
        is_subscription_expired: true,
        subscriptionPlan: { id: true },
      },
      relations: ['subscriptionPlan'],
    });
    if (!vendor) {
      throw new NotFoundException(`Vendor with externalRefId ${externalRefId} not found`);
    }
    return {
      vendor_id: vendor.id,
      externalRefId: vendor.externalRefId,
      subscription_status: vendor.subscription_status,
      is_subscription_expired: vendor.is_subscription_expired,
      subscription_plan_id: vendor.subscriptionPlan?.id ?? null,
    };
  }

  async updateExternalSubscription(
    externalRefId: number,
    subscriptionStatus: VENDOR_SUBSCRIPTION_STATUS,
    subscriptionPlanId?: number,
  ): Promise<Vendor> {
    const vendor = await this.vendorRepository.findOne({
      where: { externalRefId },
      relations: ['subscriptionPlan'],
    });
    if (!vendor) {
      throw new NotFoundException(
        `Vendor with externalRefId ${externalRefId} not found`,
      );
    }

    if (subscriptionPlanId != null) {
      const plan = await this.subscriptionPlanRepository.findOne({
        where:
          subscriptionStatus === VENDOR_SUBSCRIPTION_STATUS.ACTIVE
            ? { id: subscriptionPlanId, is_active: true }
            : { id: subscriptionPlanId },
      });
      if (!plan) {
        throw new NotFoundException(
          subscriptionStatus === VENDOR_SUBSCRIPTION_STATUS.ACTIVE
            ? 'Active subscription plan not found'
            : 'Subscription plan not found',
        );
      }
      vendor.subscriptionPlan = plan;
    }
    if (
      subscriptionStatus === VENDOR_SUBSCRIPTION_STATUS.ACTIVE &&
      !vendor.subscriptionPlan
    ) {
      throw new BadRequestException(
        'An active subscription requires subscriptionPlanId',
      );
    }

    vendor.subscription_status = subscriptionStatus;
    vendor.is_subscription_expired =
      subscriptionStatus === VENDOR_SUBSCRIPTION_STATUS.ACTIVE
        ? BOOLEAN_TYPE.N
        : BOOLEAN_TYPE.Y;
    return this.vendorRepository.save(vendor);
  }

  async changeSubscriptionPlan(vendor_id: number, subscription_plan_id: number) {
    if (!vendor_id || !subscription_plan_id) {
      throw new BadRequestException('vendor_id and subscription_plan_id must be provided');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { id: vendor_id },
      relations: ['shop', 'subscriptionPlan'],
    });

    if (!vendor || !vendor.shop) {
      throw new NotFoundException('Vendor or associated shop not found');
    }

    const newPlan = await this.subscriptionPlanRepository.findOne({
      where: { id: subscription_plan_id, is_active: true },
    });

    if (!newPlan) {
      throw new NotFoundException('Subscription plan not found');
    }

    const shopId = vendor.shop.id;
    const productsToMove = new Set<number>();

    const productCounts = await this.vendorRepository.manager
      .createQueryBuilder()
      .select([
        `SUM(CASE WHEN p.is_deleted = false AND p.product_type = pt_physical.id AND bp.id IS NULL THEN 1 ELSE 0 END) AS physicalTotal`,
        `SUM(CASE WHEN p.is_deleted = false AND p.product_type = pt_service.id AND bp.id IS NULL THEN 1 ELSE 0 END) AS serviceTotal`,
        `SUM(CASE WHEN p.is_featured = true AND p.is_deleted = false AND bp.id IS NULL THEN 1 ELSE 0 END) AS featured`,
        `SUM(CASE WHEN p.is_new_product = 'Y' AND p.is_deleted = false AND bp.id IS NULL THEN 1 ELSE 0 END) AS newProduct`,
      ])
      .from('products', 'p')
      .leftJoin('bundle_products', 'bp', 'bp.productId = p.id')
      .leftJoin('product_type', 'pt_physical', 'pt_physical.name = :physical')
      .leftJoin('product_type', 'pt_service', 'pt_service.name = :service')
      .where('p.shopId = :shopId', { shopId })
      .setParameters({ physical: 'Physical', service: 'Service' })
      .getRawOne();

    let totalProducts = parseInt(productCounts.total, 10) || 0;
    let featuredProducts = parseInt(productCounts.featured, 10) || 0;
    let newProducts = parseInt(productCounts.newProduct, 10) || 0;
    const physicalTotal = parseInt(productCounts.physicalTotal, 10) || 0;
    const serviceTotal = parseInt(productCounts.serviceTotal, 10) || 0;

    const bannerCountResult = await this.vendorRepository.manager
      .createQueryBuilder()
      .select('COUNT(*)', 'count')
      .from('shop_banner', 'b')
      .leftJoin('bundle_banners', 'bb', 'bb.bannerId = b.id')
      .where('b.shopId = :shopId', { shopId })
      .andWhere('bb.id IS NULL')
      .getRawOne();

    const activeBanners = parseInt(bannerCountResult.count, 10) || 0;

    const featureRestrictions = [];

    // --- Check quotation products
    if (totalProducts > 0 && vendor.subscriptionPlan?.is_quotation_enabled && !newPlan.is_quotation_enabled) {
      const quotationProducts = await this.vendorRepository.manager
        .createQueryBuilder()
        .select('p.id')
        .from('products', 'p')
        .leftJoin('bundle_products', 'bp', 'bp.productId = p.id')
        .where('p.shopId = :shopId', { shopId })
        .andWhere('p.is_quotation_enabled = true')
        .andWhere('p.is_deleted = false')
        .andWhere('bp.id IS NULL')
        .getMany();

      quotationProducts.forEach(p => productsToMove.add(p.id));
    }

    // --- Recycle Bin
    const recycleBinBundleVendor = await this.bundlePackageVendorRepository
      .createQueryBuilder('bpv')
      .leftJoinAndSelect('bpv.bundlePackage', 'bp')
      .where('bpv.vendorId = :vendorId', { vendorId: vendor.id })
      .andWhere('bp.bundle_package_name = :name', { name: 'Recycle Bin' })
      .getOne();

    if (!recycleBinBundleVendor) {
      throw new NotFoundException('Recycle Bin bundle not assigned to vendor.');
    }

    const recycleBinId = recycleBinBundleVendor.id;

    // --- Excess featured
    if (featuredProducts > newPlan.feature_product_count) {
      const excessFeatured = await this.vendorRepository.manager
        .createQueryBuilder()
        .select('p.id')
        .from('products', 'p')
        .leftJoin('bundle_products', 'bp', 'bp.productId = p.id')
        .where('p.shopId = :shopId', { shopId })
        .andWhere('p.is_featured = true')
        .andWhere('p.is_deleted = false')
        .andWhere('bp.id IS NULL')
        .orderBy('p.created_datetime', 'DESC')
        .limit(featuredProducts - newPlan.feature_product_count)
        .getMany();

      excessFeatured.forEach(p => productsToMove.add(p.id));
    }

    // --- Excess new products
    if (newProducts > newPlan.new_product_count) {
      const excessNew = await this.vendorRepository.manager
        .createQueryBuilder()
        .select('p.id')
        .from('products', 'p')
        .leftJoin('bundle_products', 'bp', 'bp.productId = p.id')
        .where('p.shopId = :shopId', { shopId })
        .andWhere('p.is_new_product = :newProduct', { newProduct: 'Y' })
        .andWhere('p.is_deleted = false')
        .andWhere('bp.id IS NULL')
        .orderBy('p.created_datetime', 'DESC')
        .limit(newProducts - newPlan.new_product_count)
        .getMany();

      excessNew.forEach(p => productsToMove.add(p.id));
    }

    // --- Recalculate product count
    let currentPhysical = physicalTotal;
    let currentService = serviceTotal;

    const alreadyMovedProductIds = Array.from(productsToMove);

    // Remove already-moved product types
    if (alreadyMovedProductIds.length > 0) {
      const movedTypes = await this.productRepository
        .createQueryBuilder('p')
        .select(['p.id', 'pt.name AS type'])
        .leftJoin('p.product_type', 'pt')
        .where('p.id IN (:...ids)', { ids: alreadyMovedProductIds })
        .getRawMany();

      movedTypes.forEach(({ id, type }) => {
        if (type === 'Physical') currentPhysical--;
        if (type === 'Service') currentService--;
      });
    }

    if (currentPhysical > newPlan.product_count) {
      const query = this.vendorRepository.manager
        .createQueryBuilder()
        .select('p.id')
        .from('products', 'p')
        .leftJoin('bundle_products', 'bp', 'bp.productId = p.id')
        .leftJoin('p.product_type', 'pt')
        .where('p.shopId = :shopId', { shopId })
        .andWhere('p.is_deleted = false')
        .andWhere('bp.id IS NULL')
        .andWhere('pt.name = :type', { type: 'Physical' });

      if (alreadyMovedProductIds.length > 0) {
        query.andWhere('p.id NOT IN (:...already)', { already: alreadyMovedProductIds });
      }

      const excessPhysical = await query
        .orderBy('p.created_datetime', 'DESC')
        .limit(currentPhysical - newPlan.product_count)
        .getMany();

      excessPhysical.forEach(p => productsToMove.add(p.id));
    }

    if (currentService > newPlan.service_count) {
      const query = this.vendorRepository.manager
        .createQueryBuilder()
        .select('p.id')
        .from('products', 'p')
        .leftJoin('bundle_products', 'bp', 'bp.productId = p.id')
        .leftJoin('p.product_type', 'pt')
        .where('p.shopId = :shopId', { shopId })
        .andWhere('p.is_deleted = false')
        .andWhere('bp.id IS NULL')
        .andWhere('pt.name = :type', { type: 'Service' });

      if (alreadyMovedProductIds.length > 0) {
        query.andWhere('p.id NOT IN (:...already)', { already: alreadyMovedProductIds });
      }

      const excessService = await query
        .orderBy('p.created_datetime', 'DESC')
        .limit(currentService - newPlan.service_count)
        .getMany();

      excessService.forEach(p => productsToMove.add(p.id));
    }

    // --- Move products to recycle bin
    for (const prodId of productsToMove) {
      await this.productRepository.update(prodId, { is_deleted: true });
      const bundleProduct = new BundleProduct();
      bundleProduct.product = { id: prodId } as any;
      bundleProduct.bundle_package_vendor = { id: recycleBinId } as any;
      bundleProduct.is_expired = BOOLEAN_TYPE.N;
      await this.bundleProductRepository.save(bundleProduct);

      // Decrease product count for vendor
      await this.updateVendorProductCount(vendor.id, false);
    }

    // --- Move excess banners
    if (activeBanners > newPlan.banner_count) {
      const excessBanners = await this.vendorRepository.manager
        .createQueryBuilder()
        .select('b.id')
        .from('shop_banner', 'b')
        .leftJoin('bundle_banners', 'bb', 'bb.bannerId = b.id')
        .where('b.shopId = :shopId', { shopId })
        .andWhere('bb.id IS NULL')
        .orderBy('b.created_datetime', 'DESC')
        .limit(activeBanners - newPlan.banner_count)
        .getMany();

      for (const banner of excessBanners) {
        await this.shopBannerRepository.update(banner.id, { is_active: false });
        const bundleBanner = new BundleBanner();
        bundleBanner.banner = { id: banner.id } as any;
        bundleBanner.bundle_package_vendor = { id: recycleBinId } as any;
        bundleBanner.is_expired = BOOLEAN_TYPE.N;
        await this.bundleBannerRepository.save(bundleBanner);
      }
    }

    // --- Final save
    vendor.subscriptionPlan = newPlan;
    await this.vendorRepository.save(vendor);

    return { message: 'Subscription plan updated successfully.' };
  }
  

  async addBundlePackage(vendor_id: number, bundle_package_id: number) {

    if (!vendor_id && !bundle_package_id) {
      throw new BadRequestException('vendor_id and bundle_package_id must be provided');
    }

    // Find the vendor by ID
    const vendor = await this.vendorRepository.findOne({ where: { id: vendor_id } });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    // Find the bundle package by ID
    const bundlePackage = await this.bundlePackageRepository.findOne({ where: { id: bundle_package_id } });
    if (!bundlePackage) {
      throw new NotFoundException('Bundle package not found');
    }

    // Create a new BundlePackageVendor entity to link the vendor and bundle package
    const bundlePackageVendor = new BundlePackageVendor();
    bundlePackageVendor.vendor = vendor;
    bundlePackageVendor.bundlePackage = bundlePackage;

    // Optionally, set an expiration date based on the bundle package's duration (if applicable)
    if (bundlePackage.bundle_package_days) {
      const expireDate = new Date();
      expireDate.setDate(expireDate.getDate() + bundlePackage.bundle_package_days);
      bundlePackageVendor.expire_date = expireDate;
    }

    // Save the new relation record
    const savedRecord = await this.bundlePackageVendorRepository.save(bundlePackageVendor);
    return plainToClass(BundlePackageVendor, savedRecord);
  }

  async getVendorBundles(vendor_id: number) {

    if (!vendor_id) {
      throw new BadRequestException('vendor_id must be provided');
    }

    // Optionally, check that the vendor exists
    const vendor = await this.vendorRepository.findOne({ where: { id: vendor_id } });
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    // Retrieve all bundle-package links for this vendor
    const vendorBundles = await this.bundlePackageVendorRepository.find({
      where: { vendor: { id: vendor_id } },
      relations: ['bundlePackage']
    });

    return vendorBundles;
  }

  async getVendorsWithSubscription(vendorDto: VendorDto): Promise<any> {
    const { page, limit, shop_name, status, sort_by, sub_admin_id, payment_status } = vendorDto;

    // Validate pagination parameters (if applicable)
    if (!page || !limit) {
      throw new Error('Pagination parameters are required.');
    }

    // Build query
    const query = this.vendorRepository.createQueryBuilder('vendor');

    query
      .leftJoinAndSelect('vendor.shop', 'shop')
      .leftJoin('vendor.subscriptionPlan', 'subscriptionPlan')
      .leftJoin('vendor.sub_admin', 'sub_admin')
      .leftJoin('vendor.payments', 'payments')
      .addSelect('subscriptionPlan')
      .addSelect(['sub_admin.id', 'sub_admin.name', 'sub_admin.email', 'sub_admin.role_name', 'sub_admin.phone'])
      .leftJoinAndSelect('shop.banners', 'banners', 'banners.is_active = :isActive AND banners.is_approved = :isApproved', {
        isActive: true,
        isApproved: IS_APPROVED_METHOD.APPROVED,
      })
      .leftJoinAndSelect('banners.bundleBanner', 'bundleBanner')
      .leftJoinAndSelect('bundleBanner.bundle_package_vendor', 'bundleVendor')
      .leftJoinAndSelect('bundleVendor.bundlePackage', 'bundlePkg')
      .andWhere('(bundlePkg.is_hidden IS NULL OR bundlePkg.is_hidden != :isHidden)', { isHidden: 'Y' })
      .leftJoin('shop.products', 'products');

    // Apply name filter

    if (shop_name) {
      query.andWhere('LOWER(shop.name) LIKE LOWER(:shop_name)', {
        shop_name: `%${shop_name.toLowerCase()}%`,
      });
    }

    // Apply status filter
    if (status) {
      query.andWhere('vendor.status = :status', { status });
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (payment_status) {
      query.andWhere('payments.payment_status = :payment_status', { payment_status })
           .andWhere('payments.data_type IN (:...types)', {
             types: ['SUBSCRIPTION_PAYMENT', 'SUBSCRIPTION_UPGRADE'],
           });
    }

    // Sorting
    if (sort_by === 'TOP_SELLER') {
      query.orderBy('vendor.order_count', 'DESC');
    } else if (sort_by === 'LATEST_SELLER') {
      query.orderBy('vendor.created_datetime', 'DESC'); // Sort by latest vendors
    } else {
      query.orderBy('vendor.is_verified', 'ASC')
           .addOrderBy('shop.name', 'ASC'); // Default sort by shop name
    }

    // Pagination
    return paginate(query, page, limit);
  }

  async getAvailableProductAndServiceCounts(
    vendor_id: number,
    type: BUNDLE_TYPE,
  ): Promise<any> {
    if (!vendor_id || type !== BUNDLE_TYPE.PRODUCT) {
      throw new BadRequestException('Vendor ID and valid type are required.');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { id: vendor_id },
      relations: ['subscriptionPlan', 'shop'],
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found.');
    }

    const shopId = vendor.shop?.id;
    if (!shopId) {
      throw new NotFoundException('Vendor shop not found.');
    }

    const subscriptionPlan = vendor.subscriptionPlan;
    if (!subscriptionPlan) {
      throw new NotFoundException('Vendor subscription plan not found.');
    }

    // Get physical and service product limits from subscription plan
    const totalPhysicalAllowed = subscriptionPlan.product_count ?? 0;
    const totalServiceAllowed = subscriptionPlan.service_count ?? 0;

    // Count current physical and service products not in bundle
    const productCounts = await this.vendorRepository.manager
      .createQueryBuilder()
      .select([
        `SUM(CASE WHEN p.product_type = pt_physical.id AND p.is_deleted = false AND bp.id IS NULL THEN 1 ELSE 0 END) AS physicalCount`,
        `SUM(CASE WHEN p.product_type = pt_service.id AND p.is_deleted = false AND bp.id IS NULL THEN 1 ELSE 0 END) AS serviceCount`,
      ])
      .from('products', 'p')
      .leftJoin('bundle_products', 'bp', 'bp.productId = p.id')
      .leftJoin('product_type', 'pt_physical', 'pt_physical.name = :physical')
      .leftJoin('product_type', 'pt_service', 'pt_service.name = :service')
      .where('p.shopId = :shopId', { shopId })
      .setParameters({ physical: 'Physical', service: 'Service' })
      .getRawOne();

    const currentPhysical = parseInt(productCounts.physicalCount || 0);
    const currentService = parseInt(productCounts.serviceCount || 0);

    const subscriptionAvailable = {
      availableProducts: Math.max(totalPhysicalAllowed - currentPhysical, 0),
      availableServices: Math.max(totalServiceAllowed - currentService, 0),
    };

    // Fetch all active bundles for the vendor
    const allRelations = await this.bundlePackageVendorRepository.find({
      where: { vendor: { id: vendor_id } },
      relations: ['bundlePackage'],
    });

    const validRelations = allRelations.filter(rel => !rel.isExpired && rel.bundlePackage.is_hidden !== 'Y');

    const bundles = await Promise.all(
      validRelations.map(async relation => {
        const bundle = relation.bundlePackage;
        const bundlePackageVendorId = relation.id;

        const [usedPhysical, usedService] = await Promise.all([
          this.bundleProductRepository.count({
            where: {
              bundle_package_vendor: { id: bundlePackageVendorId },
              is_expired: BOOLEAN_TYPE.N,
              product: { product_type: { name: 'Physical' } },
            },
            relations: ['product', 'product.product_type'],
          }),
          this.bundleProductRepository.count({
            where: {
              bundle_package_vendor: { id: bundlePackageVendorId },
              is_expired: BOOLEAN_TYPE.N,
              product: { product_type: { name: 'Service' } },
            },
            relations: ['product', 'product.product_type'],
          }),
        ]);

        const availableProducts = Math.max((bundle.product_count || 0) - usedPhysical, 0);
        const availableServices = Math.max((bundle.service_count || 0) - usedService, 0);

        if (availableProducts === 0 && availableServices === 0) return null;

        return {
          bundlePackage: bundle,
          vendorBundle: {
            id: relation.id,
            expire_date: relation.expire_date,
            isExpired: relation.isExpired,
          },
          availableProducts,
          availableServices,
        };
      })
    );

    return {
      subscription: {
        subscriptionPlan,
        availableProducts: subscriptionAvailable.availableProducts,
        availableServices: subscriptionAvailable.availableServices,
      },
      bundles: bundles.filter(b => b !== null),
    };
  }

  async setVendorTemplate(vendor_id: number, template_id: number) {
    if (!vendor_id || !template_id) {
      throw new BadRequestException('vendor_id and template_id are required');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { id: vendor_id },
      relations: ['template'],
    });
    if (!vendor) throw new NotFoundException('Vendor not found');

    const template = await this.templateRepository.findOne({ where: { id: template_id } });
    if (!template) throw new NotFoundException('Template not found');

    const unchanged = vendor.template?.id === template.id;
    if (!unchanged) {
      vendor.template = template;
      await this.vendorRepository.save(vendor);
    }

    return {
      message: unchanged ? 'Template already assigned' : 'Template updated',
      vendor_id: vendor.id,
      template: { id: template.id, name: template.name },
    };
  }

  async generatePreviewToken(vendorId: number) {
    const vendor = await this.vendorRepository.findOneBy({ id: vendorId });
    if (!vendor) throw new NotFoundException('Vendor not found');

    const preview_token = randomBytes(24).toString('hex');
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 1);

    vendor.preview_token = preview_token;
    vendor.preview_token_expiry = expiry;

    await this.vendorRepository.save(vendor);

    return { preview_token, expiry };
  }

  async getVendorByPreviewToken(preview_token: string): Promise<Vendor> {
    const vendorByToken = await this.vendorRepository.findOne({
      where: { preview_token }
    });

    if (!vendorByToken) throw new NotFoundException('Invalid preview token');

    const now = new Date();
    if (!vendorByToken.preview_token_expiry || now > vendorByToken.preview_token_expiry) {
      throw new BadRequestException('Preview token expired');
    }
    const vendor = await this.viewVendor(vendorByToken.id);

    return vendor;
  }
}
