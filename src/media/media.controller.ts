import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as fs from 'fs';
import * as path from 'path';
import { VendorJwtGuard } from 'src/auth/guards/vendor-jwt.guard';
import { IMAGETYPE } from 'src/utils/types';
import { handleApiResponse } from '../common/helpers/response.helper';
import { MediaService } from './media.service';
import { Public } from 'src/auth/decorators/public.decorator';
import { Response } from 'express';

@Controller('media')
export class MediaController {
  constructor(private readonly MediaService: MediaService) {}

  @Public()
  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
    @Query('vendor_id') vendor_id: string,
    @Body('type') type: IMAGETYPE,
  ) {
    try {
      const payload = await this.MediaService.uploadImage(file,vendor_id, type);
      return handleApiResponse(
        'Image Uploaded successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to upload image',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Public()
  @Get(':imgpath')
  seeUploadedFile(
    @Param('imgpath') image: string,
    @Query('type') type: IMAGETYPE, // Use @Query to extract type
    @Res() res: Response,
  ) {
    try {
      const assetDirectory = path.join(process.cwd(), 'assets', type);
      const filePath = path.join(assetDirectory, image);

      if (!fs.existsSync(filePath)) {
        res.status(HttpStatus.NOT_FOUND).json({
          status: HttpStatus.NOT_FOUND,
          message: 'File not found or type is invalid',
          data: null,
        });
        return;
      }

      // Send the file if it exists
      res.sendFile(image, { root: assetDirectory });
    } catch (e) {
      console.error(e);
      res.status(HttpStatus.NOT_FOUND).json({
        message: 'File not found or type is invalid',
      });
    }
  }
}
