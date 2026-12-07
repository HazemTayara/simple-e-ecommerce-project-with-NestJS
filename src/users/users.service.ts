import { UserSignInDto } from './dto/user-signin.dto';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { UserEntity } from './entities/user.entity';
import { Repository } from 'typeorm';
import { UserSignUpDto } from './dto/user-signup.dto';
import { compare, hash } from 'bcrypt';
import { sign, type SignOptions } from 'jsonwebtoken';
import { config } from "dotenv";
import { Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { createHash, randomBytes } from 'crypto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import nodemailer from 'nodemailer';

config();
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  
  constructor(
    @InjectRepository(UserEntity) private readonly userRepository: Repository<UserEntity>,
    // @InjectQueue('mail-queue') private readonly mailQueue: Queue
  ) { }

  async signup(userSignUpDto: UserSignUpDto): Promise<UserEntity> {
    const userExists = await this.findUserByEmail(userSignUpDto.email);
    if (userExists) {
      throw new BadRequestException("This email is already in use");
    }
    userSignUpDto.password = await hash(userSignUpDto.password, 10);
    let user = this.userRepository.create(userSignUpDto);
    user = await this.userRepository.save(user);
    delete (user as Partial<UserEntity>).password;
    return user;
  }

  async signin(userSignInDto: UserSignInDto): Promise<UserEntity> {
    const userExists = await this.userRepository
      .createQueryBuilder('users')
      .addSelect('users.password')
      .where('users.email=:email', { email: userSignInDto.email })
      .getOne();
    if (!userExists) throw new BadRequestException('Bad credentials.');

    const matchPassword = await compare(userSignInDto.password, userExists.password);
    if (!matchPassword) throw new BadRequestException('Bad credentials.');
    delete (userExists as Partial<UserEntity>).password;
    return userExists;
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const genericResponse = {
      message: 'If an account with that email exists, a password reset link has been sent.',
    };

    const user = await this.findUserByEmail(dto.email);
    if (!user) {
      return genericResponse;
    }

    const rawToken = randomBytes(32).toString('hex');
    const hashedToken = createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 دقيقة
    await this.userRepository.save(user);

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

    if (process.env.MAIL_HOST && process.env.MAIL_USER && process.env.MAIL_PASS) {
      const transporter = nodemailer.createTransport({
        host: process.env.MAIL_HOST,
        port: Number(process.env.MAIL_PORT) || 587,
        auth: {
          user: process.env.MAIL_USER,
          pass: process.env.MAIL_PASS,
        },
      });

      await transporter.sendMail({
        from: '"eCommerce Support" <no-reply@example.com>',
        to: user.email,
        subject: 'Reset Your Password',
        html: `
          <p>Hello ${user.name},</p>
          <p>Click the link below to reset your password (valid for 15 minutes):</p>
          <a href="${resetUrl}">${resetUrl}</a>
        `,
      });
    } else {
      this.logger.log(`Reset URL for ${user.email}: ${resetUrl}`);
    }

    return genericResponse;
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const hashedToken = createHash('sha256').update(dto.token).digest('hex');

    const user = await this.userRepository
      .createQueryBuilder('users')
      .addSelect(['users.resetPasswordToken', 'users.resetPasswordExpires'])
      .where('users.resetPasswordToken = :hashedToken', { hashedToken })
      .getOne();

    if (
      !user ||
      !user.resetPasswordExpires ||
      user.resetPasswordExpires.getTime() < Date.now()
    ) {
      throw new BadRequestException('Invalid or expired reset token.');
    }

    user.password = await hash(dto.newPassword, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;

    await this.userRepository.save(user);

    return { message: 'Password has been reset successfully.' };
  }

  // create(createUserDto: CreateUserDto) {
  //   return 'This action adds a new user';
  // }

  async findAll(): Promise<UserEntity[]> {
    return await this.userRepository.find();
  }

  async findOne(id: number): Promise<UserEntity> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) throw new NotFoundException("This user doesn't exist");
    return user;
  }

  // update(id: number, updateUserDto: UpdateUserDto) {
  //   return `This action updates a #${id} user`;
  // }

  // remove(id: number) {
  //   return `This action removes a #${id} user`;
  // }

  async findUserByEmail(email: string) {
    return await this.userRepository.findOneBy({ email });
  }

  async accessToken(user: UserEntity): Promise<string> {
    const secret = process.env.ACCESS_TOKEN_SECRET_KEY;
    const expire = process.env.ACCESS_TOKEN_EXPIRE_TIME;
    if (!secret) {
      throw new Error('ACCESS_TOKEN_SECRET_KEY is not configured');
    }

    return sign({
      id: user.id,
      email: user.email,
    },
      secret,
      { expiresIn: expire as SignOptions['expiresIn'] }
    );
  }
}
