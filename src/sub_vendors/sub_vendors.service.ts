import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateSubVendorDto } from './dto/create-sub_vendor.dto';
import { UpdateSubVendorDto } from './dto/update-sub_vendor.dto';
import { SubVendor } from './entities/sub_vendor.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Shop } from 'src/shop/entities/shop.entity';
import { paginate } from 'src/common/helpers/common.helper';
import { STATUS } from 'src/utils/types';

@Injectable()
export class SubVendorsService {
  constructor(
    @InjectRepository(SubVendor)
    private subVendorRepository: Repository<SubVendor>,
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
  ) {}

  async createSubVendor(
    createSubVendorDto: CreateSubVendorDto,
  ): Promise<SubVendor> {
    const { email, phone } = createSubVendorDto;

    const existingSubVendor = await this.subVendorRepository.findOne({
      where: [{ email }, { phone }],
    });

    if (existingSubVendor) {
      if (existingSubVendor.email === email) {
        throw new BadRequestException(
          'Sub vendor with this email already exists.',
        );
      }
      if (phone && existingSubVendor.phone === phone) {
        throw new BadRequestException(
          'Sub vendor with this phone already exists.',
        );
      }
    }

    const existingVendor = await this.vendorRepository.findOne({
      where: [{ email }, { phone }],
    });

    if (existingVendor) {
      if (existingVendor.email === email) {
        throw new BadRequestException(
          'A vendor with this email already exists.',
        );
      }
      if (phone && existingVendor.phone === phone) {
        throw new BadRequestException(
          'A vendor with this phone already exists.',
        );
      }
    }

    const mainVendor = await this.vendorRepository.findOne({
      where: { id: createSubVendorDto.main_vendor_id },
    });
    if (!mainVendor) throw new NotFoundException('Main vendor not found');

    const hashedPassword = await bcrypt.hash(createSubVendorDto.password, 10);

    const subVendor = this.subVendorRepository.create({
      ...createSubVendorDto,
      ...createSubVendorDto.property,
      password: hashedPassword,
      main_vendor: mainVendor,
    });

    const saved = await this.subVendorRepository.save(subVendor);
    return this.formatSubVendorResponse(saved);
  }

  async updateSubVendor(createSubVendorDto: CreateSubVendorDto): Promise<any> {
    const { id, email, phone, password, property } = createSubVendorDto;
  
    const subVendor = await this.subVendorRepository.findOne({
      where: { id, is_deleted: 'N' },
      relations: ['main_vendor'],
    });
  
    if (!subVendor) {
      throw new NotFoundException('Sub vendor not found');
    }
  
    if (email && email !== subVendor.email) {
      const emailExists = await this.subVendorRepository.findOne({ where: { email } });
      if (emailExists) {
        throw new BadRequestException('Email already in use by another sub-vendor');
      }
    }
  
    if (phone && phone !== subVendor.phone) {
      const phoneExists = await this.subVendorRepository.findOne({ where: { phone } });
      if (phoneExists) {
        throw new BadRequestException('Phone already in use by another sub-vendor');
      }
    }
  
    if (password) {
      createSubVendorDto.password = await bcrypt.hash(password, 10);
    } else {
      delete createSubVendorDto.password;
    }
  
    const updatePayload: any = {
      ...createSubVendorDto,
      ...(property || {}),
    };
  
    // ❗️Remove non-column field
    delete updatePayload.property;
  
    await this.subVendorRepository.update(id, updatePayload);
  
    const updated = await this.subVendorRepository.findOne({
      where: { id },
      relations: ['main_vendor'],
    });
  
    return this.formatSubVendorResponse(updated);
  }

  async updateStatus(id: number, status: STATUS): Promise<any> {
    const subVendor = await this.subVendorRepository.findOne({
      where: { id, is_deleted: 'N' },
    });
  
    if (!subVendor) {
      throw new BadRequestException('Sub vendor not found.');
    }
  
    if (!Object.values(STATUS).includes(status)) {
      throw new BadRequestException('Invalid status value.');
    }
  
    subVendor.status = status;
    const saved = await this.subVendorRepository.save(subVendor);
  
    const formatted = await this.formatSubVendorResponse(saved);
    const { password, access_token, refresh_token, ...safeData } = formatted;
    return safeData;
  }

