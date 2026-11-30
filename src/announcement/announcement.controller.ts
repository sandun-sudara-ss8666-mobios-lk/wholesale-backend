import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards
} from '@nestjs/common';
import { Public } from 'src/auth/decorators/public.decorator';
import { AdminJwtGuard } from 'src/auth/guards/admin-jwt.guard';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { AnnouncementService } from './announcement.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { UpdateAnnouncementDto } from './dto/update-announcement.dto';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

@Controller('announcement')
@UseGuards(UnifiedRolesGuard)
export class AnnouncementController {
  constructor(private readonly announcementService: AnnouncementService) {}

  @Post('upsert')
  @Roles('admin','vendor')
  async upsertAnnouncement(
    @Body()
    upsertAnnouncementDto: CreateAnnouncementDto | UpdateAnnouncementDto,
  ) {
    try {
      const payload = await this.announcementService.upsertAnnouncement(
        upsertAnnouncementDto,
      );

      return handleApiResponse(
        'Announcement processed successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to process announcement',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('view')
  @Public()
  async getAnnouncement(
    @Body('vendor_id') vendor_id?: number,
  ) {
    try {
      const payload = await this.announcementService.getAnnouncement(vendor_id);
      return handleApiResponse(
        'Announcements retrieved successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to retrieve announcements',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('delete')
  @Roles('admin')
  async deleteAnnouncement() {
    try {
      const payload = await this.announcementService.deleteAnnouncement();
      return handleApiResponse(
        'Announcement deleted successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to delete announcement',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
  
  // @UseGuards(AdminJwtGuard)
  // @Post('create')
  // async createAnnouncement(
  //   @Body() createAnnouncementDto: CreateAnnouncementDto,
  // ) {
  //   try {
  //     const payload = await this.announcementService.createAnnouncement(
  //       createAnnouncementDto,
  //     );
  //     return handleApiResponse(
  //       'Announcement created successfully',
  //       HttpStatus.CREATED,
  //       payload,
  //       null,
  //     );
  //   } catch (error) {
  //     console.error(error);
  //     return handleApiResponse(
  //       'Failed to create announcement',
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //       null,
  //       error,
  //     );
  //   }
  // }

  // @UseGuards(AdminJwtGuard)
  // @Patch('update/:id')
  // async updateAnnouncement(
  //   @Param('id') id: string,
  //   @Body() updateAnnouncementDto: UpdateAnnouncementDto,
  // ) {
  //   try {
  //     const payload = await this.announcementService.updateAnnouncement(
  //       id,
  //       updateAnnouncementDto,
  //     );
  //     return handleApiResponse(
  //       'Announcement updated successfully',
  //       HttpStatus.CREATED,
  //       payload,
  //       null,
  //     );
  //   } catch (error) {
  //     console.error(error);
  //     return handleApiResponse(
  //       'Failed to update announcement',
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //       null,
  //       error,
  //     );
  //   }
  // }

  // @Public()
  // @Get('paginated-all')
  // async getAllAnnouncement(@Query() query: GenericFilter) {
  //   try {
  //     const payload = await this.announcementService.getAllAnnouncement(query);
  //     return handleApiResponse(
  //       'Announcements retrieved successfully',
  //       HttpStatus.OK,
  //       payload,
  //       null,
  //     );
  //   } catch (error) {
  //     console.error(error);
  //     return handleApiResponse(
  //       'Failed to retrieve announcements',
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //       null,
  //       error,
  //     );
  //   }
  // }
  @Post()
  create(@Body() createAnnouncementDto: CreateAnnouncementDto) {
    return this.announcementService.create(createAnnouncementDto);
  }

  @Get()
  findAll() {
    return this.announcementService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.announcementService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateAnnouncementDto: UpdateAnnouncementDto,
  ) {
    return this.announcementService.update(+id, updateAnnouncementDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.announcementService.remove(+id);
  }
}
