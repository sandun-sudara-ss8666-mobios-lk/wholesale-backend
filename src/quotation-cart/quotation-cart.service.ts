import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { QuotationCart } from './entities/quotation-cart.entity';
import { QuotationItem } from './entities/quotation-item.entity';
import { QuotationDto } from './dto/quotation.dto';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { USER_TYPE } from 'src/utils/types';
import { User } from 'src/user/entities/user.entity';

@Injectable()
export class QuotationCartService {
  constructor(
    @InjectRepository(QuotationCart)
    private quotationCartRepository: Repository<QuotationCart>,
    @InjectRepository(QuotationItem)
    private quotationItemRepository: Repository<QuotationItem>,
    @InjectRepository(ProductAttributeCombination)
    private productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async add(quotationDto: QuotationDto) {
    const effectiveUserId = Number(quotationDto.user_id || quotationDto.guest_id);
    if (!effectiveUserId || isNaN(effectiveUserId)) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    const user = await this.userRepository.findOne({
      where: { id: effectiveUserId },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.user_type === USER_TYPE.NON_CORPORATE) {
      throw new BadRequestException('Quotations are not allowed for NON-COPARATE users');
    }

    const quotation = await this.findOrCreateCart(effectiveUserId);
    const quotationItem = await this.findOrUpdateCartProduct(
      quotation.id,
      quotationDto,
    );

    return quotationItem;
  }

  private async findOrCreateCart(
    userId: number,
  ): Promise<QuotationCart> {
    let quotation = await this.quotationCartRepository.findOne({
      where: {
        user: { id: userId },
      },
      relations: ['user'],
    });

    // Create new cart if not found
    if (!quotation) {
      quotation = await this.quotationCartRepository.save({
        user: { id: userId },
        status: 'PENDING',
      });
    }

    return quotation;
  }

  private async findOrUpdateCartProduct(
      quotationId: string,
      quotationDto: QuotationDto,
  ) {
    // Try to find an existing quotation product
    console.log('find or update')
    let quotationProduct;
    let productCombinationAttribute;

    quotationProduct = await this.quotationItemRepository.findOne({
      where: {
        quotation: {id: quotationId},
        product: {id: quotationDto.product_id},
        productAttributeCombination: quotationDto.variation_id ? {id: quotationDto.variation_id} : null,
      },
      relations: quotationDto.variation_id ? ['product', 'quotation', 'productAttributeCombination'] : ['product', 'quotation'],
    });

    console.log('find or update s', quotationProduct)
    if (quotationDto.variation_id) {
      productCombinationAttribute =
          await this.productAttributeCombinationRepository.findOneBy({
            id: quotationDto.variation_id,
          });

      console.log('find or update done', productCombinationAttribute)
    }


    if (quotationProduct) {
      // Update existing quotation product
      console.log('find or exist s', quotationProduct)
      if (productCombinationAttribute) {
        await this.quotationItemRepository.update(
            {
              quotation: {id: quotationId},
              product: {id: quotationDto.product_id},
            },
            {
              quantity: quotationDto.qty + quotationProduct.quantity,
              productAttributeCombination: productCombinationAttribute,
            },
        );
      } else {
        await this.quotationItemRepository.update(
            {
              quotation: {id: quotationId},
              product: {id: quotationDto.product_id},
            },
            {
              quantity: quotationDto.qty + quotationProduct.quantity,
            },
        );
      }

    } else {
      console.log('fininal', quotationDto)
      console.log('fininal', quotationId)
      // Create new quotation product
      quotationProduct = await this.quotationItemRepository.save({
        quotation: {id: quotationId},
        product: {id: quotationDto.product_id},
        quantity: quotationDto.qty,
        price: 0,
        productAttributeCombination: quotationDto.variation_id ? {id: quotationDto.variation_id} : null,
      });
    }

    console.log('fininal', quotationProduct)

    if (quotationDto.variation_id) {
      quotationProduct = await this.quotationItemRepository.findOne({
        where: {
          quotation: {id: quotationId},
          product: {id: quotationDto.product_id},
          productAttributeCombination: {id: quotationDto.variation_id},
        },
        relations: ['product', 'productAttributeCombination'],
      });

    } else {
      quotationProduct = await this.quotationItemRepository.findOne({
        where: {
          quotation: {id: quotationId},
          product: {id: quotationDto.product_id}
        },
        relations: ['product'],
      });

    }
    return quotationProduct;
  }

  async findPendingQuotations(userId?: number, guestId?: string) {
    const whereConditions: any = { status: 'PENDING' };

    const effectiveUserId = Number(userId || guestId);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      whereConditions.user = { id: effectiveUserId };
    }

    const quotations = await this.quotationCartRepository.find({
      where: whereConditions,
      relations: [
        'items',
        'items.product',
        'items.product.shop',        // Add shop relation
        'items.product.shop.vendor', // Add vendor relation
        'items.productAttributeCombination',
      ],
      order: {
        items: {
            created_datetime: 'DESC',
        },
      },
    });

    const quotationsWithVendorGroups = quotations.map(quotation => {
      const vendorGroups: Record<number, { vendor: any; items: any[] }> = {};
    
      quotation.items.forEach(item => {
        const vendor = item.product?.shop?.vendor;
        const shop = item.product?.shop;
        const productAttributeCombination = item.productAttributeCombination;
    
        if (!vendor) return; // Skip items without vendor
    
        const vendorId = vendor.id;
        shop.vendor = null; // Remove vendor reference from shop
    
        if (!vendorGroups[vendorId]) {
          vendorGroups[vendorId] = {
            vendor: {
              id: vendor.id,
              f_name: vendor.f_name,
              l_name: vendor.l_name,
              shop: shop,
            },
            items: [],
          };
        }
    
        vendorGroups[vendorId].items.push({
          ...item,
          product: {
            ...item.product,
            shop: undefined, // Remove shop if not needed in final output
            productAttributeCombination: productAttributeCombination,
          },
        });
      });
    
      // Sort items inside each vendor group by created_datetime (DESC)
      Object.values(vendorGroups).forEach(group => {
        group.items.sort((a, b) =>
          new Date(b.created_datetime).getTime() - new Date(a.created_datetime).getTime()
        );
      });
    
      // Sort vendorGroups by the latest created_datetime in their items
      const sortedVendorGroups = Object.values(vendorGroups).sort((a, b) => {
        const latestA = new Date(a.items[0].created_datetime).getTime();
        const latestB = new Date(b.items[0].created_datetime).getTime();
        return latestB - latestA; // Sort in descending order
      });
    
      return {
        ...quotation,
        vendorGroups: sortedVendorGroups,
      };
    });

    return quotationsWithVendorGroups;
  }

  async updateQuotationItemQuantity(
    userId: number | null,
    guestId: string | null,
    productId: string,
    variation_id: number,
    qty: number,
  ): Promise<QuotationItem> {
    if (!userId && !guestId) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    if (qty < 1) {
      throw new BadRequestException('Quantity must be at least 1');
    }

    const quotation = await this.findPendingQuotation(userId, guestId);

    if (!quotation) {
      throw new BadRequestException('Pending quotation not found');
    }

    let quotationItem = await this.quotationItemRepository.findOne({
      where: {
        quotation: { id: quotation.id },
        product: { id: productId },
        productAttributeCombination: { id: variation_id },
      },
      relations: ['product', 'quotation', 'productAttributeCombination'],
    });

    if (!quotationItem) {
      throw new BadRequestException('Product not found in quotation');
    }

    await this.quotationItemRepository.update(
      { id: quotationItem.id },
      { quantity: qty },
    );

    quotationItem = await this.quotationItemRepository.findOne({
      where: { id: quotationItem.id },
      relations: ['product', 'productAttributeCombination'],
    });

    return quotationItem;
  }

  async removeItemFromQuotation(
    userId: number | null,
    guestId: string | null,
    productId: string,
    variationId: number,
  ): Promise<any> {
    if (!userId && !guestId) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    const quotation = await this.findPendingQuotation(userId, guestId);

    if (!quotation) {
      throw new BadRequestException('Pending quotation not found');
    }



    let  quotationItem;
    if(variationId){
      quotationItem = await this.quotationItemRepository.findOne({
        where: {
          quotation: { id: quotation.id },
          product: { id: productId },
          productAttributeCombination: { id: variationId },
        },
      });
    }else {
      quotationItem = await this.quotationItemRepository.findOne({
        where: {
          quotation: { id: quotation.id },
          product: { id: productId },
        },
      });
    }

    if (!quotationItem) {
      throw new BadRequestException('Product not found in quotation');
    }

    await this.quotationItemRepository.remove(quotationItem);

    const updatedQuotation = await this.findPendingQuotations(
      userId ?? undefined,
      guestId ?? undefined,
    );

    return updatedQuotation;
  }

  private async findPendingQuotation(
    userId: number | null,
    guestId: string | null,
  ): Promise<QuotationCart | null> {
    const effectiveUserId = Number(userId || guestId);
    if (!effectiveUserId || isNaN(effectiveUserId)) {
      return null;
    }

    return await this.quotationCartRepository.findOne({
      where: { user: { id: effectiveUserId }, status: 'PENDING' },
      relations: ['user'],
    });
  }
}
