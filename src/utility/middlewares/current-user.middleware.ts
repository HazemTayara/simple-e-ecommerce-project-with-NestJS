import { Injectable, NestMiddleware } from "@nestjs/common";
import { verify } from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import { UsersService } from "../../users/users.service";
import { UserEntity } from "../../users/entities/user.entity";

declare global {
    namespace Express {
        interface Request {
            currentUser?: UserEntity;
        }
    }
}

@Injectable()
export class CurrentUserMiddleware implements NestMiddleware {
    constructor(private readonly usersService: UsersService) {

    }
    async use(req: Request, _res: Response, next: NextFunction) {
        const authHeader = req.headers.authorization || req.headers.Authorization;
        if (!authHeader || Array.isArray(authHeader) || !authHeader.startsWith('Bearer ')) {
            req.currentUser = undefined;
            next();
            return;
        } else {
            try {
                const token = authHeader.split(' ')[1];
                const secret = process.env.ACCESS_TOKEN_SECRET_KEY;
                if (!secret) {
                    next();
                    return;
                }
                const { id } = verify(token, secret) as { id: string };
                const currentUser = await this.usersService.findOne(Number(id));
                (req as Request & { currentUser: typeof currentUser }).currentUser = currentUser;
                req.currentUser = currentUser;
                console.log(currentUser);
                next();
            } catch (error) {
                req.currentUser = undefined;
                next();
            }

        }
    }
}