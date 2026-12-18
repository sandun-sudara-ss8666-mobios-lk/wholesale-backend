import { MailerOptions } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtSignOptions } from '@nestjs/jwt';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { join } from 'path';

@Injectable()
export class ConfigurationService {
  private _database_connection_options: TypeOrmModuleOptions;
  private _mail_options: MailerOptions;

  constructor(private readonly configService: ConfigService) {
    this._database_connection_options =
      this.getDatabaseConnectionOptionsFromEnv();
    this._mail_options = this.getFallbackMailOptions();
    // this._mail_options = this.getNodemailerConfigurationOptions();
  }

  get databaseConnectionOptions(): TypeOrmModuleOptions {
    return this._database_connection_options;
  }

  get mailConfigurationOptions(): MailerOptions {
    return this._mail_options;
  }

  get apiBaseUrl(): string {
    return this.configService.getOrThrow<string>('API_BASE_URL');
  }

  get returnUrlBase(): string {
    return this.configService.getOrThrow<string>('RETURN_URL_BASE');
  }

  // private getNodemailerConfigurationOptions(): MailerOptions {
  //   const user = this.configService.getOrThrow<string>('MAIL_USER');
  //   const pass = this.configService.getOrThrow<string>('MAIL_PASSWORD');
  //   const from = this.configService.getOrThrow<number>('MAIL_FROM');

  //   return {
  //     transport: {
  //       // service: 'gmail',
  //       // host: config.get('MAIL_HOST'),
  //       // secure: false,
  //       host: "smtp.gmail.com",
  //       port: 587,
  //       auth: {
  //         user,
  //         pass,
  //       },
  //     },
  //     defaults: {
  //       from: `"Do not reply" <${from}>`,
  //     },
  //     template: {
  //       dir: join(__dirname, '../mail/templates'),
  //       adapter: new HandlebarsAdapter(),
  //       options: {
  //         strict: true,
  //       },
  //     },
  //   };
  // }

  getFallbackMailOptions(): MailerOptions {
    const user = this.configService.getOrThrow<string>('MAIL_USER');
    const pass = this.configService.getOrThrow<string>('MAIL_PASSWORD');
    const from = this.configService.getOrThrow<string>('MAIL_FROM');
    const host = this.configService.get<string>('MAIL_HOST') ?? 'smtp.gmail.com';
    const port = Number(this.configService.get<string>('MAIL_PORT') ?? 587);
    const secure = this.configService.get<string>('MAIL_SECURE') === 'true' || port === 465;
    const fromName = this.configService.get<string>('MAIL_FROM_NAME') ?? 'BizBuddy';

    return {
      transport: {
        host,
        port,
        secure,
        auth: {
          user,
          pass,
        },
      },
      defaults: {
        from: `"${fromName}" <${from}>`,
      },
      template: {
        dir: join(__dirname, '../mail/templates'),
        adapter: new HandlebarsAdapter(),
        options: { strict: true },
      },
      options: {
        partials: { dir: join(__dirname, '../mail/templates/partials') },
      },
    };
  }

  private getDatabaseConnectionOptionsFromEnv(): TypeOrmModuleOptions {
    const host = this.configService.getOrThrow<string>('DATABASE_HOST');
    const username = this.configService.getOrThrow<string>('DATABASE_USER');
    const password = this.configService.getOrThrow<string>('DATABASE_PASSWORD');
    const port = this.configService.getOrThrow<number>('DATABASE_PORT');
    const database = this.configService.getOrThrow<string>('DATABASE_NAME');

    const connectionLimit = Number(this.configService.get('DATABASE_CONNECTION_LIMIT') ?? 5,);
    const maxIdle = Number(this.configService.get('DATABASE_MAX_IDLE') ?? 2,);
    const idleTimeout = Number(this.configService.get('DATABASE_IDLE_TIMEOUT') ?? 60000,);
    const connectTimeout = Number(this.configService.get('DATABASE_CONNECT_TIMEOUT') ?? 10000,);
    const acquireTimeout = Number(this.configService.get('DATABASE_ACQUIRE_TIMEOUT') ?? 10000,);

    return {
      type: 'mysql',
      host,
      port,
      username,
      password,
      database,
      entities: [],
      synchronize: this.configService.get<string>('DATABASE_SYNCHRONIZE') === 'true',
      logging: false,
      autoLoadEntities: true,
      timezone: 'Z',
      driver: require('mysql2'),
      extra: {
        connectionLimit,
        maxIdle,
        idleTimeout,
        waitForConnections: true,
        queueLimit: 0,
        connectTimeout,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000,
      },
      acquireTimeout,
    } as any;
  }

  getAdminJwtSignOptions(): JwtSignOptions {
    console.log('getAdminJwtSignOptions');
    const secret = this.configService.getOrThrow<string>('ADMIN_JWT_SECRET');
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'ADMIN_ACCESS_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }

  getVendorJwtSignOptions(): JwtSignOptions {
    console.log('getVendorJwtSignOptions');
    const secret = this.configService.getOrThrow<string>('SELLER_JWT_SECRET');
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'SELLER_ACCESS_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }

  getUserJwtSignOptions(): JwtSignOptions {
    console.log('getUserJwtSignOptions');
    const secret = this.configService.getOrThrow<string>('USER_JWT_SECRET');
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'USER_ACCESS_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }

  getExternalUserJwtSignOptions(): JwtSignOptions {
    console.log('getExternalUserJwtSignOptions');
    const secret = this.configService.getOrThrow<string>('EXTERNAL_USER_JWT_SECRET');
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'EXTERNAL_USER_ACCESS_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }

  getExternalUserRefreshJwtSignOptions(): JwtSignOptions {
    console.log('getExternalUserRefreshJwtSignOptions');
    const secret = this.configService.getOrThrow<string>('EXTERNAL_USER_REFRESH_JWT_SECRET');
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'EXTERNAL_USER_REFRESH_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }

  getAdminRefreshJwtSignOptions(): JwtSignOptions {
    const secret = this.configService.getOrThrow<string>(
      'ADMIN_REFRESH_JWT_SECRET',
    );
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'ADMIN_REFRESH_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }
  getVendorRefreshJwtSignOptions(): JwtSignOptions {
    const secret = this.configService.getOrThrow<string>(
      'SELLER_REFRESH_JWT_SECRET',
    );
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'SELLER_REFRESH_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }
  getUserRefreshJwtSignOptions(): JwtSignOptions {
    const secret = this.configService.getOrThrow<string>(
      'USER_REFRESH_JWT_SECRET',

    );
    const expiresIn = this.getValidatedExpiresIn(
      this.configService.getOrThrow<string>(
        'USER_REFRESH_TOKEN_VALIDITY_DURATION_IN_SEC',
      ),
    );
    return { secret, algorithm: 'HS256', expiresIn };
  }

  private getValidatedExpiresIn(value: string): string {
    // Check if the value ends with 's' (seconds) or is a number
    if (/^\d+$/.test(value)) {
      // If it's a plain number, assume seconds and append 's'
      return `${value}s`;
    }
    if (/^\d+s$/.test(value)) {
      // If it already ends with 's', return as is
      return value;
    }
    // If it's neither, throw an error
    throw new Error(
      `Invalid expiresIn format: ${value}. Expected format: '120s' or a number like '120'.`
    );
  }
}
