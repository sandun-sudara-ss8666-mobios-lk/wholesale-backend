import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';

@Injectable()
export class ContactSubmissionGuard implements CanActivate {
  // Per-process protection. Multi-instance deployments need a shared edge/store limit.
  private readonly windows = new Map<string, { count: number; expires: number }>();

  canActivate(context: ExecutionContext): boolean {
    const now = Date.now();
    for (const [key, window] of this.windows) {
      if (window.expires <= now) this.windows.delete(key);
    }
    const request = context.switchToHttp().getRequest();
    // Use Express's trusted IP resolution; never trust a client-supplied forwarding header.
    const key = request.ip || request.socket?.remoteAddress || 'unknown';
    let window = this.windows.get(key);
    if (!window && this.windows.size < 10000) {
      window = { count: 0, expires: now + 60000 };
      this.windows.set(key, window);
    }
    if (!window || window.count >= 5) {
      context.switchToHttp().getResponse().setHeader('Retry-After', String(window ? Math.ceil((window.expires - now) / 1000) : 60));
      throw new HttpException('Too many messages. Please try again in a minute.', HttpStatus.TOO_MANY_REQUESTS);
    }
    window.count++;
    return true;
  }
}
