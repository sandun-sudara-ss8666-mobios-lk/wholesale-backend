import { planLimit } from './subscription-access';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import * as dayjs from 'dayjs';
import { paginate } from 'src/common/helpers/common.helper';
import { validateParams } from 'src/common/helpers/validator.helper';
import { BundlePackageVendor } from '../bundle-package-vendor/entities/bundle-package-vendor.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { CreateSubscriptionPlanDto } from './dto/create-subscription-plan.dto';
import {
  AssignPlanFeatureDto,
  PlanFeatureValueDto,
  UpdatePlanFeatureDto,
} from './dto/plan-feature.dto';
import { SubscriptionPlanDto } from './dto/subscription-plan.dto';
import {
  CreateSubscriptionFeatureDto,
  UpdateSubscriptionFeatureDto,
} from './dto/subscription-feature.dto';
import {
  FeatureValueType,
  SubscriptionFeature,
} from './entities/subscription-feature.entity';
import { SubscriptionPlanFeature } from './entities/subscription-plan-feature.entity';
import { SubscriptionPlan } from './entities/subscription-plan.entity';
import { SubscriptionSyncService } from '../subscription-sync/subscription-sync.service';
import { SubscriptionSyncEventType } from '../subscription-sync/entities/subscription-sync-event.entity';

type LegacyFeatureDefinition = {
  key: string;
  column: keyof SubscriptionPlan;
  type: FeatureValueType;
};

const LEGACY_FEATURES: LegacyFeatureDefinition[] = [
  {
    key: 'quotation_enabled',
    column: 'is_quotation_enabled',
    type: FeatureValueType.BOOLEAN,
  },
  {
    key: 'store_enabled',
    column: 'is_store_enabled',
    type: FeatureValueType.BOOLEAN,
  },
  {
    key: 'verified_badge_enabled',
    column: 'is_verified_badge_enabled',
    type: FeatureValueType.BOOLEAN,
  },
];

@Injectable()
export class SubscriptionPlanService {
  constructor(
    @InjectRepository(SubscriptionPlan)
    private readonly subscriptionPlanRepository: Repository<SubscriptionPlan>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(BundlePackageVendor)
    private readonly bundlePackageVendorRepository: Repository<BundlePackageVendor>,
    @InjectRepository(SubscriptionFeature)
    private readonly featureRepository: Repository<SubscriptionFeature>,
    @InjectRepository(SubscriptionPlanFeature)
    private readonly planFeatureRepository: Repository<SubscriptionPlanFeature>,
    private readonly dataSource: DataSource,
    private readonly subscriptionSyncService: SubscriptionSyncService,
  ) {}

  async onModuleInit(): Promise<void> {
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    const lock = 'wholesale_subscription_defaults';
    try {
      const [result] = await runner.query('SELECT GET_LOCK(?, 30) AS acquired', [lock]);
      if (Number(result.acquired) !== 1) throw new Error('Could not lock subscription setup');
      await runner.manager.transaction(async manager => {
        const definitions = [
          ['product_limit', 'Product Count', FeatureValueType.INTEGER],
          ['banner_limit', 'Banner Count', FeatureValueType.INTEGER],
          ['sms_credits', 'SMS notifications', FeatureValueType.INTEGER],
          ['quotation_enabled', 'Quotations', FeatureValueType.BOOLEAN],
          ['store_enabled', 'Storefront', FeatureValueType.BOOLEAN],
          ['verified_badge_enabled', 'Verified Badge', FeatureValueType.BOOLEAN],
        ] as const;
        for (const [feature_key, name, value_type] of definitions) {
          if (!await manager.existsBy(SubscriptionFeature, { feature_key })) {
            await manager.save(manager.create(SubscriptionFeature, { feature_key, name, value_type }));
          }
        }
        if (await manager.existsBy(SubscriptionPlan, { is_default: 'Y' })) return;
        const plan = await manager.save(manager.create(SubscriptionPlan, {
          subscription_name: 'Default', is_default: 'Y', price: 0, setup_price: 0,
          subscription_days: 0, grace_period_days: 0, payment_reminder_days: 0,
          is_quotation_enabled: true, is_store_enabled: true, is_verified_badge_enabled: true,
          is_active: true,
        }));
        await this.syncLegacyFeatures(plan, manager);
        await this.applyFeatureValues(plan, [
          { feature_key: 'product_limit', value: 10, display_text: 'Up to 10 products' },
          { feature_key: 'banner_limit', value: 5, display_text: 'Up to 5 active banners' },
        ], manager, true);
        await this.subscriptionSyncService.enqueuePlanEvent(plan.id, SubscriptionSyncEventType.CREATED, manager);
      });
    } finally {
      try { await runner.query('SELECT RELEASE_LOCK(?)', [lock]); }
      finally { await runner.release(); }
    }
  }

