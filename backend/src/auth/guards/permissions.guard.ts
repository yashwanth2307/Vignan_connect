import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Principal holds top institutional authority unless restricted explicitly
    if (user.role === UserRole.PRINCIPAL) {
      return true;
    }

    // Only enforce granular permissions on ADMIN accounts (other roles rely on @Roles)
    if (user.role !== UserRole.ADMIN) {
      return true;
    }

    const userPermissions: string[] = Array.isArray(user.permissions) ? user.permissions : [];

    // Wildcard '*' denotes Super Admin with unrestricted administrative access
    if (userPermissions.includes('*')) {
      return true;
    }

    const missing = requiredPermissions.filter((perm) => !userPermissions.includes(perm));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Insufficient admin permissions. Missing: ${missing.join(', ')}`,
      );
    }

    return true;
  }
}
