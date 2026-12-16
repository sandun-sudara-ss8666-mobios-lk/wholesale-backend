/* eslint-disable prettier/prettier */
import { MailerService } from '@nestjs-modules/mailer';
import { Injectable } from '@nestjs/common';

@Injectable()
export class MailService {
  constructor(private readonly mailerService: MailerService) {}

  async sendOTPEmail(recipient: { email: string; name: string }, otp: string) {
    await this.mailerService.sendMail({
      to: recipient.email,
      subject: 'Your One-Time Password (OTP)',
      template: './otp', // `.hbs` extension is appended automatically
      context: {
        name: recipient.name,
        code: otp,
      },
    });
  }

  async sendCustomEmail(
    recipient: { email: string; name: string },
    title: string,
    message: string,
    note: string,
  ) {
    await this.mailerService.sendMail({
      to: recipient.email,
      subject: title,
      template: './email', // Refers to the `email.hbs` template
      context: {
        name: recipient.name,
        title,
        message,
        note,
      },
    });
  }

  async sendOrderSummaryEmail(
    recipient: { email: string; name: string },
    subject: string,
    body: string,
  ) {
    await this.mailerService.sendMail({
      to: recipient.email,
      subject,
      template: './order-summary',
      context: { name: recipient.name, subject, body },
    });
  }

  async sendAccountCredentialsEmail(
    recipient: { email: string; name: string },
    password: string,
  ) {
    await this.mailerService.sendMail({
      to: recipient.email,
      subject: 'Your customer account login details',
      template: './account-credentials',
      context: { name: recipient.name, email: recipient.email, password },
    });
  }

  async sendSystemEmail(
      recipient: { email: string; name: string },
      subject: string,
      body: string,
    ) {
      await this.mailerService.sendMail({
        to: recipient.email,
        subject,
        template: './system-email',
        context: {
          subject,
          name: recipient.name,
          body,
        },
      });
    }

  
}