  async createSubscriptionPlan(dto: CreateSubscriptionPlanDto): Promise<any> {
    const existingPlan = await this.subscriptionPlanRepository.findOne({
      where: { subscription_name: dto.subscription_name },
    });
    if (existingPlan) {
      throw new BadRequestException(
        `Subscription plan with name '${dto.subscription_name}' already exists`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const plan = manager.create(SubscriptionPlan, {
        subscription_name: dto.subscription_name,
        is_quotation_enabled: dto.is_quotation_enabled,
        is_store_enabled: dto.is_store_enabled,
        is_verified_badge_enabled: dto.is_verified_badge_enabled,
        sms_notifications_enabled: dto.sms_notifications_enabled ?? false,
        sms_included_credits: dto.sms_included_credits ?? 0,
        sms_price_cents: dto.sms_price_cents ?? null,
        sms_warning_threshold: dto.sms_warning_threshold ?? 20,
        sms_bundle_topups_enabled: dto.sms_bundle_topups_enabled ?? false,
        is_default: 'N',
        price: dto.price,
        setup_price: dto.setup_price ?? 0,
        subscription_days: dto.subscription_days,
        grace_period_days: dto.grace_period_days,
        payment_reminder_days: dto.payment_reminder_days,
        is_active: true,
      });
      const saved = await manager.save(plan);
      await this.syncLegacyFeatures(saved, manager);
      await this.applyFeatureValues(saved, dto.features ?? [], manager, true);
      await this.subscriptionSyncService.enqueuePlanEvent(
        saved.id,
        SubscriptionSyncEventType.CREATED,
        manager,
      );
      return this.getPlanResponse(saved.id, manager);
    });
  }

