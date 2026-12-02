import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles } from '../common/user-roles.enum';
import { ROLES_KEY } from '../decorators/authorize-roles.decorator';

@Injectable()
export class AuthorizeGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) { }

    canActivate(context: ExecutionContext): boolean {
        const allowedRoles = this.reflector.getAllAndOverride<Roles[]>(ROLES_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);

        if (!allowedRoles || allowedRoles.length === 0) {
            return true;
        }

        const request = context.switchToHttp().getRequest();
        const userRoles: Roles[] | undefined = request.currentUser?.roles;

        const hasPermission =
            Array.isArray(userRoles) &&
            userRoles.some((role) => allowedRoles.includes(role));

        if (!hasPermission) {
            throw new ForbiddenException(
                'Sorry, you are not authorized to access this resource.',
            );
        }

        return true;
    }
}