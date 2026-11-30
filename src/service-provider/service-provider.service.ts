import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateServiceProviderDto } from './dto/create-service-provider.dto';
import { UpdateServiceProviderDto } from './dto/update-service-provider.dto';
import { VendorService } from 'src/vendor/vendor.service';
import { RegisterVendorDto } from 'src/vendor/dto/register-vendor.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ServiceProvider } from './entities/service-provider.entity';
import { Repository } from 'typeorm';
import { SubscriptionPlan } from '../subscription-plan/entities/subscription-plan.entity';
import { FeatureValueType } from '../subscription-plan/entities/subscription-feature.entity';
import { SubscriptionPlanFeature } from '../subscription-plan/entities/subscription-plan-feature.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { ProductService } from '../product/product.service';
import { ListProviderProductsDto } from './dto/list-provider-products.dto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ProductDto } from '../product/dto/product.dto';

@Injectable()
export class ServiceProviderService {
  constructor(
    @InjectRepository(ServiceProvider)
    private readonly serviceProviderRepository: Repository<ServiceProvider>,
    @InjectRepository(SubscriptionPlan)
    private readonly subscriptionPlanRepository: Repository<SubscriptionPlan>,
    private readonly vendorService: VendorService,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    private readonly productService: ProductService,
  ) {}

  async listProducts(input: ListProviderProductsDto) {
    const dto = plainToInstance(ListProviderProductsDto, input ?? {});
    const errors = validateSync(dto, { whitelist: true });
    if (errors.length) {
      throw new BadRequestException(errors.flatMap((error) => Object.values(error.constraints ?? {})).join('; '));
    }
    if (dto.externalRefId == null && dto.vendorId == null) {
      throw new BadRequestException('vendorId or externalRefId is required');
    }

    // Resolve external references strictly; the legacy vendor helper also falls back to internal IDs.
    let vendor: Vendor | null = null;
    if (dto.externalRefId != null) {
      vendor = await this.vendorRepository.findOne({ where: { externalRefId: dto.externalRefId } });
    }
    if (!vendor && dto.vendorId != null) {
      vendor = await this.vendorRepository.findOne({ where: { id: dto.vendorId } });
    }
    if (!vendor) throw new NotFoundException('Vendor not found');

    const { vendorId, externalRefId, categoryId, subCategoryId, ...filters } = dto;
    return this.productService.listProduct({
      ...filters,
      vendor_id: vendor.id,
      category_id: categoryId ?? filters.category_id,
      sub_category_id: subCategoryId ?? filters.sub_category_id,
    } as ProductDto);
  }

  async validateApiKey(api_key: string): Promise<ServiceProvider> {
    const provider = await this.serviceProviderRepository.findOne({
      where: { api_key: api_key },
    });
    if (!provider) {
      throw new UnauthorizedException('Invalid or missing API key');
    }
    return provider;
  }

  async registerVendor(registerVendorDto: RegisterVendorDto) {
    if (registerVendorDto.externalRefId == null) {
      throw new BadRequestException('externalRefId is required');
    }
    if (registerVendorDto.subscription_plan_id == null) {
      throw new BadRequestException('subscription_plan_id is required');
    }
    registerVendorDto.is_need_to_store = 'Y';

    return this.vendorService.createVendor(registerVendorDto, true);
  }

  async listActiveSubscriptionPlans(): Promise<any[]> {
    const plans = await this.subscriptionPlanRepository.find({
      where: { is_active: true },
      relations: ['plan_features', 'plan_features.feature'],
      order: { created_datetime: 'DESC' },
    });

    return plans.map((plan) => {
      const { plan_features, ...subscriptionPlan } = plan;
      return {
        ...subscriptionPlan,
        monthly_price: Number(plan.price),
        setup_price: Number(plan.setup_price ?? 0),
        features: (plan_features ?? []).map((assignment) => ({
          id: assignment.feature.id,
          key: assignment.feature.feature_key,
          name: assignment.feature.name,
          type: assignment.feature.value_type,
          value: this.getFeatureValue(assignment),
          display_text: assignment.display_text,
        })),
      };
    });
  }

  private getFeatureValue(
    assignment: SubscriptionPlanFeature,
  ): boolean | number | string {
    switch (assignment.feature.value_type) {
      case FeatureValueType.BOOLEAN:
        return Boolean(assignment.value_boolean);
      case FeatureValueType.INTEGER:
        return Number(assignment.value_integer);
      case FeatureValueType.DECIMAL:
        return Number(assignment.value_decimal);
      case FeatureValueType.STRING:
      case FeatureValueType.ENUM:
        return assignment.value_string;
    }
  }

  create(createServiceProviderDto: CreateServiceProviderDto) {
    return 'This action adds a new serviceProvider';
  }

  findAll() {
    return `This action returns all serviceProvider`;
  }

  findOne(id: number) {
    return `This action returns a #${id} serviceProvider`;
  }

  update(id: number, updateServiceProviderDto: UpdateServiceProviderDto) {
    return `This action updates a #${id} serviceProvider`;
  }

  remove(id: number) {
    return `This action removes a #${id} serviceProvider`;
  }
}
