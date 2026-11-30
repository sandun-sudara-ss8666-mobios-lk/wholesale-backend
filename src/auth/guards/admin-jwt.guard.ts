import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';

@Injectable()
export class AdminJwtGuard extends AuthGuard('admin-jwt') {
  constructor(private reflector: Reflector) {
    super();
    // console.log('AdminGuard initialized');
  }
  canActivate(
    context: ExecutionContext,
  ): Promise<boolean> | boolean | Observable<boolean> {
    // console.log('AdminGuard canActivate invoked');
    const isPublic = this.reflector.getAllAndOverride('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    // console.log('Calling super.canActivate...');
    // console.log(super.canActivate(context));
    return super.canActivate(context);
  }
}
