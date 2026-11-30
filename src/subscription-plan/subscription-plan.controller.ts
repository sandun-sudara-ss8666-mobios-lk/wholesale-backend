/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {Controller, Post, Body, HttpStatus, Req, UnauthorizedException, Headers} from '@nestjs/common';
import {SubscriptionPlanService} from './subscription-plan.service';
import {CreateSubscriptionPlanDto} from './dto/create-subscription-plan.dto';
import {handleApiResponse} from 'src/common/helpers/response.helper';
import {SubscriptionPlanDto} from './dto/subscription-plan.dto';
import {CreateUserAddressDto} from "../user-address/dto/create-user-address.dto";
import { ServiceProviderService } from 'src/service-provider/service-provider.service';
import {
    CreateSubscriptionFeatureDto,
    UpdateSubscriptionFeatureDto,
} from './dto/subscription-feature.dto';
import {
    AssignPlanFeatureDto,
    PlanFeaturesDto,
    UpdatePlanFeatureDto,
} from './dto/plan-feature.dto';

@Controller('subscription-plan')
export class SubscriptionPlanController {
    constructor(private readonly subscriptionPlanService: SubscriptionPlanService,) {
    }

    @Post('create')
    async createSubscriptionPlan(
        @Req() req: any,
        @Body() createSubscriptionPlanDto: CreateSubscriptionPlanDto,
    ): Promise<any> {
        try {
            const payload = await this.subscriptionPlanService.createSubscriptionPlan(
                createSubscriptionPlanDto
            );
            return handleApiResponse(
                'Subscription plan created successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error creating subscription plan:', error);
            return handleApiResponse(
                'Failed to create subscription plan',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }

    @Post('update')
    async updateSubscriptionPlan(
        @Req() req: any,
        @Body() createSubscriptionPlanDto: CreateSubscriptionPlanDto,
    ): Promise<any> {
        try {
            const payload = await this.subscriptionPlanService.updateSubscriptionPlan(
                createSubscriptionPlanDto
            );
            return handleApiResponse(
                'Subscription plan updated successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error updating subscription plan:', error);
            return handleApiResponse(
                'Failed to update subscription plan',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }

    }

    @Post('list')
    async listSubscriptionPlan(
        @Req() req: any,
        @Body() subscriptionPlanDto: SubscriptionPlanDto,
    ): Promise<any> {
        try {
            const payload = await this.subscriptionPlanService.listSubscriptionPlan(
                subscriptionPlanDto
            );
            return handleApiResponse(
                'Subscription plans list successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.error('Error listing subscription plans:', error);
            return handleApiResponse(
                'Failed to list subscription plans',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }


    @Post('update/default')
    async updateAddressToDefault(  @Req() req: any,
                                   @Body('id') id: number) {
        try {
            const payload = await this.subscriptionPlanService.updateAddressToDefault(id);
            return handleApiResponse(
                'Subscription update successfully',
                HttpStatus.CREATED,
                payload,
                null,
            );
        } catch (error) {
            console.log(error);
            return handleApiResponse(
                'Failed to Subscription update',
                HttpStatus.INTERNAL_SERVER_ERROR,
                null,
                error,
            );
        }
    }

    @Post('inactivate')
    async inactivateSubscriptionPlan(@Body('id') id: number): Promise<any> {
      try {
        const payload =
          await this.subscriptionPlanService.inactivateSubscriptionPlan(id);
        return handleApiResponse(
          'Subscription plan inactivated successfully',
          HttpStatus.OK,
          payload,
          null,
        );
      } catch (error) {
        return handleApiResponse(
          'Failed to inactivate subscription plan',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

    @Post('feature/create')
    async createFeature(@Body() dto: CreateSubscriptionFeatureDto): Promise<any> {
      try {
        const payload = await this.subscriptionPlanService.createFeature(dto);
        return handleApiResponse(
          'Subscription feature created successfully',
          HttpStatus.CREATED,
          payload,
          null,
        );
      } catch (error) {
        return handleApiResponse(
          'Failed to create subscription feature',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

    @Post('feature/update')
    async updateFeature(@Body() dto: UpdateSubscriptionFeatureDto): Promise<any> {
      try {
        const payload = await this.subscriptionPlanService.updateFeature(dto);
        return handleApiResponse(
          'Subscription feature updated successfully',
          HttpStatus.OK,
          payload,
          null,
        );
      } catch (error) {
        return handleApiResponse(
          'Failed to update subscription feature',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

    @Post('feature/list')
    async listFeatures(): Promise<any> {
      try {
        const payload = await this.subscriptionPlanService.listFeatures();
        return handleApiResponse(
          'Subscription features listed successfully',
          HttpStatus.OK,
          payload,
          null,
        );
      } catch (error) {
        return handleApiResponse(
          'Failed to list subscription features',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

    @Post('feature/assign')
    async assignFeature(@Body() dto: AssignPlanFeatureDto): Promise<any> {
      try {
        const payload = await this.subscriptionPlanService.assignFeature(dto);
        return handleApiResponse(
          'Feature assigned to plan successfully',
          HttpStatus.CREATED,
          payload,
          null,
        );
      } catch (error) {
        return handleApiResponse(
          'Failed to assign feature',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

    @Post('feature/value/update')
    async updatePlanFeature(@Body() dto: UpdatePlanFeatureDto): Promise<any> {
      try {
        const payload = await this.subscriptionPlanService.updatePlanFeature(dto);
        return handleApiResponse(
          'Plan feature value updated successfully',
          HttpStatus.OK,
          payload,
          null,
        );
      } catch (error) {
        return handleApiResponse(
          'Failed to update plan feature value',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

    @Post('features')
    async getPlanFeatures(@Body() dto: PlanFeaturesDto): Promise<any> {
      try {
        const payload = await this.subscriptionPlanService.getPlanFeatures(
          dto.plan_id,
        );
        return handleApiResponse(
          'Plan features listed successfully',
          HttpStatus.OK,
          payload,
          null,
        );
      } catch (error) {
        return handleApiResponse(
          'Failed to list plan features',
          HttpStatus.INTERNAL_SERVER_ERROR,
          null,
          error,
        );
      }
    }

      //TODO create API for get list of vendor with subscription plans and check grace period is expired and set vendor as INACTIVE

}
