import { BadRequestException, Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { IMAGETYPE } from 'src/utils/types';

@Injectable()
export class MediaService {
  constructor() {}

  private validTypes: IMAGETYPE[] = [
    'chat-document',
    'quatation-document',
    'profile',
    'banner',
    'home',
    'brand',
    'category',
    'product',
    'payment',
    'br_document',
    'logo',
    'hero',
    'promotion',
    'template',
  ];

  async uploadImage(
    file: Express.Multer.File,
    vendor_id: string,
    type: IMAGETYPE,
  ): Promise<string> {
    let vendor_id_save = '';
    if (!vendor_id) {
      vendor_id_save = 'none';
    } else {
      vendor_id_save = vendor_id;
    }

    if (!type || !this.validTypes.includes(type)) {
      throw new BadRequestException(
        `Invalid image type. Allowed types: ${this.validTypes.join(', ')}`,
      );
    }
    // Keep uploads beside the assets served by MediaController. `__dirname`
    // changes between ts-node and compiled Nest builds, which can otherwise
    // make successful uploads invisible to GET /media/:filename.
    const uploadPath = path.join(process.cwd(), 'assets', type);

    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }

    console.log(file);

    // Save the file to the server
    const fileName = `${vendor_id_save}-${Date.now()}-${file.originalname}`;
    const filePath = path.join(uploadPath, fileName);
    fs.writeFileSync(filePath, file.buffer);

    return fileName;
  }
}
