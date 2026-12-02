import { Injectable, NestMiddleware } from '@nestjs/common';
import { verify } from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { UsersService } from '../../users/users.service';
import { UserEntity } from '../../users/entities/user.entity';

declare global {
    namespace Express {
        interface Request {
            currentUser?: UserEntity;
        }
    }
}

interface JwtPayload {
    id: string | number;
}

@Injectable()
export class CurrentUserMiddleware implements NestMiddleware {
    constructor(private readonly usersService: UsersService) { }

    async use(req: Request, _res: Response, next: NextFunction): Promise<void> {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            req.currentUser = undefined;
            return next();
        }

        const token = authHeader.split(' ')[1];
        const secret = process.env.ACCESS_TOKEN_SECRET_KEY;

        if (!token || !secret) {
            req.currentUser = undefined;
            return next();
        }

        try {
            const payload = verify(token, secret) as JwtPayload;
            const userId = Number(payload.id);

            if (Number.isNaN(userId)) {
                req.currentUser = undefined;
                return next();
            }

            const currentUser = await this.usersService.findOne(userId);
            req.currentUser = currentUser ?? undefined;
        } catch {
            req.currentUser = undefined;
        }

        next();
    }
}