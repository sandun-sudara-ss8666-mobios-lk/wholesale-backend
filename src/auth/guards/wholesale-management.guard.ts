import { ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { DataSource } from 'typeorm';

@Injectable()
export class WholesaleManagementGuard extends AuthGuard(['admin-jwt', 'vendor-jwt', 'vendor-gas']) {
  constructor(private readonly db: DataSource) {
    super();
  }

  async canActivate(context: ExecutionContext) {
    await super.canActivate(context);
    const { user } = context.switchToHttp().getRequest();
    // Reject refresh tokens and delegated (sub-vendor / sub-admin) sessions
    if (user.tokenType) throw new ForbiddenException('Wholesale management access required.');

    // Super Admin
    if (user.role === 'admin' && user.roleType === 'admin') {
      const admins = await this.db.query(`SELECT a.id FROM admins a JOIN admin_roles r ON r.id=a.adminRoleIdId
        WHERE a.id=? AND a.status=1 AND a.is_deleted=0 AND r.status=1 AND r.name='Super Admin'`, [user.id]);
      if (admins.length) return true;
    }

    // MainVendor — primary vendor account (roleType='vendor', not sub-vendor) registered as the operator
    if (user.role === 'vendor' && user.roleType === 'vendor') {
      const operators = await this.db.query(`SELECT v.id FROM wholesale_operator o JOIN vendors v ON v.id=o.vendor_id
        WHERE o.slot='main' AND v.id=? AND v.status='ACTIVE' AND v.is_deleted=0`, [user.id]);
      if (operators.length) return true;
    }

    throw new ForbiddenException('Wholesale management access required.');
  }
}
