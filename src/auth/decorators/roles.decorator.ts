import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export type ValidRoles = 'admin' | 'vendor' | 'user' | 'external_user' | 'guest_user' | 'order_guest';
export const Roles = (...roles: ValidRoles[]) => SetMetadata(ROLES_KEY, roles);
