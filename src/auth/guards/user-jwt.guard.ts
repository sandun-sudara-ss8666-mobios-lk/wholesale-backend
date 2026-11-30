import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';

@Injectable()
export class UserJwtGuard extends AuthGuard('user-jwt') {
  constructor(private reflector: Reflector) {
    super();
    // console.log('UserGuard initialized');
  }
  canActivate(
    context: ExecutionContext,
  ): Promise<boolean> | boolean | Observable<boolean> {
    // console.log('UserGuard canActivate invoked');
    const isPublic = this.reflector.getAllAndOverride('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    // console.log('Calling User super.canActivate...');
    // console.log(super.canActivate(context));
    return super.canActivate(context);
  }
}
