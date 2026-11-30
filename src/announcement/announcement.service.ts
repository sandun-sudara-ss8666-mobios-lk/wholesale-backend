import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { UpdateAnnouncementDto } from './dto/update-announcement.dto';
import { Announcement } from './entities/announcement.entity';

@Injectable()
export class AnnouncementService {
  constructor(
    @InjectRepository(Announcement)
    private announcementRepository: Repository<Announcement>,
  ) {}

  async upsertAnnouncement(
    upsertAnnouncementDto: CreateAnnouncementDto | UpdateAnnouncementDto,
  ): Promise<any> {
    const { vendor_id } = upsertAnnouncementDto;
    const whereCondition = vendor_id
      ? { vendor: { id: vendor_id } }
      : { vendor: null };

    const qb = this.announcementRepository
      .createQueryBuilder('announcement')
      .leftJoin('announcement.vendor', 'vendor');

    if (vendor_id) {
      qb.where('vendor.id = :vendorId', { vendorId: vendor_id });
    } else {
      qb.where('announcement.vendor IS NULL');
    }

    const existingAnnouncement = await qb.getOne();

    let savedAnnouncement: Announcement;

    if (existingAnnouncement) {
      const updated = {
        ...existingAnnouncement,
        ...upsertAnnouncementDto,
      };
      savedAnnouncement = await this.announcementRepository.save(updated);
    } else {
      const newAnnouncement = this.announcementRepository.create({
        ...upsertAnnouncementDto,
        vendor: vendor_id ? { id: vendor_id } : null,
      });
      savedAnnouncement =
        await this.announcementRepository.save(newAnnouncement);
    }

    // Return only relevant fields including vendorId
    return {
      id: savedAnnouncement.id,
      announcement: savedAnnouncement.announcement,
      description: savedAnnouncement.description,
      vendor_id: vendor_id ?? null,
    };
  }

  // view announcement
  async getAnnouncement(vendor_id?: number): Promise<any> {
    const qb = this.announcementRepository
      .createQueryBuilder('announcement')
      .leftJoinAndSelect('announcement.vendor', 'vendor');
  
    if (vendor_id) {
      qb.where('vendor.id = :vendorId', { vendorId: vendor_id });
    } else {
      qb.where('announcement.vendor IS NULL');
    }
  
    const announcement = await qb.getOne();
  
    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }
  
    return {
      id: announcement.id,
      announcement: announcement.announcement,
      description: announcement.description,
      vendor_id: vendor_id ?? null,
    };
  }

  // soft delete announcement
  async deleteAnnouncement(): Promise<any> {
    const announcement = await this.announcementRepository.findOne({
      where: {},
    });
    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }
    return await this.announcementRepository.remove(announcement);
  }

  // async createAnnouncement(
  //   createAnnouncementDto: CreateAnnouncementDto,
  // ): Promise<any> {
  //   try {
  //     const announcement = this.announcementRepository.create(
  //       createAnnouncementDto,
  //     );
  //     return await this.announcementRepository.save(announcement);
  //   } catch (error) {
  //     console.error('Error creating announcement:', error);
  //     return null;
  //   }
  // }

  // // update announcement
  // async updateAnnouncement(
  //   id: string,
  //   updateAnnouncementDto: UpdateAnnouncementDto,
  // ): Promise<any> {
  //   try {
  //     const announcement = await this.announcementRepository.findOne({
  //       where: { id },
  //     });
  //     if (!announcement) {
  //       throw new BadRequestException('Announcement not found');
  //     }
  //     return await this.announcementRepository.save({
  //       ...announcement,
  //       ...updateAnnouncementDto,
  //     });
  //   } catch (error) {
  //     console.error('Error updating announcement:', error);
  //     return null;
  //   }
  // }

  // async getAllAnnouncement(filter: GenericFilter) {
  //   try {
  //     const query =
  //       this.announcementRepository.createQueryBuilder('announcement');

  //     query.where('announcement.is_deleted = :is_deleted', {
  //       is_deleted: false,
  //     });

  //     const options = {
  //       page: filter.page,
  //       limit: filter.limit,
  //       search: filter.search,
  //       sortBy: filter.sortBy ? `announcement.${filter.sortBy}` : undefined,
  //       order: filter.order,
  //       searchFields: ['announcement.announcement', 'announcement.description'],
  //     };

  //     return await applyPaginationAndSorting(query, options);
  //   } catch (error) {
  //     console.error('Error fetching announcements:', error);
  //     return null;
  //   }
  // }

  create(createAnnouncementDto: CreateAnnouncementDto) {
    return 'This action adds a new announcement';
  }

  findAll() {
    return `This action returns all announcement`;
  }

  findOne(id: number) {
    return `This action returns a #${id} announcement`;
  }

  update(id: number, updateAnnouncementDto: UpdateAnnouncementDto) {
    return `This action updates a #${id} announcement`;
  }

  remove(id: number) {
    return `This action removes a #${id} announcement`;
  }
}
