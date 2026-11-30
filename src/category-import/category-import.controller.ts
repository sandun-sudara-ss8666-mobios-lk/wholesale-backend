import { UseGuards } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpException,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { CategoryImportService } from './category-import.service';
import { CreateCategoryImportDto } from './dto/create-category-import.dto';
import { UpdateCategoryImportDto } from './dto/update-category-import.dto';
import { extname } from 'path';
import { diskStorage } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';

@UseGuards(WholesaleManagementGuard)
@Controller('category-import')
export class CategoryImportController {
  constructor(private readonly categoryImportService: CategoryImportService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/csv',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (file.mimetype !== 'text/csv') {
          return cb(
            new HttpException(
              'Only CSV files are allowed!',
              HttpStatus.BAD_REQUEST,
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async uploadCategoryCSV(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new HttpException('No file uploaded', HttpStatus.BAD_REQUEST);
    }

    await this.categoryImportService.importFromCSV(file.path);
    return {
      message: 'CSV imported successfully',
    };
  }

  @Post()
  create(@Body() createCategoryImportDto: CreateCategoryImportDto) {
    return this.categoryImportService.create(createCategoryImportDto);
  }

  @Get()
  findAll() {
    return this.categoryImportService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.categoryImportService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateCategoryImportDto: UpdateCategoryImportDto,
  ) {
    return this.categoryImportService.update(+id, updateCategoryImportDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.categoryImportService.remove(+id);
  }
}
