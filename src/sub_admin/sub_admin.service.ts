import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateSubAdminDto } from './dto/create-sub_admin.dto';
import { UpdateSubAdminDto } from './dto/update-sub_admin.dto';
import { SubAdmin } from './entities/sub_admin.entity';
import { paginate } from 'src/common/helpers/common.helper';
import { Admin } from 'src/admin/entities/admin.entity';
import { STATUS } from 'src/utils/types';

@Injectable()
export class SubAdminService {
  constructor(
    @InjectRepository(SubAdmin)
    private subAdminRepository: Repository<SubAdmin>,
    @InjectRepository(Admin)
    private adminRepository: Repository<Admin>,
  ) {}
  async createSubAdmin(
    createSubAdminDto: CreateSubAdminDto,
  ): Promise<SubAdmin> {
    const { email, phone } = createSubAdminDto;

    const existingSubAdmin = await this.subAdminRepository.findOne({
      where: [{ email }, { phone }],
    });

    if (existingSubAdmin) {
      if (existingSubAdmin.email === email) {
        throw new BadRequestException(
          'Sub admin with this email already exists.',
        );
      }
      if (phone && existingSubAdmin.phone === phone) {
        throw new BadRequestException(
          'Sub admin with this phone already exists.',
        );
      }
    }

    const existingAdmin = await this.adminRepository.findOne({
      where: [{ email }, { phone }],
    });

    if (existingAdmin) {
      if (existingAdmin.email === email) {
        throw new BadRequestException(
          'An admin with this email already exists.',
        );
      }
      if (phone && existingAdmin.phone === phone) {
        throw new BadRequestException(
          'An admin with this phone already exists.',
        );
      }
    }

    const hashedPassword = await bcrypt.hash(createSubAdminDto.password, 10);

    const subAdmin = this.subAdminRepository.create({
      ...createSubAdminDto,
      ...createSubAdminDto.property,
      password: hashedPassword,
    });

    const saved = await this.subAdminRepository.save(subAdmin);
    return this.formatSubAdminResponse(saved);
  }

  async findByEmail(email: string): Promise<SubAdmin | null> {
    return this.subAdminRepository.findOne({ where: { email, is_deleted: 'N' } });
  }

  async findById(id: number): Promise<SubAdmin> {
    return this.subAdminRepository.findOne({ where: { id, is_deleted: 'N' } });
  }

  async updateRefreshToken(id: number, token: string) {
    await this.subAdminRepository.update(id, { refresh_token: token });
  }

  async list(
    page: number,
    limit: number,
    role?: string,
    name?: string,
    sub_admin_id?: number,
  ): Promise<{
    data: any[];
    total: number;
    currentPage: number;
    totalPages: number;
  }> {
    const query = this.subAdminRepository
      .createQueryBuilder('subAdmin')
      .where('subAdmin.is_deleted = :deleted', { deleted: 'N' });

    if (role) {
      query.andWhere('subAdmin.role_name = :role', { role });
    }

    if (name) {
      query.andWhere(
        '(LOWER(subAdmin.name) LIKE :name OR LOWER(subAdmin.email) LIKE :name)',
        { name: `%${name.toLowerCase()}%` },
      );
    }

    if (sub_admin_id) {
      query.andWhere('subAdmin.id = :id', { id: sub_admin_id });
    }

    query.orderBy('subAdmin.created_datetime', 'DESC');

    const paginatedResult = await paginate(query, page, limit);

    const formattedData = await Promise.all(
      paginatedResult.data.map(async (subAdmin) => {
        const formatted = await this.formatSubAdminResponse(subAdmin);
        const { password, refresh_token, access_token, ...safeData } =
          formatted;
        return safeData;
      }),
    );

    return {
      ...paginatedResult,
      data: formattedData,
    };
  }

