import { Controller, Get, Post, Body, Patch, Param, Delete, Req, HttpStatus, Res } from '@nestjs/common';
import { BundlePackageService } from './bundle-package.service';
import { CreateBundlePackageDto } from './dto/create-bundle-package.dto';
import { UpdateBundlePackageDto } from './dto/update-bundle-package.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { BundlePackageDto } from './dto/bundle-package.dto';
import { BUNDLE_TYPE } from 'src/utils/types';

@Controller('bundle-package')
export class BundlePackageController {
  constructor(private readonly bundlePackageService: BundlePackageService) {}

 @Post('create')
      async createBundlePackage(
          @Req() req: any,
          @Body() createBundlePackageDto: CreateBundlePackageDto,
      ): Promise<any> {
          try {
              const payload = await this.bundlePackageService.createBundlePackage(
                createBundlePackageDto
              );
              return handleApiResponse(
                  'Bundle package created successfully',
                  HttpStatus.CREATED,
                  payload,
                  null,
              );
          } catch (error) {
              console.error('Error creating bundle package:', error);
              return handleApiResponse(
                  'Failed to create bundle package',
                  HttpStatus.INTERNAL_SERVER_ERROR,
                  null,
                  error,
              );
          }
  
      }
   @Post('update')
       async updateBundlePackage(
           @Req() req: any,
           @Body() createBundlePackageDto: CreateBundlePackageDto,
       ): Promise<any> {
           try {
               const payload = await this.bundlePackageService.updateBundlePackage(
                createBundlePackageDto
               );
               return handleApiResponse(
                   'Bundle package updated successfully',
                   HttpStatus.CREATED,
                   payload,
                   null,
               );
           } catch (error) {
               console.error('Error updating bundle package:', error);
               return handleApiResponse(
                   'Failed to update bundle package',
                   HttpStatus.INTERNAL_SERVER_ERROR,
                   null,
                   error,
               );
           }
   
       }
   @Post('list')
       async listBundlePackage(
           @Req() req: any,
           @Body() bundlePackageDto: BundlePackageDto,
       ): Promise<any> {
           try {
               const payload = await this.bundlePackageService.listBundlePackage(
                bundlePackageDto
               );
               return handleApiResponse(
                   'Bundle packages list successfully',
                   HttpStatus.CREATED,
                   payload,
                   null,
               );
           } catch (error) {
               console.error('Error listing bundle packages:', error);
               return handleApiResponse(
                   'Failed to list bundle packages',
                   HttpStatus.INTERNAL_SERVER_ERROR,
                   null,
                   error,
               );
           }
   
   }

   @Post('export')
       async exportBundlesToExcel(
           @Body() bundlePackageDto: BundlePackageDto,
           @Res() res: any,
       ): Promise<any> {
           try {
               const payload = await this.bundlePackageService.exportBundlesToExcel(
                bundlePackageDto,
                res
               );
               return handleApiResponse(
                   'Bundle packages exported successfully',
                   HttpStatus.CREATED,
                   payload,
                   null,
               );
           } catch (error) {
               console.error('Error exporting bundle packages:', error);
               return handleApiResponse(
                   'Failed to export bundle packages',
                   HttpStatus.INTERNAL_SERVER_ERROR,
                   null,
                   error,
               );
           }
   
   }

   @Post('list/available')
       async getAvailableBundles(
           @Body('vendor_id') vendor_id: number,
           @Body('type') type: BUNDLE_TYPE,
       ): Promise<any> {
           try {
               const payload = await this.bundlePackageService.getAvailableBundles(
                vendor_id, type
               );
               return handleApiResponse(
                   'Bundle list fetched successfully',
                   HttpStatus.CREATED,
                   payload,
                   null,
               );
           } catch (error) {
               console.error('Error listing bundle:', error);
               return handleApiResponse(
                   'Failed to list bundle',
                   HttpStatus.INTERNAL_SERVER_ERROR,
                   null,
                   error,
               );
           }
   
   }

   @Post('delete')
       async deleteBundlePackage(
           @Body('id') id: number,
       ): Promise<any> {
           try {
               const payload = await this.bundlePackageService.deleteBundlePackage(
                id
               );
               return handleApiResponse(
                   'Bundle deleted successfully',
                   HttpStatus.CREATED,
                   payload,
                   null,
               );
           } catch (error) {
               console.error('Error deleting bundle:', error);
               return handleApiResponse(
                   'Failed to delete bundle',
                   HttpStatus.INTERNAL_SERVER_ERROR,
                   null,
                   error,
               );
           }
   
   }

   @Post('product/delete')
       async deleteBundleProductById(
           @Body('bundle_product_id') bundle_product_id: number,
       ): Promise<any> {
           try {
               const payload = await this.bundlePackageService.deleteBundleProductById(
                bundle_product_id
               );
               return handleApiResponse(
                   'Bundle product deleted successfully',
                   HttpStatus.CREATED,
                   payload,
                   null,
               );
           } catch (error) {
               console.error('Error deleting bundle product:', error);
               return handleApiResponse(
                   'Failed to delete bundle product',
                   HttpStatus.INTERNAL_SERVER_ERROR,
                   null,
                   error,
               );
           }
   
   }
}
