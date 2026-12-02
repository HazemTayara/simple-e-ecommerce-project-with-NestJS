import { SetMetadata } from '@nestjs/common';
import { Roles } from '../common/user-roles.enum';

export const ROLES_KEY = 'allowedRoles';
export const AuthorizeRoles = (...roles: Roles[]) => SetMetadata(ROLES_KEY, roles);