  async update(createSubAdminDto: CreateSubAdminDto): Promise<any> {
    const subAdmin = await this.subAdminRepository.findOne({
      where: { id: createSubAdminDto.id, is_deleted: 'N' },
    });

    if (!subAdmin) {
      throw new BadRequestException('Sub admin not found.');
    }

    // Check for email conflict with other sub-admins
    if (createSubAdminDto.email && createSubAdminDto.email !== subAdmin.email) {
      const existingSub = await this.subAdminRepository.findOne({
        where: { email: createSubAdminDto.email },
      });
      if (existingSub) {
        throw new BadRequestException(
          'Another sub admin with this email already exists.',
        );
      }

      const existingAdmin = await this.adminRepository.findOne({
        where: { email: createSubAdminDto.email },
      });
      if (existingAdmin) {
        throw new BadRequestException(
          'An admin with this email already exists. Cannot use this email.',
        );
      }
    }

    // Check for phone conflict with other sub-admins
    if (createSubAdminDto.phone && createSubAdminDto.phone !== subAdmin.phone) {
      const existingSub = await this.subAdminRepository.findOne({
        where: { phone: createSubAdminDto.phone },
      });
      if (existingSub) {
        throw new BadRequestException('Another sub admin with this phone already exists.');
      }

      const existingAdmin = await this.adminRepository.findOne({
        where: { phone: createSubAdminDto.phone },
      });
      if (existingAdmin) {
        throw new BadRequestException('An admin with this phone already exists. Cannot use this phone.');
      }
    }

    const updatedSubAdmin = this.subAdminRepository.merge(subAdmin, {
      name: createSubAdminDto.name,
      email: createSubAdminDto.email,
      phone: createSubAdminDto.phone,
      role_name: createSubAdminDto.role_name,
      ...createSubAdminDto.property,
    });

    const saved = await this.subAdminRepository.save(updatedSubAdmin);
    const formatted = await this.formatSubAdminResponse(saved);

    // Remove sensitive fields
    const { password, access_token, refresh_token, ...safeData } = formatted;
    return safeData;
  }

  async updateStatus(id: number, status: STATUS): Promise<any> {
    const subAdmin = await this.subAdminRepository.findOne({
      where: { id, is_deleted: 'N' },
    });

    if (!subAdmin) {
      throw new BadRequestException('Sub admin not found.');
    }

    if (!Object.values(STATUS).includes(status)) {
      throw new BadRequestException('Invalid status value.');
    }

    subAdmin.status = status;
    const saved = await this.subAdminRepository.save(subAdmin);

    const formatted = await this.formatSubAdminResponse(saved);
    const { password, access_token, refresh_token, ...safeData } = formatted;
    return safeData;
  }

  async delete(id: number) {
    const subAdmin = await this.subAdminRepository.findOne({ where: { id } });

    if (!subAdmin) {
      throw new BadRequestException('Sub admin not found.');
    }

    // Set sub_admin to null for all vendors assigned to this sub admin
    await this.subAdminRepository.manager
      .createQueryBuilder()
      .update('vendors') // Table name
      .set({ sub_admin: null })
      .where('sub_admin = :id', { id })
      .execute();

    await this.subAdminRepository.update(id, { 
      is_deleted: 'Y', 
      status: STATUS.INACTIVE
    });

    return { message: 'Sub admin deleted successfully.' };
  }

  async view(id: number): Promise<any> {
    const subAdmin = await this.subAdminRepository.findOne({
      where: { id, is_deleted: 'N' },
    });

    if (!subAdmin) {
      throw new BadRequestException('Sub admin not found or has been deleted.');
    }

    const formatted = await this.formatSubAdminResponse(subAdmin);

    const { password, access_token, refresh_token, ...safeData } = formatted;
    return safeData;
  }

  async formatSubAdminResponse(user: any) {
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
      ...rest
    } = user;

    return {
      ...rest,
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
  create(createSubAdminDto: CreateSubAdminDto) {
    return 'This action adds a new subAdmin';
  }

  findAll() {
    return `This action returns all subAdmin`;
  }

  findOne(id: number) {
    return `This action returns a #${id} subAdmin`;
  }

  remove(id: number) {
    return `This action removes a #${id} subAdmin`;
  }
}
