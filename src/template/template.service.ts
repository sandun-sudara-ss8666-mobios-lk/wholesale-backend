import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Template } from './entities/template.entity';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { MediaService } from 'src/media/media.service';
import { applyAudit, paginate } from 'src/common/helpers/common.helper';

@Injectable()
export class TemplateService {
  constructor(
    @InjectRepository(Template)
    private readonly templateRepo: Repository<Template>,
    private readonly mediaService: MediaService,
  ) {}

  async create(
    dto: CreateTemplateDto,
    file: Express.Multer.File | undefined,
    user: any,
  ): Promise<Template> {
    const trimmedTemplateCode = dto.template_code?.trim();
    if (trimmedTemplateCode) {
      const existing = await this.templateRepo.findOne({
        where: { template_code: trimmedTemplateCode },
      });
      if (existing) {
        throw new BadRequestException(
          `Template code '${trimmedTemplateCode}' already exists`,
        );
      }
    }

    const template = this.templateRepo.create({
      template_code: trimmedTemplateCode || null,
      name: dto.name,
      description: dto.description || null,
      demo_template_url: dto.demo_template_url || null,
      isActive: false, // Explicitly set isActive to false on creation
    });

    if (file) {
      const uploadedFileName = await this.mediaService.uploadImage(
        file,
        'none',
        'template',
      );
      template.image = uploadedFileName;
    } else if (dto.image) {
      template.image = dto.image;
    }

    applyAudit(template, user, true);
    return this.templateRepo.save(template);
  }

  async list(page = 1, limit = 10, search?: string, isActive?: boolean) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 10;

    const qb = this.templateRepo.createQueryBuilder('template');

    if (search && search.trim() !== '') {
      qb.andWhere(
        '(LOWER(template.name) LIKE LOWER(:q) OR LOWER(template.description) LIKE LOWER(:q) OR LOWER(template.template_code) LIKE LOWER(:q))',
        { q: `%${search.trim().toLowerCase()}%` },
      );
    }

    if (isActive !== undefined && isActive !== null) {
      qb.andWhere('template.isActive = :isActive', { isActive });
    }

    qb.orderBy('template.created_datetime', 'DESC');

    return paginate(qb, pageNum, limitNum);
  }

  async view(id?: number, templateCode?: string): Promise<Template> {
    if (!id && !templateCode) {
      throw new BadRequestException(
        'Either id or template_code must be provided',
      );
    }

    const where = id ? { id } : { template_code: templateCode?.trim() };
    const template = await this.templateRepo.findOne({
      where,
      relations: ['pages'],
    });

    if (!template) {
      throw new NotFoundException(
        `Template ${id ? `with ID ${id}` : `with template_code '${templateCode}'`} not found`,
      );
    }

    return template;
  }

  async update(
    dto: UpdateTemplateDto,
    file: Express.Multer.File | undefined,
    user: any,
  ): Promise<Template> {
    const template = await this.templateRepo.findOne({
      where: { id: dto.id },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${dto.id} not found`);
    }

    if (dto.template_code !== undefined && dto.template_code.trim() !== '') {
      const trimmed = dto.template_code.trim();
      const existing = await this.templateRepo.findOne({
        where: { template_code: trimmed },
      });
      if (existing && existing.id !== template.id) {
        throw new BadRequestException(
          `Template code '${trimmed}' already exists`,
        );
      }
      template.template_code = trimmed;
    }

    if (file) {
      const uploadedFileName = await this.mediaService.uploadImage(
        file,
        'none',
        'template',
      );
      template.image = uploadedFileName;
    } else if (dto.image !== undefined) {
      template.image = dto.image;
    }

    if (dto.name !== undefined) {
      template.name = dto.name;
    }

    if (dto.description !== undefined) {
      template.description = dto.description;
    }

    if (dto.demo_template_url !== undefined) {
      template.demo_template_url = dto.demo_template_url;
    }

    if (dto.isActive !== undefined) {
      template.isActive =
        typeof dto.isActive === 'string'
          ? (dto.isActive as string).toLowerCase() === 'true' ||
            dto.isActive === '1'
          : Boolean(dto.isActive);
    }

    applyAudit(template, user, false);
    return this.templateRepo.save(template);
  }

  async updateStatus(
    id?: number,
    templateCode?: string,
    isActive?: boolean,
    user?: any,
  ): Promise<Template> {
    if (!id && !templateCode) {
      throw new BadRequestException(
        'Either id or template_code must be provided',
      );
    }

    const where = id ? { id } : { template_code: templateCode?.trim() };
    const template = await this.templateRepo.findOne({
      where,
    });

    if (!template) {
      throw new NotFoundException(
        `Template ${id ? `with ID ${id}` : `with template_code '${templateCode}'`} not found`,
      );
    }

    template.isActive = isActive;
    applyAudit(template, user, false);
    return this.templateRepo.save(template);
  }

  async delete(
    id?: number,
    templateCode?: string,
  ): Promise<{ id: number; template_code?: string; message: string }> {
    if (!id && !templateCode) {
      throw new BadRequestException(
        'Either id or template_code must be provided',
      );
    }

    const where = id ? { id } : { template_code: templateCode?.trim() };
    const template = await this.templateRepo.findOne({
      where,
    });

    if (!template) {
      throw new NotFoundException(
        `Template ${id ? `with ID ${id}` : `with template_code '${templateCode}'`} not found`,
      );
    }

    try {
      await this.templateRepo.remove(template);
      return {
        id: template.id,
        template_code: template.template_code,
        message: 'Template deleted successfully',
      };
    } catch (error) {
      throw new BadRequestException(
        `Failed to delete template: ${error.message || 'It may be in use by other entities'}`,
      );
    }
  }

  // Compatibility helpers
  async findAll() {
    return this.list(1, 100);
  }

  async findOne(id: number) {
    return this.view(id);
  }

  async remove(id: number) {
    return this.delete(id);
  }
}
