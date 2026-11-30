import { Module } from '@nestjs/common';
import { AdminRoleService } from './admin-role.service';
import { AdminRoleController } from './admin-role.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminRole } from './entities/admin-role.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AdminRole])],
  controllers: [AdminRoleController],
  providers: [AdminRoleService],
  exports: [TypeOrmModule],
})
export class AdminRoleModule {}
