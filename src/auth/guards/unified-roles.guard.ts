import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ROLES_KEY, ValidRoles } from '../decorators/roles.decorator';

@Injectable()
export class UnifiedRolesGuard extends AuthGuard(['admin-jwt', 'vendor-gas', 'user-jwt', 'external_user-jwt', 'guest-jwt']) {
  constructor(private reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      'isPublic',
      [context.getHandler(), context.getClass()],
    );

    // If route is public, allow access but still apply basic security
    if (isPublic) {
      return this.handlePublicRoute(context);
    }

    // Get required roles for this route
    const requiredRoles = this.reflector.getAllAndOverride<ValidRoles[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // This will trigger JWT validation and then call handleRequest
    await super.canActivate(context);

    if (context.switchToHttp().getRequest().user.role === 'order_guest' &&
        !requiredRoles?.includes('order_guest')) {
      throw new UnauthorizedException('Checkout token is restricted to order creation');
    }

    // If no roles required, allow access after authentication
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    // Get the authenticated user (set by handleRequest)
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Check if user's role is allowed
    if (!requiredRoles.includes(user.role)) {
      throw new UnauthorizedException(
        `Access denied: Role '${user.role}' is not authorized for this resource. Required roles: ${requiredRoles.join(', ')}`
      );
    }

    return true;
  }

  // This is called automatically after JWT validation
  handleRequest(err: any, user: any) {
    // If there's an error or no user, JWT validation failed
    if (err || !user) {
      throw err || new UnauthorizedException('Authentication failed');
    }

    // Verify the user has a valid role
    if (!['admin', 'vendor', 'user', 'external_user', 'guest_user', 'order_guest'].includes(user.role)) {
      throw new UnauthorizedException('Invalid user role');
    }

    // Return the user to be attached to the request
    return user;
  }

  private handlePublicRoute(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    // Add security headers
    response.header('X-Content-Type-Options', 'nosniff');
    response.header('X-Frame-Options', 'SAMEORIGIN');
    response.header('X-XSS-Protection', '1; mode=block');
    
    // You could implement rate limiting here
    // For now, we'll just allow the request
    return true;
  }
}
