/* eslint-disable prettier/prettier */
import {
    Body,
    Controller,
    HttpStatus,
    Post,
    Req,
    Res,
    UseGuards,
} from '@nestjs/common';
import {ProductService} from './product.service';
import {CreateProductDto} from './dto/create-product.dto';
import {handleApiResponse} from "../common/helpers/response.helper";
import {ProductDto} from "./dto/product.dto";
import { IS_APPROVED_METHOD } from 'src/utils/types';
import { CurrentUser } from 'src/auth/decorators/user.decorator';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { Public } from 'src/auth/decorators/public.decorator';

@Controller('products')
@UseGuards(UnifiedRolesGuard)
export class ProductController {
    constructor(private readonly productService: ProductService) {
    }


    @Post('create')
    @Roles('admin', 'vendor')
    async createProduct(
        @Req() req: any,
        @Body() createProductDto: CreateProductDto,
        @CurrentUser() user: any
    ): Promise<any> {
        try {
            const payload = await this.productService.createProduct(
                createProductDto,
                user
            );
            return handleApiResponse(
                'Product created successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error creating product:', error);
            return handleApiResponse(
                'Failed to create product',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }

    @Post('update')
    @Roles('admin', 'vendor')
    async updateProduct(
        @Req() req: any,
        @Body() createProductDto: CreateProductDto,
        @CurrentUser() user: any
    ): Promise<any> {
        try {
            const payload = await this.productService.updateProduct(
                createProductDto,
                user
            );
            return handleApiResponse(
                'Product update successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error updating product:', error);
            return handleApiResponse(
                'Failed to update product',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }


    @Post('list')
    @Public()
    async listProduct(
        @Req() req: any,
        @Body() productDto: ProductDto,
    ): Promise<any> {
        try {
            const payload = await this.productService.listProduct(
                productDto
            );
            return handleApiResponse(
                'Products list successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error list products:', error);
            return handleApiResponse(
                'Failed to list products',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }

    @Post('export')
    @Roles('admin', 'vendor')
    async exportProductsToExcel(
        @Body() productDto: ProductDto,
        @Res() req: any,
    ): Promise<any> {
        try {
            const payload = await this.productService.exportProductsToExcel(
                productDto,
                req
            );
            return handleApiResponse(
                'Products exported successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error export products:', error);
            return handleApiResponse(
                'Failed to export products',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }

    @Post('view')
    @Public()
    async viewProduct(
        @Req() req: any,
        @Body('product_id') id: string,
        @Body('user_id') user_id: number,
        @Body('storefront') storefront?: boolean,
    ): Promise<any> {
        try {
            const payload = await this.productService.viewProduct(
                id,
                user_id,
                storefront === true,
            );
            return handleApiResponse(
                'Products viewed successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error view products:', error);
            return handleApiResponse(
                'Failed to view products',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }

    @Post('status/update')
    @Roles('admin', 'vendor')
    async productStatusUpdate(
        @Req() req: any,
        @Body('product_id') id: string,
        @Body('status') status: string
    ): Promise<any> {
        try {
            const payload = await this.productService.productStatusUpdate(
                id,status
            );
            return handleApiResponse(
                'Product status updated successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error updating product:', error);
            return handleApiResponse(
                'Failed to update status of product',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }

    @Post('approval')
    @Roles('admin', 'vendor')
    async productApproval(
        @Req() req: any,
        @Body('product_id') id: string,
        @Body('is_approved') is_approved: IS_APPROVED_METHOD
    ): Promise<any> {
        try {
            const payload = await this.productService.productApproval(
                id,is_approved
            );
            return handleApiResponse(
                'Products approval updated successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error approval products:', error);
            return handleApiResponse(
                'Failed to update approval of products',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }


    @Post('delete')
    @Roles('admin', 'vendor')
    async deleteProduct(
        @Req() req: any,
        @Body('product_id') id: string
    ): Promise<any> {
        try {
            const payload = await this.productService.deleteProduct(
                id
            );
            return handleApiResponse(
                'Products deleted successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error deleting product:', error);
            return handleApiResponse(
                'Failed to delete product',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }

    @Post('category/suggestions')
    @Public()
    async getSuggestedCategories(
        @Body('product_id') product_id: string,
        @Body('limit') limit: number,
    ): Promise<any> {
        try {
        const categories = await this.productService.getSuggestedCategories(product_id, limit);
        return handleApiResponse(
            'Category suggestions retrieved successfully',
            HttpStatus.OK,
            categories,
            null,
        );
        } catch (error) {
        console.error('Error fetching category suggestions:', error);
        return handleApiResponse(
            'Failed to retrieve category suggestions',
            HttpStatus.INTERNAL_SERVER_ERROR,
            null,
            error,
        );
        }
    }

    @Post('move/bin')
    @Roles('admin', 'vendor')
    async moveToRecycleBin(
        @Body('product_id') id: string
    ): Promise<any> {
        try {
            const payload = await this.productService.moveToRecycleBin(
                id
            );
            return handleApiResponse(
                'Product successfully moved to recycle bin',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error move product:', error);
            return handleApiResponse(
                'Failed to move product to recycle bin',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }
}
