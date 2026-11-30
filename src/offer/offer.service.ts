import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import { convertMoney } from '../exchange-rates/money';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Offer } from './entities/offer.entity';
import { OfferCode } from './entities/offer-code.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Product } from 'src/product/entities/product.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';
import { ClaimOfferDto } from './dto/claim-offer.dto';
import { ValidateOfferCodeDto } from './dto/validate-offer-code.dto';
import { DISCOUNTMETHOD } from 'src/utils/types';
import { applyAudit } from 'src/common/helpers/common.helper';
import * as crypto from 'crypto';

@Injectable()
export class OfferService {
  constructor(private readonly exchangeRates: ExchangeRatesService,
    @InjectRepository(Offer)
    private readonly offerRepository: Repository<Offer>,
    @InjectRepository(OfferCode)
    private readonly offerCodeRepository: Repository<OfferCode>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductAttributeCombination)
    private readonly combinationRepository: Repository<ProductAttributeCombination>,
  ) {}

  // ── Helper Methods ────────────────────────────────────────────────────────
  private normalizePhone(phone: string): string {
    if (!phone || typeof phone !== 'string') return '';
    return phone.replace(/\s+/g, '').replace(/[-+]/g, '').trim();
  }

  private normalizeEmail(email?: string): string | null {
    if (!email || typeof email !== 'string') return null;
    const trimmed = email.trim().toLowerCase();
    return trimmed.length > 0 ? trimmed : null;
  }

  private async generateUniqueCode(): Promise<string> {
    let attempts = 0;
    while (attempts < 10) {
      attempts++;
      const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase(); // 8 characters
      const code = `${randomPart}`;
      const found = await this.offerCodeRepository.findOne({ where: { code } });
      if (!found) {
        return code;
      }
    }
    // Fallback to timestamp + random bytes to guarantee uniqueness without looping
    return `${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  private async hasCustomerClaimedOffer(
    offerId: number,
    phone: string,
    email: string | null,
  ): Promise<boolean> {
    if (email) {
      const count = await this.offerCodeRepository.count({
        where: [
          { offer: { id: offerId }, phone },
          { offer: { id: offerId }, email },
        ],
      });
      return count > 0;
    }

    const count = await this.offerCodeRepository.count({
      where: { offer: { id: offerId }, phone },
    });
    return count > 0;
  }

  // ── Notification Stubs (Future Implementation) ────────────────────────────
  async sendOfferCodeEmail(
    email: string,
    code: string,
    offer: Offer,
  ): Promise<void> {
    // TODO: Connect with MailService / email template for offer codes in the future
    console.log(
      `[OfferService] Stub: Sending offer code ${code} to email ${email} for offer "${offer.title}"`,
    );
  }

  async sendOfferCodeSms(
    phone: string,
    code: string,
    offer: Offer,
  ): Promise<void> {
    // TODO: Connect with SMS Gateway provider (e.g. Notify.lk / Twilio) in the future
    console.log(
      `[OfferService] Stub: Sending offer code ${code} to phone ${phone} for offer "${offer.title}"`,
    );
  }

  // ── Vendor Offer Management ───────────────────────────────────────────────
  async createOffer(
    vendorId: number,
    dto: CreateOfferDto,
    auditActor?: any,
  ): Promise<Offer> {
    if (!vendorId) {
      throw new BadRequestException('Vendor ID is required to create an offer');
    }

    const vendor = await this.vendorRepository.findOne({ where: { id: vendorId } });
    if (!vendor) {
      throw new NotFoundException(`Vendor with ID ${vendorId} not found`);
    }

    if (
      dto.discount_type === DISCOUNTMETHOD.PERCENT &&
      Number(dto.discount_value) > 100
    ) {
      throw new BadRequestException('Percentage discount cannot exceed 100%');
    }

    const startDate =
      dto.start_date && dto.start_date.trim().length > 0
        ? new Date(dto.start_date)
        : null;
    const endDate =
      dto.end_date && dto.end_date.trim().length > 0
        ? new Date(dto.end_date)
        : null;

    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException('End date cannot be earlier than start date');
    }

    const offer = new Offer();
    offer.vendor = vendor;
    offer.title = dto.title;
    offer.description = dto.description || '';
    offer.discount_type = dto.discount_type;
    offer.discount_value = Number(dto.discount_value);
    offer.priority = dto.priority !== undefined ? Number(dto.priority) : 1;
    offer.slice_label =
      dto.slice_label ||
      `${dto.discount_value}${dto.discount_type === DISCOUNTMETHOD.PERCENT ? '%' : ' LKR'} OFF`;
    offer.win_weight = dto.win_weight !== undefined ? Number(dto.win_weight) : 1;
    offer.min_order_amount =
      dto.min_order_amount !== undefined ? Number(dto.min_order_amount) : 0;
    offer.start_date = startDate;
    offer.end_date = endDate;
    offer.is_active = dto.is_active ?? true;
    offer.is_deleted = false;

    if (auditActor) {
      applyAudit(offer, auditActor, true);
    }

    return this.offerRepository.save(offer);
  }

  async updateOffer(
    vendorId: number,
    offerId: number,
    dto: UpdateOfferDto,
    auditActor?: any,
  ): Promise<Offer> {
    const whereCondition: any = { id: offerId, is_deleted: false };
    if (auditActor?.role !== 'admin') {
      whereCondition.vendor = { id: vendorId };
    }

    const offer = await this.offerRepository.findOne({
      where: whereCondition,
    });

    if (!offer) {
      throw new NotFoundException(
        `Offer with ID ${offerId} not found`,
      );
    }

    if (dto.title !== undefined) offer.title = dto.title;
    if (dto.description !== undefined) offer.description = dto.description;
    if (dto.discount_type !== undefined) offer.discount_type = dto.discount_type;
    if (dto.discount_value !== undefined) {
      const discountVal = Number(dto.discount_value);
      const discountType = dto.discount_type || offer.discount_type;
      if (discountType === DISCOUNTMETHOD.PERCENT && discountVal > 100) {
        throw new BadRequestException('Percentage discount cannot exceed 100%');
      }
      offer.discount_value = discountVal;
    }
    if (dto.priority !== undefined) offer.priority = Number(dto.priority);
    if (dto.slice_label !== undefined) offer.slice_label = dto.slice_label;
    if (dto.win_weight !== undefined) offer.win_weight = Number(dto.win_weight);
    if (dto.min_order_amount !== undefined)
      offer.min_order_amount = Number(dto.min_order_amount);

    if (dto.start_date !== undefined) {
      offer.start_date =
        dto.start_date && dto.start_date.trim().length > 0
          ? new Date(dto.start_date)
          : null;
    }
    if (dto.end_date !== undefined) {
      offer.end_date =
        dto.end_date && dto.end_date.trim().length > 0
          ? new Date(dto.end_date)
          : null;
    }

    if (offer.start_date && offer.end_date && offer.start_date > offer.end_date) {
      throw new BadRequestException('End date cannot be earlier than start date');
    }

    if (dto.is_active !== undefined) offer.is_active = dto.is_active;

    if (auditActor) {
      applyAudit(offer, auditActor, false);
    }

    return this.offerRepository.save(offer);
  }

  async getAllOffers(): Promise<Offer[]> {
    return this.offerRepository.find({
      where: { is_deleted: false },
      relations: ['vendor'],
      order: { priority: 'DESC', created_datetime: 'DESC' },
    });
  }

  async getVendorOffers(vendorId: number): Promise<Offer[]> {
    return this.offerRepository.find({
      where: { vendor: { id: vendorId }, is_deleted: false },
      order: { priority: 'DESC', created_datetime: 'DESC' },
    });
  }

  async getOfferById(
    vendorId: number,
    offerId: number,
    user?: any,
  ): Promise<Offer> {
    const whereCondition: any = { id: offerId, is_deleted: false };
    if (user?.role !== 'admin') {
      whereCondition.vendor = { id: vendorId };
    }

    const offer = await this.offerRepository.findOne({
      where: whereCondition,
      relations: ['codes'],
    });
    if (!offer) {
      throw new NotFoundException(`Offer with ID ${offerId} not found`);
    }
    return offer;
  }

  async deleteOffer(
    vendorId: number,
    offerId: number,
    auditActor?: any,
  ): Promise<boolean> {
    const whereCondition: any = { id: offerId, is_deleted: false };
    if (auditActor?.role !== 'admin') {
      whereCondition.vendor = { id: vendorId };
    }

    const offer = await this.offerRepository.findOne({
      where: whereCondition,
    });

    if (!offer) {
      throw new NotFoundException(
        `Offer with ID ${offerId} not found`,
      );
    }

    offer.is_deleted = true;
    if (auditActor) {
      applyAudit(offer, auditActor, false);
    }
    await this.offerRepository.save(offer);
    return true;
  }

  // ── Customer Spin & Direct Claim ──────────────────────────────────────────
  async getVendorActiveOffers(vendorId: number) {
    const now = new Date();
    const offers = await this.offerRepository.find({
      where: {
        vendor: { id: vendorId },
        is_active: true,
        is_deleted: false,
      },
      order: { priority: 'DESC', created_datetime: 'DESC' },
    });

    const validOffers = offers.filter((o) => {
      if (o.start_date && new Date(o.start_date) > now) return false;
      if (o.end_date && new Date(o.end_date) < now) return false;
      return true;
    });

    return validOffers.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      slice_label:
        o.slice_label ||
        `${Number(o.discount_value)}${o.discount_type === DISCOUNTMETHOD.PERCENT ? '%' : ' LKR'} OFF`,
      discount_type: o.discount_type,
      discount_value: Number(o.discount_value),
      priority: Number(o.priority),
      min_order_amount: Number(o.min_order_amount),
    }));
  }

  async getVendorWheelOffers(vendorId: number) {
    return this.getVendorActiveOffers(vendorId);
  }

  async spinOffer(vendorId: number, dto: ClaimOfferDto) {
    const normalizedPhone = this.normalizePhone(dto.phone);
    const normalizedEmail = this.normalizeEmail(dto.email);
    const now = new Date();

    const offers = await this.offerRepository.find({
      where: {
        vendor: { id: vendorId },
        is_active: true,
        is_deleted: false,
      },
      relations: ['vendor'],
    });

    const activeOffers = offers.filter((o) => {
      if (o.start_date && new Date(o.start_date) > now) return false;
      if (o.end_date && new Date(o.end_date) < now) return false;
      return true;
    });

    if (activeOffers.length === 0) {
      throw new NotFoundException(
        'No active offers available for this vendor',
      );
    }

    // Filter out offers the customer has already claimed
    const availableOffers: Offer[] = [];
    for (const offer of activeOffers) {
      const alreadyClaimed = await this.hasCustomerClaimedOffer(
        offer.id,
        normalizedPhone,
        normalizedEmail,
      );
      if (!alreadyClaimed) {
        availableOffers.push(offer);
      }
    }

    if (availableOffers.length === 0) {
      throw new BadRequestException(
        'You have already claimed all available spin offers with this phone number or email',
      );
    }

    // Weighted random selection
    const totalWeight = availableOffers.reduce(
      (sum, o) => sum + (Number(o.win_weight) > 0 ? Number(o.win_weight) : 1),
      0,
    );
    let random = Math.random() * totalWeight;
    let winningOffer = availableOffers[0];

    for (const offer of availableOffers) {
      const weight = Number(offer.win_weight) > 0 ? Number(offer.win_weight) : 1;
      random -= weight;
      if (random <= 0) {
        winningOffer = offer;
        break;
      }
    }

    // Generate unique code & save claim
    const code = await this.generateUniqueCode();
    const offerCode = new OfferCode();
    offerCode.code = code;
    offerCode.offer = winningOffer;
    offerCode.vendor = winningOffer.vendor || ({ id: vendorId } as any);
    offerCode.phone = normalizedPhone;
    offerCode.email = normalizedEmail;
    offerCode.is_used = false;

    await this.offerCodeRepository.save(offerCode);

    // Call notification stubs
    if (normalizedEmail) {
      await this.sendOfferCodeEmail(normalizedEmail, code, winningOffer);
    }
    await this.sendOfferCodeSms(normalizedPhone, code, winningOffer);

    return {
      winning_offer: {
        id: winningOffer.id,
        title: winningOffer.title,
        description: winningOffer.description,
        slice_label: winningOffer.slice_label,
        discount_type: winningOffer.discount_type,
        discount_value: Number(winningOffer.discount_value),
        min_order_amount: Number(winningOffer.min_order_amount),
      },
      code: offerCode.code,
    };
  }

  async claimDirectOffer(vendorId: number, dto: ClaimOfferDto) {
    const normalizedPhone = this.normalizePhone(dto.phone);
    const normalizedEmail = this.normalizeEmail(dto.email);
    const now = new Date();

    const offers = await this.offerRepository.find({
      where: {
        vendor: { id: vendorId },
        is_active: true,
        is_deleted: false,
      },
      relations: ['vendor'],
      order: { priority: 'DESC', created_datetime: 'DESC' },
    });

    const activeOffers = offers.filter((o) => {
      if (o.start_date && new Date(o.start_date) > now) return false;
      if (o.end_date && new Date(o.end_date) < now) return false;
      return true;
    });

    if (activeOffers.length === 0) {
      throw new NotFoundException('No active offers available for this vendor');
    }

    // Find the highest priority offer the user has not claimed yet
    let selectedOffer: Offer | null = null;
    for (const offer of activeOffers) {
      const alreadyClaimed = await this.hasCustomerClaimedOffer(
        offer.id,
        normalizedPhone,
        normalizedEmail,
      );
      if (!alreadyClaimed) {
        selectedOffer = offer;
        break;
      }
    }

    if (!selectedOffer) {
      throw new BadRequestException(
        'You have already claimed all available offers with this phone number or email',
      );
    }

    // Generate unique code & save
    const code = await this.generateUniqueCode();
    const offerCode = new OfferCode();
    offerCode.code = code;
    offerCode.offer = selectedOffer;
    offerCode.vendor = selectedOffer.vendor || ({ id: vendorId } as any);
    offerCode.phone = normalizedPhone;
    offerCode.email = normalizedEmail;
    offerCode.is_used = false;

    await this.offerCodeRepository.save(offerCode);

    // Call notification stubs
    if (normalizedEmail) {
      await this.sendOfferCodeEmail(normalizedEmail, code, selectedOffer);
    }
    await this.sendOfferCodeSms(normalizedPhone, code, selectedOffer);

    return {
      offer: {
        id: selectedOffer.id,
        title: selectedOffer.title,
        description: selectedOffer.description,
        slice_label: selectedOffer.slice_label,
        discount_type: selectedOffer.discount_type,
        discount_value: Number(selectedOffer.discount_value),
        min_order_amount: Number(selectedOffer.min_order_amount),
      },
      code: offerCode.code,
    };
  }

  // ── Validation & Checkout ─────────────────────────────────────────────────
  async validateOfferCode(dto: ValidateOfferCodeDto, convertedSubtotal?: number, manager?: EntityManager) {
    const savedRates = await this.exchangeRates.snapshot();
    const code = dto.code?.trim().toUpperCase();
    if (!code) {
      throw new BadRequestException('Offer code is required');
    }

    const offerCode = await (manager?.getRepository(OfferCode) || this.offerCodeRepository).findOne({
      where: { code },
      relations: ['offer', 'offer.vendor', 'vendor'],
      ...(manager ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });

    if (!offerCode || !offerCode.offer || offerCode.offer.is_deleted) {
      throw new NotFoundException('Invalid offer code');
    }

    if (offerCode.is_used) {
      throw new BadRequestException('This offer code has already been used');
    }

    if (!offerCode.offer.is_active) {
      throw new BadRequestException('This offer is no longer active');
    }

    const now = new Date();
    if (offerCode.offer.start_date && new Date(offerCode.offer.start_date) > now) {
      throw new BadRequestException('This offer has not started yet');
    }
    if (offerCode.offer.end_date && new Date(offerCode.offer.end_date) < now) {
      throw new BadRequestException('This offer has expired');
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Items are required to validate offer code');
    }

    const issuingVendorId = offerCode.vendor?.id || offerCode.offer?.vendor?.id;
    if (!issuingVendorId) {
      throw new BadRequestException('Unable to resolve vendor for this offer code');
    }

    const productIds = dto.items.map((i) => i.product_id);
    const products = await this.productRepository.find({
      where: { id: In(productIds) },
      relations: ['shop', 'shop.vendor'],
    });

    const variationIds = dto.items
      .map((i) => i.variation_id)
      .filter((id): id is number => !!id);

    let combinations: ProductAttributeCombination[] = [];
    if (variationIds.length > 0) {
      combinations = await this.combinationRepository.find({
        where: { id: In(variationIds) },
      });
    }

    // Match items belonging to this offer's vendor
    let vendorSubtotal = 0;
    let matchingItemCount = 0;

    for (const item of dto.items) {
      const product = products.find((p) => p.id === item.product_id);
      if (product && product.shop?.vendor?.id === issuingVendorId) {
        matchingItemCount += Number(item.qty);
        let unitPrice = Number(product.unit_price) || 0;
        if (item.variation_id) {
          const comb = combinations.find((c) => c.id === item.variation_id);
          if (comb && comb.price !== undefined) {
            unitPrice = Number(comb.price) || 0;
          }
        }
        const target = product.shop.display_currency || 'LKR';
        vendorSubtotal += Number(convertMoney(unitPrice, product.price_currency || target, target, savedRates.rates)) * Number(item.qty);
      }
    }

    if (matchingItemCount === 0) {
      throw new BadRequestException(
        'This offer code is only valid for products from the issuing vendor',
      );
    }

    if (convertedSubtotal !== undefined) vendorSubtotal = convertedSubtotal;
    const minOrderAmount = Number(offerCode.offer.min_order_amount) || 0;
    if (minOrderAmount > 0 && vendorSubtotal < minOrderAmount) {
      throw new BadRequestException(
        `Minimum order amount of Rs. ${minOrderAmount} required to apply this offer code`,
      );
    }

    // Calculate discount
    const discountVal = Number(offerCode.offer.discount_value) || 0;
    let discountAmount = 0;
    if (offerCode.offer.discount_type === DISCOUNTMETHOD.PERCENT) {
      discountAmount = (vendorSubtotal * discountVal) / 100;
    } else if (offerCode.offer.discount_type === DISCOUNTMETHOD.FLAT) {
      discountAmount = Math.min(discountVal, vendorSubtotal);
    }

    return {
      valid: true,
      code: offerCode.code,
      offer_id: offerCode.offer.id,
      offer_title: offerCode.offer.title,
      discount_type: offerCode.offer.discount_type,
      discount_value: discountVal,
      discount_amount: Number(discountAmount.toFixed(2)),
      vendor_id: issuingVendorId,
      vendor_subtotal: Number(vendorSubtotal.toFixed(2)),
    };
  }

  async markCodeAsUsed(code: string, orderId: number, manager?: EntityManager): Promise<void> {
    const offerCodeRepo = manager?.getRepository(OfferCode) || this.offerCodeRepository;
    const cleanCode = code?.trim().toUpperCase();
    if (!cleanCode) return;

    const offerCode = await offerCodeRepo.findOne({
      where: { code: cleanCode },
    });

    if (offerCode) {
      offerCode.is_used = true;
      offerCode.used_at = new Date();
      offerCode.order = { id: orderId } as any;
      await offerCodeRepo.save(offerCode);
    }
  }
}
