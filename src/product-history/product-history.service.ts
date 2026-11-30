import { Injectable } from '@nestjs/common';
import { CreateProductHistoryDto } from './dto/create-product-history.dto';
import { UpdateProductHistoryDto } from './dto/update-product-history.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ProductHistory } from './entities/product-history.entity';
import { EntityManager, Repository } from 'typeorm';
import { ProductAttributeCombinationHistory } from './entities/product-attribute-combination-history.entity';
import { Product } from 'src/product/entities/product.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';

@Injectable()
export class ProductHistoryService {
  constructor(
    @InjectRepository(ProductHistory)
    private readonly productHistoryRepo: Repository<ProductHistory>,

    @InjectRepository(ProductAttributeCombinationHistory)
    private readonly combinationHistoryRepo: Repository<ProductAttributeCombinationHistory>,
  ) {}

  async cloneProductToHistory(product: Product, transactionManager?: EntityManager): Promise<ProductHistory> {
    const clone = async (manager: EntityManager) => {
        const productHistory = new ProductHistory();

        // Copy core fields
        productHistory.name = product.name;
        productHistory.description = product.description;
        productHistory.denied_note = product.denied_note;
        productHistory.slug = product.slug;
        productHistory.unit = product.unit;
        productHistory.free_shipping = product.free_shipping;
        productHistory.thumbnail = product.thumbnail;
        productHistory.is_featured = product.is_featured;
        productHistory.video_provider = product.video_provider;
        productHistory.is_shipping_available = product.is_shipping_available;
        productHistory.is_pickup_available = product.is_pickup_available;
        productHistory.is_processing_fee = product.is_processing_fee ?? false;
        productHistory.processing_fee = product.processing_fee ?? 0;
        productHistory.video_url = product.video_url;
        productHistory.purchase_price = product.purchase_price;
        productHistory.display_message = product.display_message;
        productHistory.sku = product.sku;
        productHistory.unit_price = product.unit_price;
        productHistory.price_currency = product.price_currency;
        productHistory.order_count = product.order_count;
        productHistory.shipping_days = product.shipping_days;
        productHistory.short_description = product.short_description;
        productHistory.refundable = product.refundable;
        productHistory.tax = product.tax;
        productHistory.tax_type = product.tax_type;
        productHistory.discount_type = product.discount_type;
        productHistory.is_buy_enabled = product.is_buy_enabled;
        productHistory.is_quotation_enabled = product.is_quotation_enabled;
        productHistory.discount = product.discount;
        productHistory.current_stock = product.current_stock;
        productHistory.view_count = product.view_count;
        productHistory.minimum_order_qty = product.minimum_order_qty;
        productHistory.status = product.status;
        productHistory.meta_title = product.meta_title;
        productHistory.meta_description = product.meta_description;
        productHistory.meta_image = product.meta_image;
        productHistory.shipping_cost = product.shipping_cost;
        productHistory.is_multiply_qty = product.is_multiply_qty;
        productHistory.is_deleted = product.is_deleted;
        productHistory.brand = product.brand;
        productHistory.category = product.category;
        productHistory.sub_category = product.sub_category;
        productHistory.sub_sub_category = product.sub_sub_category;
        productHistory.sub_sub_sub_category = product.sub_sub_sub_category;
        productHistory.product_type = product.product_type;
        productHistory.original_product_id = product.id;


        productHistory.tax_model = product.tax_model;
        productHistory.badge_label = product.badge_label;
        productHistory.is_new_product = product.is_new_product;
        productHistory.is_show_stock = product.is_show_stock;
        productHistory.is_approved = product.is_approved;
        productHistory.average_rating = product.average_rating;
        productHistory.review_count = product.review_count;
        productHistory.is_stock_clearance = product.is_stock_clearance;

        // Flattened relations
        productHistory.shop = product.shop;

        // Save parent productHistory
        const savedHistory = await manager.save(ProductHistory, productHistory);

        // Save combination history records
        for (const comb of product.combination) {
          const combHist = new ProductAttributeCombinationHistory();
          combHist.product = savedHistory;
          combHist.price = comb.price;
          combHist.stock = comb.stock;
          combHist.sku = comb.sku;
          combHist.variation = comb.variation;
          combHist.image = comb.image;
          combHist.is_deleted = 'N';
          combHist.attributeValues = comb.attributeValues;
          combHist.original_variation_id = comb.id;

          await manager.save(ProductAttributeCombinationHistory, combHist);
        }

        // Reload to get relations
        return await manager.findOne(ProductHistory, {
          where: { id: savedHistory.id },
          relations: ['combination'],
        });
      };
    return transactionManager ? clone(transactionManager) : this.productHistoryRepo.manager.transaction(clone);
  }

  create(createProductHistoryDto: CreateProductHistoryDto) {
    return 'This action adds a new productHistory';
  }

  findAll() {
    return `This action returns all productHistory`;
  }

  findOne(id: number) {
    return `This action returns a #${id} productHistory`;
  }

  update(id: number, updateProductHistoryDto: UpdateProductHistoryDto) {
    return `This action updates a #${id} productHistory`;
  }

  remove(id: number) {
    return `This action removes a #${id} productHistory`;
  }
}
