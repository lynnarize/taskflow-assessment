import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthUser } from './jwt-auth.guard';

// Used on POST /api/events so both logged-in AND anonymous page visits can be tracked
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      try {
        const payload = await this.jwtService.verifyAsync(token);
        request.user = {
          id: payload.sub,
          email: payload.email,
          name: payload.name,
          role: payload.role,
        } as AuthUser;
      } catch {
        // Ignore invalid token for optional auth; treat event as anonymous
      }
    }

    return true;
  }
}
