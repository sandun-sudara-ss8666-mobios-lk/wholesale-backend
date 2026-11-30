import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AdminRole } from 'src/admin-role/entities/admin-role.entity';
import { AdminService } from 'src/admin/admin.service';
import { EMAIL_CONFIG_TYPE, PERMISSIONS } from 'src/utils/types';
import { Repository } from 'typeorm';
import { RegisterAdminDto } from './dto/register-admin.dto';
import {ProductTypeService} from "../product-type/product-type.service";
import {CreateProductTypeDto} from "../product-type/dto/create-product-type.dto";
import { DeliveryOptionService } from 'src/delivery-option/delivery-option.service';
import { BundlePackage } from 'src/bundle-package/entities/bundle-package.entity';
import { ExternalUserService } from 'src/external-user/external-user.service';
import { DistrictService } from 'src/district/district.service';
import { EmailConfigService } from 'src/email-config/email-config.service';

@Injectable()
export class PermissionSeederService implements OnModuleInit {
  constructor(
    @InjectRepository(AdminRole)
    private readonly adminRoleRepository: Repository<AdminRole>,
    private readonly adminService: AdminService,
    private readonly productTypeService: ProductTypeService,
    private readonly deliveryOptionService: DeliveryOptionService,
    @InjectRepository(BundlePackage)
    private readonly bundlePackageRepository: Repository<BundlePackage>,
    private readonly externalUserService: ExternalUserService,
    private readonly districtService: DistrictService,
    private readonly emailConfigService: EmailConfigService,
    
  ) {}

  async onModuleInit() {
    await this.seedRolesWithPermissions();
    await this.createSuperAdmin();
    await this.createProductType();
    await this.seedDeliveryOptions();
    await this.createRecycleBinBundle();
    await this.createExternalUser();
    await this.createDistricts();
    await this.createDefaultEmailConfig();
  }

  private async seedRolesWithPermissions(): Promise<void> {
    const roles = [
      {
        name: 'Super Admin',
        module_access: JSON.stringify(PERMISSIONS),
        status: true,
      },
    ];

    await Promise.all(
      roles.map(async (role) => {
        const existingRole = await this.adminRoleRepository.findOneBy({
          name: role.name,
        });

        if (!existingRole) {
          const newRole = this.adminRoleRepository.create(role);
          await this.adminRoleRepository.save(newRole);
          console.log(`Role ${role.name} created with permissions.`);
        } else {
          console.log(`Role ${role.name} already exists.`);
        }
      }),
    );
  }

  private async createSuperAdmin(): Promise<void> {
    const email = 'adm@bizbuddy.com';
    const superAdminRole = await this.adminRoleRepository.findOneBy({
      name: 'Super Admin',
    });

    if (!superAdminRole) {
      throw new Error('Super Admin role not found. Please seed roles first.');
    }

    const existingAdmin =
      await this.adminService.findAdminWithPermissions(email);

    if (existingAdmin) {
      console.log('Super admin already exists.');
      return;
    }

    const superAdminData: RegisterAdminDto = {
      name: 'Super Admin',
      email: 'adm@bizbuddy.com',
      password: '12345678A',
      admin_role_id: 1, // Assuming role ID 1 is for Super Admin
      identify_number: 123456789,
      phone: '0712345678',
      identify_type: 'passport',
      status: true,
    };

    const createdAdmin = await this.adminService.createAdmin(superAdminData);
    console.log('Super admin created:', createdAdmin);
  }
  private async createProductType(): Promise<void> {

    const productType = new CreateProductTypeDto();
    productType.name = 'Physical';
    const productTypeGet = await this.productTypeService.findOneByName('Physical');
    if(!productTypeGet){
      await this.productTypeService.create(productType);
    }

    const productTypeGet2 = await this.productTypeService.findOneByName('Service');
    productType.name = 'Service';
    if(!productTypeGet2){
      await this.productTypeService.create(productType);
    }
  }

  private async seedDeliveryOptions(): Promise<void> {
    const predefinedOptions = ['CASH_ON_DELIVERY', 'FREE_DELIVERY', 'PICKUP'];

    for (const option of predefinedOptions) {
      await this.deliveryOptionService.create(option);
    }
  }

  private async createRecycleBinBundle(): Promise<void> {
    const existing = await this.bundlePackageRepository.findOne({
      where: { bundle_package_name: 'Recycle Bin' },
    });

    if (existing) {
      console.log('Recycle Bin bundle already exists.');
      return;
    }

    const recycleBin = this.bundlePackageRepository.create({
      bundle_package_name: 'Recycle Bin',
      product_count: 1000,
      feature_product_count: 1000,
      banner_count: 1000,
      bundle_package_days: 0,
      price: 0,
      is_hidden: 'Y',
    });

    await this.bundlePackageRepository.save(recycleBin);
    console.log('Recycle Bin bundle created successfully.');
  }

  private async createExternalUser(): Promise<void> {
    const email = 'extuser@bizbuddy.lk';
    const password = 'Gp!72rXd@Lwq';
    const name = 'Bizbuddy External User';

    try {
      const user = await this.externalUserService.create(name, email, password);
      console.log('External user created:', user);
    } catch (error) {
      if (error.message.includes('Email already registered')) {
        console.log(`External user with email ${email} already exists.`);
      } else {
        console.error('Error creating external user:', error);
      }
    }
  }

  private async createDefaultEmailConfig(): Promise<void> {
    const dto = {
      email: 'mms.dim.kln@gmail.com',
      smtp_host: 'smtp.gmail.com',
      smtp_port: 587,
      password: 'gyfecpaylgwfbzvf',
      type: EMAIL_CONFIG_TYPE.DEFAULT,
    };

    try {
      await this.emailConfigService.createEmailConfig(dto);
      console.log('Default email config created.');
    } catch (error) {
      if (
        error?.message?.includes('already exists') ||
        error?.response?.message?.includes('already exists')
      ) {
        console.log('Default email config already exists.');
      } else {
        console.error('Error creating default email config:', error);
      }
    }
  }

  private async createDistricts(): Promise<void> {
    await this.districtService.createDistricts();
  }

  private async createSubscriptionPlan(): Promise<void> {

    // const productType = new SubscriptionPlan();
    // productType.name = 'Physical';
    // const productTypeGet = await this.productTypeService.findOneByName('Physical');
    // if(!productTypeGet){
    //   await this.productTypeService.create(productType);
    // }
    //
    // const productTypeGet2 = await this.productTypeService.findOneByName('Service');
    // productType.name = 'Service';
    // if(!productTypeGet2){
    //   await this.productTypeService.create(productType);
    // }

  }

}
