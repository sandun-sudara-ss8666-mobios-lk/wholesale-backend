/* eslint-disable prettier/prettier */
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpStatus,
  UnauthorizedException,
  Headers,
  Req,
  Query,
} from '@nestjs/common';
import { ServiceProviderService } from './service-provider.service';
import { CreateServiceProviderDto } from './dto/create-service-provider.dto';
import { UpdateServiceProviderDto } from './dto/update-service-provider.dto';
import { RegisterVendorDto } from 'src/vendor/dto/register-vendor.dto';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { SubscriptionPlanDto } from 'src/subscription-plan/dto/subscription-plan.dto';
import { SubscriptionPlanService } from 'src/subscription-plan/subscription-plan.service';
import { VendorService } from 'src/vendor/vendor.service';
import { BundlePackageDto } from 'src/bundle-package/dto/bundle-package.dto';
import { BundlePackageService } from 'src/bundle-package/bundle-package.service';
import { UpdateVendorSubscriptionDto } from './dto/update-vendor-subscription.dto';
import { ListProviderProductsDto } from './dto/list-provider-products.dto';
import { vendorRegistrationMessage } from 'src/vendor/default-shop-setup';

@Controller('service-provider')
export class ServiceProviderController {
  constructor(
    private readonly serviceProviderService: ServiceProviderService,
    private readonly subscriptionPlanService: SubscriptionPlanService,
    private readonly bundlePackageService: BundlePackageService,
    private readonly vendorService: VendorService
  ) {}