  async updateSubscriptionPlan(dto: CreateSubscriptionPlanDto): Promise<any> {
    const plan = await this.subscriptionPlanRepository.findOne({
      where: { id: dto.id },
    });
    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID ${dto.id} not found`,
      );
    }

    const duplicateName = await this.subscriptionPlanRepository.findOne({
      where: { subscription_name: dto.subscription_name },
    });
    if (duplicateName && duplicateName.id !== dto.id) {
      throw new ConflictException(
        `Subscription plan with name '${dto.subscription_name}' already exists`,
      );
    }
    if (dto.is_active === false && plan.is_default === 'Y') {
      throw new BadRequestException(
        'The default subscription plan cannot be inactivated',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      Object.assign(plan, {
        subscription_name: dto.subscription_name,
        is_quotation_enabled: dto.is_quotation_enabled,
        is_store_enabled: dto.is_store_enabled,
        is_verified_badge_enabled: dto.is_verified_badge_enabled,
        sms_notifications_enabled: dto.sms_notifications_enabled ?? false,
        sms_included_credits: dto.sms_included_credits ?? 0,
        sms_price_cents: dto.sms_price_cents ?? plan.sms_price_cents,
        sms_warning_threshold: dto.sms_warning_threshold ?? 20,
        sms_bundle_topups_enabled: dto.sms_bundle_topups_enabled ?? false,
        price: dto.price,
        setup_price: dto.setup_price ?? plan.setup_price,
        subscription_days: dto.subscription_days,
        grace_period_days: dto.grace_period_days,
        payment_reminder_days: dto.payment_reminder_days,
        is_active: dto.is_active ?? plan.is_active,
      });
      const saved = await manager.save(plan);
      await this.syncLegacyFeatures(saved, manager);
      if (dto.features) {
        const selected = dto.features;
        const assignments = await manager.find(SubscriptionPlanFeature, {
          where: { plan_id: saved.id }, relations: ['feature'],
        });
        for (const assignment of assignments) {
          if (['product_limit', 'banner_limit', 'sms_credits'].includes(assignment.feature.feature_key) &&
              !selected.some(item => item.feature_id === assignment.feature_id || item.feature_key === assignment.feature.feature_key)) {
            await manager.remove(assignment);
          }
        }
      }
      await this.applyFeatureValues(saved, dto.features ?? [], manager, true);
      await this.subscriptionSyncService.enqueuePlanEvent(
        saved.id,
        saved.is_active
          ? SubscriptionSyncEventType.UPDATED
          : SubscriptionSyncEventType.INACTIVATED,
        manager,
      );
      return this.getPlanResponse(saved.id, manager);
    });
  }

  async listSubscriptionPlan(dto: SubscriptionPlanDto): Promise<any> {
    const { page, limit, vendor_id, is_active } = dto;
    validateParams(dto, ['limit', 'page']);

    const query = this.subscriptionPlanRepository
      .createQueryBuilder('subscription_plan')
      .leftJoinAndSelect('subscription_plan.plan_features', 'plan_feature')
      .leftJoinAndSelect('plan_feature.feature', 'feature');

    if (vendor_id) {
      query
        .innerJoin('subscription_plan.vendor', 'vendor')
        .andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (is_active !== undefined) {
      query.andWhere('subscription_plan.is_active = :isActive', {
        isActive: is_active,
      });
    }

    query.orderBy('subscription_plan.created_datetime', 'DESC');

    const result = await paginate(query, page, limit);
    return {
      ...result,
      data: result.data.map((plan) => this.serializePlan(plan)),
    };
  }

  async listSubscriptionPlansForSync(
    page = 1,
    limit = 100,
    updatedAfter?: string,
  ): Promise<any> {
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 500
    ) {
      throw new BadRequestException(
        'page must be at least 1 and limit must be between 1 and 500',
      );
    }
    const query = this.subscriptionPlanRepository
      .createQueryBuilder('subscription_plan')
      .leftJoinAndSelect('subscription_plan.plan_features', 'plan_feature')
      .leftJoinAndSelect('plan_feature.feature', 'feature')
      .orderBy('subscription_plan.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (updatedAfter) {
      const parsedDate = new Date(updatedAfter);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new BadRequestException('updated_after must be a valid ISO date');
      }
      query.andWhere('subscription_plan.modified_datetime > :updatedAfter', {
        updatedAfter: parsedDate,
      });
    }

    const [plans, total] = await query.getManyAndCount();
    return {
      data: plans.map((plan) => this.serializePlanForSync(plan)),
      total,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getSubscriptionPlanForSync(id: number): Promise<any> {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException('id must be a positive integer');
    }
    const plan = await this.subscriptionPlanRepository.findOne({
      where: { id },
      relations: ['plan_features', 'plan_features.feature'],
    });
    if (!plan) {
      throw new NotFoundException(`Subscription plan with ID ${id} not found`);
    }
    return this.serializePlanForSync(plan);
  }

  async inactivateSubscriptionPlan(id: number): Promise<any> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SubscriptionPlan);
      const plan = await repository.findOne({ where: { id } });
      if (!plan) {
        throw new NotFoundException(
          `Subscription plan with ID ${id} not found`,
        );
      }
      if (!plan.is_active) return this.getPlanResponse(plan.id, manager);
      if (plan.is_default === 'Y') {
        throw new BadRequestException(
          'The default subscription plan cannot be inactivated',
        );
      }
      plan.is_active = false;
      const saved = await repository.save(plan);
      await this.subscriptionSyncService.enqueuePlanEvent(
        saved.id,
        SubscriptionSyncEventType.INACTIVATED,
        manager,
      );
      return this.getPlanResponse(saved.id, manager);
    });
  }

  async createFeature(
    dto: CreateSubscriptionFeatureDto,
  ): Promise<SubscriptionFeature> {
    const existing = await this.featureRepository.findOne({
      where: { feature_key: dto.feature_key },
    });
    if (existing) {
      throw new ConflictException(
        `Feature '${dto.feature_key}' already exists`,
      );
    }
    const feature = this.featureRepository.create(dto);
    return this.featureRepository.save(feature);
  }

  async updateFeature(
    dto: UpdateSubscriptionFeatureDto,
  ): Promise<SubscriptionFeature> {
    const feature = await this.featureRepository.findOne({
      where: { id: dto.id },
    });
    if (!feature)
      throw new NotFoundException(`Feature with ID ${dto.id} not found`);

    const predefined = ['product_limit', 'banner_limit', ...LEGACY_FEATURES.map(item => item.key)];
    if (predefined.includes(feature.feature_key) &&
        ((dto.feature_key && dto.feature_key !== feature.feature_key) ||
         (dto.value_type && dto.value_type !== feature.value_type))) {
      throw new ConflictException('Predefined feature keys and types are fixed.');
    }
    if (dto.value_type && dto.value_type !== feature.value_type) {
      const assigned = await this.planFeatureRepository.exist({
        where: { feature_id: feature.id },
      });
      if (assigned) {
        throw new ConflictException(
          'Cannot change the type of a feature that is assigned to plans',
        );
      }
    }

    Object.assign(feature, dto);
    return this.dataSource.transaction(async (manager) => {
      const savedFeature = await manager.save(feature);
      const assignments = await manager
        .getRepository(SubscriptionPlanFeature)
        .createQueryBuilder('assignment')
        .select('assignment.plan_id', 'plan_id')
        .where('assignment.feature_id = :featureId', {
          featureId: savedFeature.id,
        })
        .distinct(true)
        .getRawMany<{ plan_id: number }>();

      for (const assignment of assignments) {
        await this.touchAndEnqueuePlan(Number(assignment.plan_id), manager);
      }

      return savedFeature;
    });
  }

  async listFeatures(): Promise<SubscriptionFeature[]> {
    return this.featureRepository.find({
      order: { id: 'ASC' },
    });
  }

  async assignFeature(dto: AssignPlanFeatureDto): Promise<any> {
    const plan = await this.requirePlan(dto.plan_id);
    const feature = await this.resolveFeature(dto);
    const existing = await this.planFeatureRepository.findOne({
      where: { plan_id: plan.id, feature_id: feature.id },
    });
    if (existing) {
      throw new ConflictException(
        `Feature '${feature.feature_key}' is already assigned to this plan`,
      );
    }
    await this.dataSource.transaction(async (manager) => {
      await this.saveTypedValue(
        plan,
        feature,
        dto.value,
        dto.display_text,
        manager,
      );
      await this.syncLegacyColumn(plan, feature, dto.value, manager);
      await this.touchAndEnqueuePlan(plan.id, manager);
    });
    return this.getPlanResponse(plan.id);
  }

  async updatePlanFeature(dto: UpdatePlanFeatureDto): Promise<any> {
    const plan = await this.requirePlan(dto.plan_id);
    const feature = await this.featureRepository.findOne({
      where: { id: dto.feature_id },
    });
    if (!feature)
      throw new NotFoundException(
        `Feature with ID ${dto.feature_id} not found`,
      );
    const assignment = await this.planFeatureRepository.findOne({
      where: { plan_id: plan.id, feature_id: feature.id },
    });
    if (!assignment)
      throw new NotFoundException('Feature is not assigned to this plan');

    await this.dataSource.transaction(async (manager) => {
      await this.saveTypedValue(
        plan,
        feature,
        dto.value,
        dto.display_text,
        manager,
        assignment,
      );
      await this.syncLegacyColumn(plan, feature, dto.value, manager);
      await this.touchAndEnqueuePlan(plan.id, manager);
    });
    return this.getPlanResponse(plan.id);
  }

  async getPlanFeatures(planId: number): Promise<any[]> {
    const plan = await this.subscriptionPlanRepository.findOne({
      where: { id: planId },
      relations: ['plan_features', 'plan_features.feature'],
    });
    if (!plan)
      throw new NotFoundException(
        `Subscription plan with ID ${planId} not found`,
      );
    return this.serializeFeatures(plan.plan_features);
  }

  async getFeatureValue(planId: number, featureKey: string): Promise<unknown> {
    const assignment = await this.planFeatureRepository.findOne({
      where: { plan_id: planId, feature: { feature_key: featureKey } },
      relations: ['feature'],
    });
    if (!assignment)
      throw new NotFoundException(
        `Feature '${featureKey}' is not assigned to plan ${planId}`,
      );
    return this.typedValue(assignment);
  }

  async checkBooleanFeature(
    planId: number,
    featureKey: string,
  ): Promise<boolean> {
    let value: unknown;
    try {
      value = await this.getFeatureValue(planId, featureKey);
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error;
      const legacy = LEGACY_FEATURES.find(
        (item) =>
          item.key === featureKey && item.type === FeatureValueType.BOOLEAN,
      );
      if (!legacy) throw error;
      const plan = await this.requirePlan(planId);
      value = Boolean(plan[legacy.column]);
    }
    if (typeof value !== 'boolean')
      throw new BadRequestException(`Feature '${featureKey}' is not boolean`);
    return value;
  }

  async getNumericLimit(planId: number, featureKey: string): Promise<number> {
    if (featureKey === 'product_limit' || featureKey === 'banner_limit') {
      return planLimit(this.dataSource.manager, planId, featureKey);
    }
    const value = await this.getFeatureValue(planId, featureKey);
    if (typeof value !== 'number')
      throw new BadRequestException(`Feature '${featureKey}' is not numeric`);
    return value;
  }

  async getEnumLevel(planId: number, featureKey: string): Promise<string> {
    const assignment = await this.planFeatureRepository.findOne({
      where: { plan_id: planId, feature: { feature_key: featureKey } },
      relations: ['feature'],
    });
    if (!assignment)
      throw new NotFoundException(
        `Feature '${featureKey}' is not assigned to plan ${planId}`,
      );
    if (assignment.feature.value_type !== FeatureValueType.ENUM) {
      throw new BadRequestException(
        `Feature '${featureKey}' is not enum-based`,
      );
    }
    return assignment.value_string;
  }

  async getProductCount(
    subscriptionId: number,
    vendorId: number,
  ): Promise<number> {
    const subscription = await this.requirePlan(subscriptionId);
    const bundles = await this.bundlePackageVendorRepository.find({
      where: { vendor: { id: vendorId } },
      relations: ['bundlePackage'],
    });
    return bundles.reduce(
      (count, item) =>
        count + (!item.isExpired ? item.bundlePackage.product_count : 0),
      await planLimit(this.dataSource.manager, subscription.id, 'product_limit'),
    );
  }

  async getBannerCount(
    subscriptionId: number,
    vendorId: number,
  ): Promise<number> {
    void vendorId;
    const subscription = await this.requirePlan(subscriptionId);
    return planLimit(this.dataSource.manager, subscription.id, 'banner_limit');
  }

  async getQuotationEnabled(
    subscriptionId: number,
    vendorId: number,
  ): Promise<boolean> {
    void vendorId;
    const subscription = await this.requirePlan(subscriptionId);
    return subscription.is_quotation_enabled;
  }

  async updateAddressToDefault(id: number): Promise<string> {
    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SubscriptionPlan);
      const plans = await repository.find();
      const selectedPlan = plans.find((plan) => plan.id === id);
      if (!selectedPlan) {
        throw new NotFoundException(
          `Subscription plan with ID ${id} not found`,
        );
      }
      if (!selectedPlan.is_active) {
        throw new BadRequestException(
          'An inactive subscription plan cannot be the default',
        );
      }
      const updates = plans.filter(
        (plan) => plan.id === id || plan.is_default === 'Y',
      );
      updates.forEach((plan) => (plan.is_default = plan.id === id ? 'Y' : 'N'));
      const savedPlans = await repository.save(updates);
      for (const plan of savedPlans) {
        await this.subscriptionSyncService.enqueuePlanEvent(
          plan.id,
          SubscriptionSyncEventType.UPDATED,
          manager,
        );
      }
    });
    return 'done';
  }

  async expireSubscriptionsByCron(): Promise<string> {
    const vendors = await this.vendorRepository.find({
      where: { is_subscription_expired: 'N' },
      relations: ['subscriptionPlan'],
    });
    const updates: Vendor[] = [];
    for (const vendor of vendors) {
      const plan = vendor.subscriptionPlan;
      if (!plan || plan.is_default === 'Y' || !vendor.billing_date) continue;
      const expirationDate = dayjs(vendor.billing_date).add(
        (plan.subscription_days || 0) + (plan.grace_period_days || 0),
        'day',
      );
      if (dayjs().isAfter(expirationDate)) {
        vendor.is_subscription_expired = 'Y';
        updates.push(vendor);
      }
    }
    if (updates.length) await this.vendorRepository.save(updates);
    return 'Subscription expiration check complete';
  }

  private async applyFeatureValues(
    plan: SubscriptionPlan,
    values: PlanFeatureValueDto[],
    manager: EntityManager,
    upsert: boolean,
  ): Promise<void> {
    const seen = new Set<string>();
    for (const item of values) {
      const identity = item.feature_id
        ? `id:${item.feature_id}`
        : `key:${item.feature_key}`;
      if (!item.feature_id && !item.feature_key) {
        throw new BadRequestException(
          'Each feature value needs feature_id or feature_key',
        );
      }
      if (seen.has(identity))
        throw new BadRequestException(
          `Duplicate feature assignment '${identity}'`,
        );
      seen.add(identity);
      const feature = await this.resolveFeature(item, manager);
      const repository = manager.getRepository(SubscriptionPlanFeature);
      const existing = upsert
        ? await repository.findOne({
            where: { plan_id: plan.id, feature_id: feature.id },
          })
        : null;
      await this.saveTypedValue(
        plan,
        feature,
        item.value,
        item.display_text,
        manager,
        existing,
      );
      await this.syncLegacyColumn(plan, feature, item.value, manager);
    }
  }

  private async syncLegacyFeatures(
    plan: SubscriptionPlan,
    manager: EntityManager,
  ): Promise<void> {
    const featureRepository = manager.getRepository(SubscriptionFeature);
    const assignmentRepository = manager.getRepository(SubscriptionPlanFeature);
    for (const definition of LEGACY_FEATURES) {
      const feature = await featureRepository.findOne({
        where: { feature_key: definition.key },
      });
      if (!feature) continue;
      const current = await assignmentRepository.findOne({
        where: { plan_id: plan.id, feature_id: feature.id },
      });
      await this.saveTypedValue(
        plan,
        feature,
        plan[definition.column] as unknown,
        undefined,
        manager,
        current,
      );
    }
  }

  private async saveTypedValue(
    plan: SubscriptionPlan,
    feature: SubscriptionFeature,
    value: unknown,
    displayText: string | undefined,
    manager: EntityManager,
    existing?: SubscriptionPlanFeature | null,
  ): Promise<SubscriptionPlanFeature> {
    if (feature.feature_key === 'sms_credits' &&
        (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > 2147483647)) {
      throw this.invalidValue(feature, 'a whole number from 0 to 2,147,483,647');
    }
    if (['product_limit', 'banner_limit', 'sms_credits'].includes(feature.feature_key) &&
        (typeof value !== 'number' || !Number.isInteger(value) || value < 0)) {
      throw this.invalidValue(feature, 'a non-negative integer');
    }
    const typedColumns = this.validateAndMapValue(feature, value);
    const repository = manager.getRepository(SubscriptionPlanFeature);
    const assignment =
      existing ??
      repository.create({ plan_id: plan.id, feature_id: feature.id });
    Object.assign(assignment, {
      value_boolean: null,
      value_integer: null,
      value_decimal: null,
      value_string: null,
      ...typedColumns,
    });
    if (displayText !== undefined) {
      assignment.display_text = displayText.trim() || null;
    }
    return repository.save(assignment);
  }

  private validateAndMapValue(
    feature: SubscriptionFeature,
    value: unknown,
  ): Partial<SubscriptionPlanFeature> {
    switch (feature.value_type) {
      case FeatureValueType.BOOLEAN:
        if (typeof value !== 'boolean')
          throw this.invalidValue(feature, 'a boolean');
        return { value_boolean: value };
      case FeatureValueType.INTEGER:
        if (typeof value !== 'number' || !Number.isInteger(value)) {
          throw this.invalidValue(feature, 'an integer');
        }
        return { value_integer: value };
      case FeatureValueType.DECIMAL:
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          throw this.invalidValue(feature, 'a finite number');
        }
        return { value_decimal: value.toString() };
      case FeatureValueType.STRING:
        if (typeof value !== 'string')
          throw this.invalidValue(feature, 'a string');
        return { value_string: value };
      case FeatureValueType.ENUM:
        if (typeof value !== 'string')
          throw this.invalidValue(feature, 'a string');
        return { value_string: value };
      default:
        throw new BadRequestException(
          `Unsupported feature type '${feature.value_type}'`,
        );
    }
  }

  private invalidValue(
    feature: SubscriptionFeature,
    expected: string,
  ): BadRequestException {
    return new BadRequestException(
      `Feature '${feature.feature_key}' requires ${expected}`,
    );
  }

  private async resolveFeature(
    value: Pick<PlanFeatureValueDto, 'feature_id' | 'feature_key'>,
    manager?: EntityManager,
  ): Promise<SubscriptionFeature> {
    const repository =
      manager?.getRepository(SubscriptionFeature) ?? this.featureRepository;
    const feature = value.feature_id
      ? await repository.findOne({ where: { id: value.feature_id } })
      : await repository.findOne({ where: { feature_key: value.feature_key } });
    if (!feature) throw new NotFoundException('Subscription feature not found');
    return feature;
  }

  private async requirePlan(id: number): Promise<SubscriptionPlan> {
    const plan = await this.subscriptionPlanRepository.findOne({
      where: { id },
    });
    if (!plan)
      throw new NotFoundException(`Subscription plan with ID ${id} not found`);
    return plan;
  }

  private async syncLegacyColumn(
    plan: SubscriptionPlan,
    feature: SubscriptionFeature,
    value: unknown,
    manager: EntityManager,
  ): Promise<void> {
    const definition = LEGACY_FEATURES.find(
      (item) => item.key === feature.feature_key,
    );
    if (!definition) return;
    if (definition.type !== feature.value_type) {
      throw new ConflictException(
        `Legacy feature '${feature.feature_key}' must remain type '${definition.type}'`,
      );
    }
    (plan as any)[definition.column] = value;
    await manager.save(plan);
  }

  private async getPlanResponse(
    id: number,
    manager?: EntityManager,
  ): Promise<any> {
    const repository =
      manager?.getRepository(SubscriptionPlan) ??
      this.subscriptionPlanRepository;
    const plan = await repository.findOne({
      where: { id },
      relations: ['plan_features', 'plan_features.feature'],
    });
    return this.serializePlan(plan);
  }

  private async touchAndEnqueuePlan(
    planId: number,
    manager: EntityManager,
  ): Promise<void> {
    await manager
      .getRepository(SubscriptionPlan)
      .increment({ id: planId }, 'version', 1);
    await this.subscriptionSyncService.enqueuePlanEvent(
      planId,
      SubscriptionSyncEventType.UPDATED,
      manager,
    );
  }

  private serializePlan(plan: SubscriptionPlan): any {
    const { plan_features, ...legacyPlan } = plan;
    return {
      ...legacyPlan,
      monthly_price: plan.price,
      setup_price: Number(plan.setup_price ?? 0),
      features: this.serializeFeatures(plan_features ?? []),
    };
  }

  private serializePlanForSync(plan: SubscriptionPlan): any {
    return {
      id: plan.id,
      subscription_name: plan.subscription_name,
      monthly_price: Number(plan.price),
      setup_price: Number(plan.setup_price ?? 0),
      subscription_days: plan.subscription_days,
      is_default: plan.is_default,
      is_active: plan.is_active,
      version: plan.version,
      features: this.serializeFeatures(plan.plan_features ?? []),
    };
  }

  private serializeFeatures(assignments: SubscriptionPlanFeature[]): any[] {
    return assignments.map((assignment) => ({
      id: assignment.feature.id,
      key: assignment.feature.feature_key,
      name: assignment.feature.name,
      type: assignment.feature.value_type,
      value: this.typedValue(assignment),
      display_text: assignment.display_text,
    }));
  }

  private typedValue(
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

}
