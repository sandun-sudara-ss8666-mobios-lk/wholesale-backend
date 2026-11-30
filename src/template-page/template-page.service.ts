/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateTemplatePageDto } from './dto/create-template-page.dto';
import { UpdateTemplatePageDto } from './dto/update-template-page.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { TemplatePage } from './entities/template-page.entity';
import { Repository } from 'typeorm';
import { applyAudit } from 'src/common/helpers/common.helper';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { BOOLEAN_TYPE } from 'src/utils/types';
import { Template } from 'src/template/entities/template.entity';

@Injectable()
export class TemplatePageService {
  constructor(
    @InjectRepository(TemplatePage)
    private readonly templatePageRepo: Repository<TemplatePage>,
    @InjectRepository(Vendor)
    private readonly vendorRepo: Repository<Vendor>,
    @InjectRepository(Template)
    private readonly templateRepository: Repository<Template>
  ) {}

  async create(dto: CreateTemplatePageDto, user: any): Promise<TemplatePage> {
    if (user.role === 'vendor' && (user.main_vendor || Number(dto.vendor_id) !== Number(user.id))) {
      throw new ForbiddenException('Select your own shop.');
    }
    const vendor = dto.vendor_id
      ? await this.vendorRepo.findOneBy({ id: dto.vendor_id })
      : null;

    if (dto.vendor_id && !vendor) {
      throw new NotFoundException('Vendor not found.');
    }

    const template = dto.template_id
      ? await this.templateRepository.findOneBy({ id: dto.template_id })
      : null;

    if (dto.template_id && !template) {
      throw new NotFoundException('Template not found.');
    }

    const path = dto.path;
    const vendor_id = dto.vendor_id;

    // let template_page = await this.templatePageRepo
    //   .createQueryBuilder('template_page')
    //   .leftJoinAndSelect('template_page.vendor', 'vendor')
    //   .where('template_page.path = :path', { path })
    //   .andWhere(
    //     vendor_id ? 'vendor.id = :vendor_id' : 'template_page.vendor IS NULL',
    //     { vendor_id },
    //   )
    //   .getOne();

    let template_page = await this.templatePageRepo
    .createQueryBuilder('template_page')
    .leftJoinAndSelect('template_page.vendor', 'vendor')
    .where('template_page.path = :path', { path })
    .andWhere('template_page.is_deleted = :isDeleted', { isDeleted: 'N' }) 
    .andWhere(
      vendor_id ? 'vendor.id = :vendor_id' : 'template_page.vendor IS NULL',
      { vendor_id },
    )
    .getOne();

    if (template_page) {
      // Update existing
      Object.assign(template_page, dto);
      template_page.vendor = vendor;
      template_page.template = template;
      applyAudit(template_page, user, false);
    } else {
      // Create new
      template_page = this.templatePageRepo.create({
        ...dto,
        vendor,
        template,
      });
      applyAudit(template_page, user, true);
    }

    return this.templatePageRepo.save(template_page);
  }

    async softDelete(id: string, user: any): Promise<any> {

      const templatePage = await this.templatePageRepo.findOne({
        where: { id, is_deleted: 'N' },
        relations: ['vendor'],
      });

      if (!templatePage) {
        throw new NotFoundException('Template page not found or already deleted');
      }

      if (user.role === 'vendor' && (user.main_vendor || templatePage.vendor?.id !== user.id)) {
        throw new ForbiddenException('Select your own shop.');
      }

      // Soft delete
      templatePage.is_deleted = 'Y';

      // Apply audit (updated_by, updated_at, etc.)
      applyAudit(templatePage, user, false);

      await this.templatePageRepo.save(templatePage);

      return {
        id: templatePage.id,
        is_deleted: templatePage.is_deleted,
      };
    }

  async getByPathAndVendor(
    path: string,
    vendor_id?: number,
  ): Promise<TemplatePage> {
    const query = this.templatePageRepo
      .createQueryBuilder('template_page')
      .leftJoin('template_page.vendor', 'vendor')
      .leftJoinAndSelect('template_page.template', 'template')
      .where('template_page.path = :path', { path })
      .andWhere('template_page.is_active = :active', { active: BOOLEAN_TYPE.Y });

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    } else {
      query.andWhere('template_page.vendor IS NULL');
    }

    const template = await query.getOne();

    if (!template) {
      throw new NotFoundException('Template page not found');
    }

    return template;
  }

  findAll() {
    return `This action returns all templatePage`;
  }

  findOne(id: number) {
    return `This action returns a #${id} templatePage`;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  update(id: number, updateTemplatePageDto: UpdateTemplatePageDto) {
    return `This action updates a #${id} templatePage`;
  }

  remove(id: number) {
    return `This action removes a #${id} templatePage`;
  }
}
