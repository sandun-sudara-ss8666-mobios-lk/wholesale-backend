import { UseGuards } from '@nestjs/common';
import { WholesaleManagementGuard } from 'src/auth/guards/wholesale-management.guard';
import {Controller, Get, Post, Body, HttpStatus, Res,} from '@nestjs/common';
import {AttributeService} from './attribute.service';
import {CreateAttributeDto} from './dto/create-attribute.dto';
import {UpdateAttributeDto} from './dto/update-attribute.dto';
import {handleApiResponse} from 'src/common/helpers/response.helper';

@Controller('attribute')
export class AttributeController {

    constructor(private readonly attributeService: AttributeService) {
    }

    @UseGuards(WholesaleManagementGuard)
  @Post('create')
    async create(@Body() createAttributeDto: CreateAttributeDto) {

        try {
            return handleApiResponse(
                'Attribute created successfully',
                HttpStatus.CREATED,
                await this.attributeService.create(createAttributeDto),
                null,
            );
        } catch (error) {
            console.error(error);
            return handleApiResponse(
                'Failed to create attribute',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }

    @Get('all')
    async findAll() {
        try {

            return handleApiResponse(
                'Attribute list successfully',
                HttpStatus.CREATED,
                await this.attributeService.findAll(),
                null,
            );
        } catch (error) {
            console.error(error);
            return handleApiResponse(
                'Failed to list attribute',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }

    @Post('list')
    async list(
        @Body('page') page: number,
        @Body('limit') limit: number,
        @Body('name') name?: string,
    ) {
        try {

            return handleApiResponse(
                'Attribute list successfully',
                HttpStatus.CREATED,
                await this.attributeService.list(page, limit, name),
                null,
            );
        } catch (error) {
            console.error(error);
            return handleApiResponse(
                'Failed to list attribute',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }

    @Post('export')
    async exportAttributesToExcel(@Res() res: any, @Body('name') name?: string) {
        try {

            return handleApiResponse(
                'Attribute exported successfully',
                HttpStatus.CREATED,
                await this.attributeService.exportAttributesToExcel(res, name),
                null,
            );
        } catch (error) {
            console.error(error);
            return handleApiResponse(
                'Failed to export attribute',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }

    @Post('get')
  async findOne(@Body('id') id: number) {
    try {
      return handleApiResponse(
        'Attribute fetched successfully',
        HttpStatus.CREATED,
        await this.attributeService.findOne(id),
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        'Failed to fetched attribute',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }


    @UseGuards(WholesaleManagementGuard)
  @Post('update')
    async update(@Body() updateAttributeDto: UpdateAttributeDto) {

        try {

            return handleApiResponse(
                'Attribute updated successfully',
                HttpStatus.CREATED,
                await this.attributeService.update(updateAttributeDto),
                null,
            );
        } catch (error) {
            console.error(error);
            return handleApiResponse(
                'Failed to updated attribute',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }

    @UseGuards(WholesaleManagementGuard)
  @Post('delete')
    async remove(@Body() updateAttributeDto: UpdateAttributeDto) {
        try {
            return handleApiResponse(
                'Attribute delete successfully',
                HttpStatus.CREATED,
                await this.attributeService.delete(updateAttributeDto),
                null,
            );
        } catch (error) {
            console.error(error);
            return handleApiResponse(
                'Failed to delete attribute',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }
}
