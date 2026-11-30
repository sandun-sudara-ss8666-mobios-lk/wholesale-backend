import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateAdminDto } from './dto/create-admin.dto';
import { RegisterAdminDto } from './dto/register-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { Admin } from './entities/admin.entity';
import { AdminRole } from 'src/admin-role/entities/admin-role.entity';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Admin)
    private adminRepository: Repository<Admin>,
    @InjectRepository(AdminRole)
    private adminRoleRepository: Repository<AdminRole>,
  ) {}

  public async findAdminWithPermissions(email: string): Promise<any> {
    try {
      const admin = await this.adminRepository.findOne({
        where: { email },
        relations: ['admin_role_id'], // Load the related AdminRole
      });

      if (!admin) return null;

      // Parse the module_access field as an array
      const moduleAccess = admin.admin_role_id
        ? JSON.parse(admin.admin_role_id.module_access || '[]')
        : [];

      // Add moduleAccess to the response
      return {
        ...admin,
        moduleAccess,
      };
    } catch (e) {
      console.error('Error fetching admin:', e);
      return null;
    }
  }

  async findAdminByPhone(phone: string): Promise<any> {
    try {
      const admin = await this.adminRepository.findOne({
        where: { phone },
        relations: ['admin_role_id'], // Load the related AdminRole
      });

      if (!admin) return null;

      // Parse the module_access field as an array
      const moduleAccess = admin.admin_role_id
        ? JSON.parse(admin.admin_role_id.module_access || '[]')
        : [];

      // Add moduleAccess to the response
      return {
        ...admin,
        moduleAccess,
      };
    } catch (e) {
      console.error('Error fetching admin:', e);
      return null;
    }
  }

  async createAdmin(registerAdminDto: RegisterAdminDto): Promise<any> {
    try {
      const adminRole = await this.adminRoleRepository.findOne({
        where: { id: registerAdminDto.admin_role_id },
      });
      if (!adminRole) {
        throw new NotFoundException('Admin role not found');
      }
      // Hash the password
      const hashedPassword = await bcrypt.hash(registerAdminDto.password, 10);

      // Create the admin object with the hashed password
      const adminData = {
        ...registerAdminDto,
        password: hashedPassword,
        admin_role_id: { id: registerAdminDto.admin_role_id },
      };

      const admin = this.adminRepository.create(adminData);

      // Save the admin to the database
      const savedAdmin = await this.adminRepository.save(admin);

      return savedAdmin;
    } catch (error) {
      console.error('Error creating admin:', error);
      throw new Error('Failed to create admin. Please try again.');
    }
  }

  async updateRefreshToken(adminId: number, refreshToken: string) {
    await this.adminRepository.update(adminId, { refresh_token: refreshToken });
  }

  async findById(id: number): Promise<Admin> {
    return this.adminRepository.findOne({ where: { id } });
  }

  async findByIdWithRole(id: number): Promise<Admin | null> {
    return this.adminRepository.findOne({
      where: { id },
      relations: ['admin_role_id'],
    });
  }

  create(createAdminDto: CreateAdminDto) {
    return 'This action adds a new admin';
  }

  findAll() {
    return `This action returns all admin`;
  }

  findOne(id: number) {
    return `This action returns a #${id} admin`;
  }

  update(id: number, updateAdminDto: UpdateAdminDto) {
    return `This action updates a #${id} admin`;
  }

  remove(id: number) {
    return `This action removes a #${id} admin`;
  }
}