  async viewSubVendor(id: number): Promise<any> {
    const subVendor = await this.subVendorRepository.findOne({
      where: { id, is_deleted: 'N' },
      relations: ['main_vendor', 'main_vendor.shop'],
    });

    if (!subVendor) {
      throw new NotFoundException('Sub vendor not found');
    }

    const formatted = await this.formatSubVendorResponse(subVendor);

    // Remove sensitive data
    const { password, refresh_token, access_token, ...safeData } = formatted;

    return safeData;
  }

  async delete(id: number): Promise<{ message: string }> {
    const subVendor = await this.subVendorRepository.findOne({
      where: { id, is_deleted: 'N' },
    });

    if (!subVendor) {
      throw new NotFoundException('Sub vendor not found or already deleted');
    }

    await this.subVendorRepository.update(id, {
      is_deleted: 'Y',
      status: STATUS.INACTIVE,
    });

    return { message: 'Sub vendor has been soft deleted successfully' };
  }

  async formatSubVendorResponse(user: any) {
    const {
      is_dashboard,
      is_order_management,
      is_product_management,
      is_quotation_management,
      is_promotion_management,
      is_help_and_support,
      is_reports_and_analysis,
      is_user_management,
      is_system_settings,
      main_vendor,
      ...rest
    } = user;
  
    let formattedMainVendor = null;
    let shop = null;
  
    if (main_vendor) {
      const {
        password,
        refresh_token,
        is_deleted,
        auth_token,
        cm_firebase_token,
        shop: vendorShop,
        ...mainVendorClean
      } = main_vendor;
  
      formattedMainVendor = mainVendorClean;
  
      if (vendorShop) {
        const { created_datetime, modified_datetime, ...cleanShop } = vendorShop;
        shop = cleanShop;
      }
    }
  
    return {
      ...rest,
      main_vendor: formattedMainVendor,
      shop: shop,
      property: {
        is_dashboard,
        is_order_management,
        is_product_management,
        is_quotation_management,
        is_promotion_management,
        is_help_and_support,
        is_reports_and_analysis,
        is_user_management,
        is_system_settings,
      },
    };
  }

  async findByEmail(email: string): Promise<SubVendor | null> {
    return this.subVendorRepository.findOne({ where: { email }, relations: ['main_vendor', 'main_vendor.shop'], });
  }

  async findById(id: number): Promise<SubVendor> {
    return this.subVendorRepository.findOne({ where: { id }, relations: ['main_vendor', 'main_vendor.shop'], });
  }

  async updateRefreshToken(vendorId: number, refreshToken: string) {
    await this.subVendorRepository.update(vendorId, {
      refresh_token: refreshToken,
    });
  }

  async list(
    page: number,
    limit: number,
    main_vendor_id: number,
    role?: string,
    name?: string,
  ): Promise<{
    data: any[];
    total: number;
    currentPage: number;
    totalPages: number;
  }> {

    if(!main_vendor_id) {
      throw new BadRequestException('main_vendor_id is required');
    }
    
    const query = this.subVendorRepository
      .createQueryBuilder('subVendor')
      .leftJoinAndSelect('subVendor.main_vendor', 'main_vendor')
      .where('subVendor.is_deleted = :deleted', { deleted: 'N' })
      .andWhere('main_vendor.id = :main_vendor_id', { main_vendor_id });

    if (role) {
      query.andWhere('subVendor.role_name = :role', { role });
    }
  
    if (name) {
      query.andWhere(
        '(LOWER(subVendor.name) LIKE :name OR LOWER(subVendor.email) LIKE :name)',
        { name: `%${name.toLowerCase()}%` },
      );
    }
  
    query.orderBy('subVendor.created_datetime', 'DESC');
  
    const paginatedResult = await paginate(query, page, limit);
  
    const formattedData = await Promise.all(
      paginatedResult.data.map(async (subVendor) => {
        const formatted = await this.formatSubVendorResponse(subVendor);
        const { password, refresh_token, access_token, ...safeData } = formatted;
        return safeData;
      }),
    );
  
    return {
      ...paginatedResult,
      data: formattedData,
    };
  }
  

  create(createSubVendorDto: CreateSubVendorDto) {
    return 'This action adds a new subVendor';
  }

  findAll() {
    return `This action returns all subVendors`;
  }

  findOne(id: number) {
    return `This action returns a #${id} subVendor`;
  }

  update(id: number, updateSubVendorDto: UpdateSubVendorDto) {
    return `This action updates a #${id} subVendor`;
  }

  remove(id: number) {
    return `This action removes a #${id} subVendor`;
  }
}