  @Post('product/list')
  async listProducts(
    @Headers('x-api-key') apiKey: string,
    @Body() dto: ListProviderProductsDto,
  ): Promise<any> {
    try {
      if (!apiKey) throw new UnauthorizedException('API key is required');
      await this.serviceProviderService.validateApiKey(apiKey);
      const payload = await this.serviceProviderService.listProducts(dto);
      return handleApiResponse('Products list successfully', HttpStatus.CREATED, payload, null);
    } catch (error) {
      return handleApiResponse(
        error.message || 'Failed to list products',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('vendor/register')
  async createAdmin(
    @Headers('x-api-key') api_key: string,
    @Body() registerVendorDto: RegisterVendorDto,
  ) {
    try {
      if (!api_key) {
        throw new UnauthorizedException('API key is required');
      }
      await this.serviceProviderService.validateApiKey(api_key);
      const payload =
        await this.serviceProviderService.registerVendor(registerVendorDto);
      return handleApiResponse(
        vendorRegistrationMessage(payload),
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error(error);
      return handleApiResponse(
        error.message || 'Failed to create vendor',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createServiceProviderDto: CreateServiceProviderDto) {
    return this.serviceProviderService.create(createServiceProviderDto);
  }

  @Get()
  findAll() {
    return this.serviceProviderService.findAll();
  }

  @Get('subscription-plans-sync')
  async listSubscriptionPlansForSync(
    @Headers('x-api-key') apiKey: string,
    @Query('page') page = '1',
    @Query('limit') limit = '100',
    @Query('updated_after') updatedAfter?: string,
  ): Promise<any> {
    try {
      if (!apiKey) throw new UnauthorizedException('API key is required');
      await this.serviceProviderService.validateApiKey(apiKey);
      const payload = await this.subscriptionPlanService.listSubscriptionPlansForSync(
        Number(page),
        Number(limit),
        updatedAfter,
      );
      return handleApiResponse(
        'Subscription plans listed successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        error.message || 'Failed to list subscription plans',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get('subscription-plans-sync/:id')
  async getSubscriptionPlanForSync(
    @Headers('x-api-key') apiKey: string,
    @Param('id') id: string,
  ): Promise<any> {
    try {
      if (!apiKey) throw new UnauthorizedException('API key is required');
      await this.serviceProviderService.validateApiKey(apiKey);
      const payload = await this.subscriptionPlanService.getSubscriptionPlanForSync(
        Number(id),
      );
      return handleApiResponse(
        'Subscription plan fetched successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        error.message || 'Failed to fetch subscription plan',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get('vendor/:externalRefId/subscription')
  async getVendorSubscription(
    @Headers('x-api-key') apiKey: string,
    @Param('externalRefId') externalRefId: string,
  ) {
    try {
      if (!apiKey) throw new UnauthorizedException('API key is required');
      await this.serviceProviderService.validateApiKey(apiKey);
      const subscription = await this.vendorService.getExternalSubscription(Number(externalRefId));
      const plan = subscription.subscription_plan_id == null
        ? null
        : await this.subscriptionPlanService.getSubscriptionPlanForSync(subscription.subscription_plan_id);
      return handleApiResponse(
        'Vendor subscription plan fetched successfully',
        HttpStatus.OK,
        { ...subscription, subscription_plan: plan },
        null,
      );
    } catch (error) {
      return handleApiResponse(
        error.message || 'Failed to fetch vendor subscription plan',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('vendor/subscription/status')
  async updateVendorSubscriptionStatus(
    @Headers('x-api-key') apiKey: string,
    @Body() dto: UpdateVendorSubscriptionDto,
  ): Promise<any> {
    try {
      if (!apiKey) throw new UnauthorizedException('API key is required');
      await this.serviceProviderService.validateApiKey(apiKey);
      const payload = await this.vendorService.updateExternalSubscription(
        dto.externalRefId,
        dto.subscription_status,
        dto.subscription_plan_id,
      );
      return handleApiResponse(
        'Vendor subscription status updated successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        error.message || 'Failed to update vendor subscription status',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get('subscription-plans-list')
  async listActiveSubscriptionPlans(
    @Headers('x-api-key') api_key: string,
  ): Promise<any> {
    try {
      if (!api_key) {
        throw new UnauthorizedException('API key is required');
      }

      await this.serviceProviderService.validateApiKey(api_key);

      const payload =
        await this.serviceProviderService.listActiveSubscriptionPlans();

      return handleApiResponse(
        'Active subscription plans listed successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error listing active subscription plans:', error);
      return handleApiResponse(
        error.message || 'Failed to list active subscription plans',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.serviceProviderService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateServiceProviderDto: UpdateServiceProviderDto,
  ) {
    return this.serviceProviderService.update(+id, updateServiceProviderDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.serviceProviderService.remove(+id);
  }

  @Post('list')
  async listSubscriptionPlanServiceProvider(
    @Headers('x-api-key') api_key: string,
    @Body() subscriptionPlanDto: SubscriptionPlanDto,
  ): Promise<any> {
    try {
      if (!api_key) {
        throw new UnauthorizedException('API key is required');
      }

      await this.serviceProviderService.validateApiKey(api_key);

      const payload =
        await this.subscriptionPlanService.listSubscriptionPlan(
          subscriptionPlanDto,
        );

      return handleApiResponse(
        'Subscription plans listed successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      console.error('Error listing subscription plans:', error);
      return handleApiResponse(
        error.message || 'Failed to list subscription plans',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

        @Post('subscription/change')
            async changeSubscriptionPlanByServiceProvider(
              @Headers('x-api-key') api_key: string,
              @Body('vendor_id') vendor_id: number,
              @Body('subscription_plan_id') subscription_plan_id: number,
            ) {
              try {
                // Check if API key exists
                if (!api_key) {
                  throw new UnauthorizedException('API key is required');
                }
        
                // Validate API key
                await this.serviceProviderService.validateApiKey(api_key);
        
                const payload = await this.vendorService.changeSubscriptionPlan(
                  vendor_id,
                  subscription_plan_id,
                );
        
                return handleApiResponse(
                  'Vendor subscription plan changed successfully',
                  HttpStatus.CREATED,
                  payload,
                  null,
                );
              } catch (error) {
                console.error('Error changing subscription plan:', error);
                return handleApiResponse(
                  error.message || 'Failed to change subscription plan',
                  error.status || HttpStatus.INTERNAL_SERVER_ERROR,
                  null,
                  error,
                );
              }
            }

@Post('bundle-package/list')
       async listBundlePackage(
           @Headers('x-api-key') api_key: string,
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
   
   
   @Post('vendor/bundle/add')
     async addBundlePackage(
      @Headers('x-api-key') api_key: string,
      @Body('vendor_id') vendor_id: number,
      @Body('bundle_package_id') bundle_package_id: number) {
       try {
         const payload = await this.vendorService.addBundlePackage(vendor_id,bundle_package_id);
         return handleApiResponse(
             'Vendor bundle package added successfully',
             HttpStatus.CREATED,
             payload,
             null,
         );
       } catch (error) {
         console.error(error);
         return handleApiResponse(
             'Failed to add bundle package',
             HttpStatus.INTERNAL_SERVER_ERROR,
             null,
             error,
         );
       }
     }
}
