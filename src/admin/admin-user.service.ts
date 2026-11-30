import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateAdminDto } from './dto/create-admin.dto';
import { RegisterAdminDto } from './dto/register-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { Admin } from './entities/admin.entity';
import { AdminRole } from 'src/admin-role/entities/admin-role.entity';
import { User } from 'src/user/entities/user.entity';
import { applyPaginationAndSorting } from 'src/common/helpers/pagination.helper';
import { GenericFilter } from 'src/utils/generic.filter';

@Injectable()
export class AdminUserService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async getPaginatedAllUsers(filter: GenericFilter) {
    try {
      const query = this.userRepository.createQueryBuilder('user');
  
      // Filter for active users
      query.where('user.is_active = :is_active', { is_active: true });
  
      const options = {
        page: filter.page,
        limit: filter.limit,
        search: filter.search,
        sortBy: filter.sortBy ? `user.${filter.sortBy}` : undefined,
        order: filter.order,
        searchFields: ['user.name', 'user.email'],
      };
  
      return await applyPaginationAndSorting(query, options);
    } catch (error) {
      console.error('Error fetching paginated users:', error);
      throw new InternalServerErrorException('Failed to fetch users.');
    }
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
