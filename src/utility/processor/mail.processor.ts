import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import * as nodemailer from 'nodemailer';

export interface ResetPasswordJobData {
    email: string;
    name: string;
    resetUrl: string;
}

@Processor('mail-queue')
export class MailProcessor extends WorkerHost {
    private readonly logger = new Logger(MailProcessor.name);

    private transporter = nodemailer.createTransport({
        host: process.env.MAIL_HOST || 'smtp.ethereal.email',
        port: Number(process.env.MAIL_PORT) || 587,
        auth: {
            user: process.env.MAIL_USER,
            pass: process.env.MAIL_PASS,
        },
    });

    async process(job: Job<ResetPasswordJobData>): Promise<void> {
        if (job.name === 'send-reset-password') {
            const { email, name, resetUrl } = job.data;

            await this.transporter.sendMail({
                from: '"eCommerce Support" <no-reply@example.com>',
                to: email,
                subject: 'Reset Your Password',
                html: `
          <p>Hello ${name},</p>
          <p>Click the link below to reset your password (valid for 15 minutes):</p>
          <a href="${resetUrl}">${resetUrl}</a>
        `,
            });

            this.logger.log(`Reset password email sent to ${email}`);
        }
    }
}