import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateEmailConfigDto } from './dto/create-email-config.dto';
import { UpdateEmailConfigDto } from './dto/update-email-config.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { EmailConfig } from './entities/email-config.entity';
import { Repository } from 'typeorm';
import { EMAIL_CONFIG_TYPE } from 'src/utils/types';
import { MailerOptions } from '@nestjs-modules/mailer';
import { join } from 'path';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { ConfigurationService } from 'src/configuration/configuration.service';

type PublicEmailConfig = Omit<EmailConfig, 'password'> & {
  has_password: boolean;
};

@Injectable()
export class EmailConfigService {
  constructor(
    @InjectRepository(EmailConfig)
    private readonly emailConfigRepository: Repository<EmailConfig>,
    private readonly configurationService: ConfigurationService,
  ) {}
  async getDefaultConfig(): Promise<EmailConfig> {
    const config = await this.emailConfigRepository.findOne({
      where: { type: EMAIL_CONFIG_TYPE.DEFAULT },
    });
    if (!config) throw new Error('Default email config not found');
    return config;
  }

  async getConfigForType(type: EMAIL_CONFIG_TYPE): Promise<EmailConfig | null> {
    if (type !== EMAIL_CONFIG_TYPE.DEFAULT) {
      const specific = await this.emailConfigRepository.findOne({
        where: { type },
      });
      if (specific) return specific;
    }
    return this.emailConfigRepository.findOne({
      where: { type: EMAIL_CONFIG_TYPE.DEFAULT },
    });
  }

  async getDefaultMailOptions(): Promise<MailerOptions> {
    const config = await this.emailConfigRepository.findOne({
      where: { type: EMAIL_CONFIG_TYPE.DEFAULT },
    });

    if (!config) {
      console.log('[Mail] Default email config not found. Using fallback from ConfigurationService.');
      return this.configurationService.getFallbackMailOptions();
    }
    return {
      transport: {
        host: config.smtp_host,
        port: config.smtp_port,
        secure: Boolean(config.secure) || Number(config.smtp_port) === 465,
        auth: {
          user: config.email,
          pass: config.password,
        },
      },
      defaults: {
        from: `"${config.from_name || 'BizBuddy'}" <${config.email}>`,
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

  async createEmailConfig(dto: CreateEmailConfigDto): Promise<PublicEmailConfig> {
    const existing = await this.emailConfigRepository.findOne({
      where: { type: dto.type },
    });
    if (existing) {
      throw new BadRequestException(`Email config for type '${dto.type}' already exists.`);
    }

    const emailConfig = this.emailConfigRepository.create(dto);
    return this.toPublicConfig(await this.emailConfigRepository.save(emailConfig));
  }

  async getAllEmailConfigs(): Promise<PublicEmailConfig[]> {
    const configs = await this.emailConfigRepository.find();
    return configs.map((config) => this.toPublicConfig(config));
  }

  async getEmailConfigById(id: number): Promise<EmailConfig> {
    return this.emailConfigRepository.findOne({ where: { id } });
  }

  async updateEmailConfig(
    id: number,
    dto: UpdateEmailConfigDto,
  ): Promise<PublicEmailConfig> {
    const current = await this.getEmailConfigById(id);
    if (!current) {
      throw new NotFoundException(`Email config with ID ${id} not found`);
    }

    if (dto.type && dto.type !== current.type) {
      const existing = await this.emailConfigRepository.findOne({
        where: { type: dto.type },
      });

      if (existing && existing.id !== id) {
        throw new BadRequestException(`Email config for type '${dto.type}' already exists.`);
      }
    }

    await this.emailConfigRepository.update(id, dto);
    const updated = await this.getEmailConfigById(id);
    return updated ? this.toPublicConfig(updated) : null;
  }

  private toPublicConfig(config: EmailConfig): PublicEmailConfig {
    const { password, ...publicConfig } = config;
    return {
      ...publicConfig,
      has_password: Boolean(password),
    };
  }

  async deleteEmailConfig(id: number): Promise<any> {
    await this.emailConfigRepository.delete(id);
    return id;
  }

  create(createEmailConfigDto: CreateEmailConfigDto) {
    return 'This action adds a new emailConfig';
  }

  findAll() {
    return `This action returns all emailConfig`;
  }

  findOne(id: number) {
    return `This action returns a #${id} emailConfig`;
  }

  update(id: number, updateEmailConfigDto: UpdateEmailConfigDto) {
    return `This action updates a #${id} emailConfig`;
  }

  remove(id: number) {
    return `This action removes a #${id} emailConfig`;
  }
}
