import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Admin } from './entities/admin.entity';
import { AdminRole } from 'src/admin-role/entities/admin-role.entity';
import { User } from 'src/user/entities/user.entity';
import { AdminUserService } from './admin-user.service';
import { AdminUserController } from './admin-user.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Admin, AdminRole, User])],
  controllers: [AdminController, AdminUserController],
  providers: [AdminService, AdminUserService],
  exports: [AdminService, AdminUserService],
})
export class AdminModule {}
